/** builtinStores.ts 的測試：表單裡的名稱與說明照語系，瀏覽器能選資料夾時才列本機的檔案，部署設定給了用戶端 ID 時雲端硬碟不用填；選的地方接上對的儲存空間，每一個請求帶著可以用的權杖，少了網址或憑證、登入過期時交回問題 */

import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { say } from '@/__fixtures__/say'
import { callsOf } from '@/__fixtures__/spec'
import { MessageError } from '@/utils/ledger/message'

import { builtinStores, spaceOf } from '../builtinStores'

/** 每一個請求的網址與 Authorization 標頭 */
const asked: string[] = []

/** 模擬的服務：每一個請求都回沒有那個檔 */
function stubFetch(): void {
  vi.stubGlobal('fetch', async (url: URL | string, init: RequestInit = {}) => {
    if (String(url).endsWith('/.well-known/hoya'))
      return new Response(
        JSON.stringify({ capabilities: callsOf('keep', 'list', 'read', 'write'), hoya: 1 }),
      )
    asked.push(`${String(url)} ${new Headers(init.headers).get('Authorization')}`)
    return new Response('{}', { status: 404 })
  })
}

/**
 * 讀一次最新的一份，交回讀到的或問題的鍵。
 * @param space 儲存空間
 * @param space.read 讀最新的一份
 * @returns 讀到的，或拋出的問題的鍵
 */
async function readOf(space: { read: () => Promise<unknown> }): Promise<unknown> {
  return space.read().catch((e: unknown) => (e instanceof MessageError ? e.detail.key : e))
}

/**
 * 部署設定給了用戶端 ID 時的內建的儲存的地方：換掉環境變數，重新載入模組。
 * @param client 部署設定給的用戶端 ID
 * @returns 重新載入的內建的儲存的地方
 */
async function deployedWith(client: string): Promise<{ builtinStores: typeof builtinStores }> {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', client)
  vi.resetModules()
  return import('../builtinStores')
}

describe('builtinStores.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  describe('builtinStores', () => {
    it('瀏覽器不能選資料夾 → 這個瀏覽器、GitHub 與 Google 雲端硬碟，名稱照語系；GitHub 填 repo 與金鑰，雲端硬碟填用戶端 ID、登入的按鈕寫連結 Google 雲端硬碟', () => {
      expect(builtinStores(say)).toEqual([
        { key: 'browser', name: '這個瀏覽器', note: expect.any(String) },
        {
          auth: 'key',
          field: { hint: 'owner/name', name: 'repo' },
          key: 'github',
          name: 'GitHub',
          note: expect.any(String),
        },
        {
          auth: 'oauth2',
          field: { hint: expect.any(String), name: 'OAuth 用戶端 ID' },
          key: 'drive',
          login: '連結 Google 雲端硬碟',
          name: 'Google 雲端硬碟',
          note: expect.any(String),
        },
      ])
    })

    it('部署設定給了用戶端 ID → Google 雲端硬碟不用填用戶端 ID，直接登入', async () => {
      const stores = await deployedWith('site.apps.googleusercontent.com')
      const drive = stores.builtinStores(say).find((s) => s.key === 'drive')
      expect([drive?.auth, drive?.field]).toEqual(['oauth2', undefined])
    })

    it('瀏覽器能選資料夾 → 本機的檔案排在這個瀏覽器後面', () => {
      vi.stubGlobal('showDirectoryPicker', async () => undefined)
      expect(builtinStores(say).map((s) => s.key)).toEqual(['browser', 'file', 'github', 'drive'])
    })
  })

  describe('spaceOf', () => {
    it('還沒選與不認識的鍵 → 這個瀏覽器，讀得到', async () => {
      expect([
        await readOf(spaceOf(undefined, {})),
        await readOf(spaceOf({ key: 'x' }, {})),
      ]).toEqual([undefined, undefined])
    })

    it('GitHub → 少了 repo 的網址或金鑰時交回問題；都有時用金鑰問那一個 repo', async () => {
      stubFetch()
      const url = 'me/data'
      expect([
        await readOf(spaceOf({ key: 'github' }, { github: 'pat' })),
        await readOf(spaceOf({ key: 'github', url }, {})),
        await readOf(spaceOf({ key: 'github', url }, { github: 'pat' })),
        asked,
      ]).toEqual([
        'file.stores.noUrl',
        'file.stores.noSecret',
        undefined,
        ['https://api.github.com/repos/me/data/contents/hoya-money.json Bearer pat'],
      ])
    })

    it('Google 雲端硬碟與自訂 → 雲端硬碟用登入交回的權杖，自訂的照網址與金鑰；自訂的少了網址時交回問題', async () => {
      stubFetch()
      const until = new Date(Date.now() + 60_000).toISOString()
      const drive = spaceOf({ key: 'drive' }, { drive: { token: 'tok', until, who: '' } })
      const custom = spaceOf(
        { key: 'hoya:files.example', url: 'https://files.example' },
        {
          'hoya:files.example': 'key',
        },
      )
      await drive.read().catch(() => undefined)
      expect([
        await readOf(spaceOf({ key: 'drive' }, {})),
        await readOf(custom),
        await readOf(spaceOf({ key: 'hoya:files.example' }, {})),
        asked.map((a) => a.replace(/\?.*? /, ' ')),
      ]).toEqual([
        'file.stores.noSecret',
        undefined,
        'file.stores.noUrl',
        [
          'https://www.googleapis.com/drive/v3/files Bearer tok',
          'https://files.example/file Bearer key',
        ],
      ])
    })

    it('登入過期的雲端硬碟 → 不送請求，交回要重新登入', async () => {
      stubFetch()
      const until = new Date(Date.now() - 1000).toISOString()
      const drive = spaceOf({ key: 'drive' }, { drive: { token: 'tok', until, who: '' } })
      expect([await readOf(drive), asked]).toEqual(['file.stores.loginAgain', []])
    })
  })
})
