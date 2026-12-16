/** oauth.ts 的測試：模擬的服務與登入的視窗；權杖過期時用更新的權杖換新的，同一把只換一次，換到與換不到都交給聽著的；自訂的服務用授權碼加 PKCE 登入，state 不符時沒有；Google 雲端硬碟用部署設定或填的用戶端 ID */

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { OAuthSecret } from '@/types/file'

import { callsOf } from '@/__fixtures__/spec'

/** 服務的規格：OAuth2 登入 */
const SPEC = {
  auth: {
    authorize: 'https://auth.example/authorize',
    client: 'hoya-app',
    scope: 'prices files',
    token: 'https://auth.example/token',
    type: 'oauth2',
  },
  capabilities: callsOf('price'),
  hoya: 1,
}

/** 每一個送到換權杖的網址的表單 */
const forms: Array<Record<string, string>> = []

/**
 * 模擬的服務：規格照 SPEC，換權杖的網址照 answer 回答。
 * @param answer 換權杖的回答，沒有時回 400
 */
function stubService(answer?: Record<string, unknown>): void {
  vi.stubGlobal('fetch', async (to: URL | string, init: RequestInit = {}) => {
    const url = String(to)
    if (url.endsWith('/.well-known/hoya')) return new Response(JSON.stringify(SPEC))
    forms.push(Object.fromEntries(new URLSearchParams(String(init.body))))
    return answer
      ? new Response(JSON.stringify(answer))
      : new Response('{"error":"invalid_grant"}', { status: 400 })
  })
}

/**
 * 模擬的登入的視窗：打開授權的網址之後，下一次讀網址時回到回呼的網址。
 * @param back 回到回呼的網址時帶的參數，拿到授權的網址的參數
 * @returns 打開的授權的網址
 */
function stubPopup(back: (asked: URLSearchParams) => Record<string, string>): URL[] {
  const opened: URL[] = []
  let href = 'about:blank'
  const popup = {
    close: () => {
      popup.closed = true
    },
    closed: false,
    location: {
      get href(): string {
        return href
      },
      set href(to: string) {
        const at = new URL(to)
        opened.push(at)
        href = `${at.searchParams.get('redirect_uri')}?${new URLSearchParams(back(at.searchParams))}`
      },
    },
  }
  vi.stubGlobal('location', { origin: 'https://app.example' })
  vi.stubGlobal('window', { open: () => popup })
  return opened
}

/**
 * base64url 寫的 SHA-256。
 * @param text 字
 * @returns base64url 的字
 */
async function sha256url(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return btoa(String.fromCharCode(...digest))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/**
 * 拋出的問題的鍵：每一個測試重新載入模組，比對錯誤的訊息。
 * @param e 拋出的
 * @returns 問題的鍵，其他的原樣
 */
function keyOf(e: unknown): unknown {
  return e instanceof Error ? e.message : e
}

describe('oauth.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.resetModules()
    forms.length = 0
  })

  describe('onRenewed', () => {
    it('不再聽之後 → 換到新的憑證也不交給它', async () => {
      const { onRenewed, tokenFor } = await import('../oauth')
      stubService({ access_token: 'new', expires_in: 60 })
      const heard: string[] = []
      const stop = onRenewed((key) => heard.push(key))
      stop()
      const expired = { refresh: 'r0', token: 'stale', until: '2000-01-01T00:00:00.000Z', who: '' }
      await tokenFor('hoya:a.example', { 'hoya:a.example': expired }, 'https://a.example')
      expect(heard).toEqual([])
    })
  })

  describe('tokenFor', () => {
    it('金鑰、還沒過期的權杖、沒有憑證 → 金鑰原樣、權杖、沒有，不問服務', async () => {
      const { tokenFor } = await import('../oauth')
      stubService()
      const live = { token: 'tok', until: new Date(Date.now() + 60_000).toISOString(), who: '' }
      expect([
        await tokenFor('github', { github: 'pat' }),
        await tokenFor('drive', { drive: live }),
        await tokenFor('drive', {}),
        forms,
      ]).toEqual(['pat', 'tok', undefined, []])
    })

    it('過期、有更新用的權杖 → 照規格換新的，同一把只換一次，新的憑證交給聽著的、登入的人照舊', async () => {
      const { onRenewed, tokenFor } = await import('../oauth')
      stubService({ access_token: 'new', expires_in: 60, refresh_token: 'r1' })
      const heard: Array<[string, OAuthSecret]> = []
      onRenewed((key, secret) => heard.push([key, secret]))
      const expired = { refresh: 'r0', token: 'stale', until: '2000-01-01T00:00:00.000Z', who: 'me' }
      const secrets = { 'hoya:a.example': expired }
      const got = await Promise.all([
        tokenFor('hoya:a.example', secrets, 'https://a.example'),
        tokenFor('hoya:a.example', secrets, 'https://a.example'),
      ])
      expect([got, forms, heard.map(([k, s]) => [k, s.token, s.refresh, s.who])]).toEqual([
        ['new', 'new'],
        [{ client_id: 'hoya-app', grant_type: 'refresh_token', refresh_token: 'r0' }],
        [['hoya:a.example', 'new', 'r1', 'me']],
      ])
    })

    it('過期、沒有更新用的權杖或服務拒絕 → 要重新登入；拒絕時交給聽著的憑證少了更新用的權杖', async () => {
      const { onRenewed, tokenFor } = await import('../oauth')
      stubService()
      const heard: OAuthSecret[] = []
      onRenewed((_key, secret) => heard.push(secret))
      const until = '2000-01-01T00:00:00.000Z'
      expect([
        await tokenFor('drive', { drive: { token: 't', until, who: '' } }).catch(keyOf),
        await tokenFor(
          'hoya:a.example',
          { 'hoya:a.example': { refresh: 'r0', token: 't', until, who: '' } },
          'https://a.example',
        ).catch(keyOf),
        heard,
      ]).toEqual([
        'file.stores.loginAgain',
        'file.stores.loginAgain',
        [{ token: 't', until, who: '' }],
      ])
    })
  })

  describe('loginTo', () => {
    it('自訂的服務 → 授權的網址帶著 PKCE 與 state，回到回呼的網址之後用 code_verifier 換權杖，關掉視窗', async () => {
      const { loginTo } = await import('../oauth')
      stubService({ access_token: 'tok', expires_in: 120, refresh_token: 'r0' })
      const opened = stubPopup((q) => ({ code: 'c0', state: q.get('state') ?? '' }))
      const got = await loginTo({ key: 'hoya:a.example', url: 'https://a.example' })
      const asked = opened[0]?.searchParams
      const form = forms[0] ?? {}
      expect([
        got?.token,
        got?.refresh,
        `${opened[0]?.origin}${opened[0]?.pathname}`,
        asked?.get('client_id'),
        asked?.get('scope'),
        asked?.get('response_type'),
        asked?.get('code_challenge_method'),
        asked?.get('redirect_uri'),
        asked?.get('code_challenge') === (await sha256url(form.code_verifier ?? '')),
        [form.grant_type, form.code, form.redirect_uri, form.client_id],
      ]).toEqual([
        'tok',
        'r0',
        'https://auth.example/authorize',
        'hoya-app',
        'prices files',
        'code',
        'S256',
        'https://app.example/oauth.html',
        true,
        ['authorization_code', 'c0', 'https://app.example/oauth.html', 'hoya-app'],
      ])
    })

    it('回到回呼的網址的 state 不符、拒絕 → 沒有，不換權杖', async () => {
      const { loginTo } = await import('../oauth')
      stubService({ access_token: 'tok' })
      stubPopup(() => ({ code: 'c0', state: 'other' }))
      const forged = await loginTo({ key: 'hoya:a.example', url: 'https://a.example' })
      stubPopup((q) => ({ error: 'access_denied', state: q.get('state') ?? '' }))
      const denied = await loginTo({ key: 'hoya:a.example', url: 'https://a.example' })
      expect([forged, denied, forms]).toEqual([undefined, undefined, []])
    })

    it('GitHub、還沒填用戶端 ID 的雲端硬碟 → 沒有；雲端硬碟填了用戶端 ID → 照 Google 的登入交回權杖', async () => {
      const { loginTo } = await import('../oauth')
      stubService()
      vi.stubGlobal('google', {
        accounts: {
          oauth2: {
            initTokenClient: (options: Record<string, (value: unknown) => void>) => ({
              requestAccessToken: () => options.callback?.({ access_token: 'tok', expires_in: 60 }),
            }),
          },
        },
      })
      expect([
        await loginTo({ key: 'github', url: 'me/data' }),
        await loginTo({ key: 'drive' }),
        (await loginTo({ key: 'drive', url: 'client.apps' }))?.token,
      ]).toEqual([undefined, undefined, 'tok'])
    })

    it('部署設定給了用戶端 ID → 雲端硬碟沒有填也登入，用部署設定的，填的不用', async () => {
      const clients: unknown[] = []
      vi.stubGlobal('google', {
        accounts: {
          oauth2: {
            initTokenClient: (options: Record<string, unknown>) => {
              clients.push(options.client_id)
              const done = options.callback
              return {
                requestAccessToken: () =>
                  typeof done === 'function' && done({ access_token: 'tok', expires_in: 60 }),
              }
            },
          },
        },
      })
      stubService()
      vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'site.apps.googleusercontent.com')
      vi.resetModules()
      const { loginTo } = await import('../oauth')
      await loginTo({ key: 'drive' })
      await loginTo({ key: 'drive', url: 'mine.apps' })
      expect(clients).toEqual([
        'site.apps.googleusercontent.com',
        'site.apps.googleusercontent.com',
      ])
    })
  })
})
