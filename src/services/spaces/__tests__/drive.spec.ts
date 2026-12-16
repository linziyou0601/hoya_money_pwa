/** drive.ts 的測試：模擬的 Google Identity Services 與 Drive API；登入交回權杖、帳號與到期的時間，範圍是 drive.file，關掉視窗時是沒有；檔放在雲端硬碟裡的 Hoya 資料夾，沒有資料夾時寫入才建；最新的一份照版本寫入，版本不符時寫不進去；備份留得下、照先後列出、刪得掉，超過上限時最舊的刪掉；請求送不出去時是連不上 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BACKUP_LIMIT } from '@/constants/storage'
import { MessageError } from '@/utils/ledger/message'

import { driveLogin, driveSpace } from '../drive'
import { backupAt } from '../shared'

/** 雲端硬碟裡的每一個檔與資料夾，照建立的先後；資料夾沒有上層，檔的上層是資料夾的識別 */
const files: Array<{
  id: string
  mark: string
  name: string
  body: string
  version: number
  backup?: string
  parent?: string
}> = []

/** 每一個請求帶的 Authorization 標頭 */
const auths: string[] = []

/** 下一個檔的序號 */
let serial = 0

/**
 * 一個 JSON 的回應。
 * @param status 狀態碼
 * @param body 內容
 * @returns 回應
 */
function reply(status: number, body: unknown = {}): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), { status })
}

/**
 * 多段上傳的內容讀成每一段的內容。
 * @param text 上傳的內容
 * @returns 每一段空行之後的內容
 */
function partsOf(text: string): string[] {
  return text
    .split(/--hoya-money-part(?:--)?/)
    .slice(1, -1)
    .map((part) => part.slice(part.indexOf('\r\n\r\n') + 4).replace(/\r\n$/, ''))
}

/**
 * 模擬的 Drive API：找檔、讀內容、建資料夾、上傳、換掉內容與刪除。
 * @param url 網址
 * @param init 方法、標頭與內容
 * @returns 回應
 */
async function drive(url: string, init: RequestInit = {}): Promise<Response> {
  auths.push(new Headers(init.headers).get('Authorization') ?? '')
  const u = new URL(url)
  const id = /\/files\/([^/]+)$/.exec(u.pathname)?.[1]
  const file = files.find((f) => f.id === id)
  if (u.pathname.endsWith('/about')) return reply(200, { user: { emailAddress: 'me@example.com' } })
  if (init.method === 'POST') {
    const multipart = u.pathname.includes('/upload/')
    const [meta = '{}', body = ''] = multipart ? partsOf(String(init.body)) : [String(init.body)]
    const backup = /"id":"([\w-]+)"/.exec(meta)?.[1]
    const parent = /"parents":\["([\w-]+)"\]/.exec(meta)?.[1]
    const made = {
      body,
      id: `f${++serial}`,
      mark: /"hoya":"(\w+)"/.exec(meta)?.[1] ?? '',
      name: /"name":"([^"]+)"/.exec(meta)?.[1] ?? '',
      version: 1,
      ...(backup ? { backup } : {}),
      ...(parent ? { parent } : {}),
    }
    files.push(made)
    return reply(200, { id: made.id, version: String(made.version) })
  }
  if (init.method === 'PATCH') {
    if (!file) return reply(404)
    file.body = String(init.body)
    file.version++
    return reply(200, { id: file.id, version: String(file.version) })
  }
  if (init.method === 'DELETE') {
    if (!file) return reply(404)
    files.splice(files.indexOf(file), 1)
    return reply(204)
  }
  if (file) return new Response(file.body)
  const q = u.searchParams.get('q') ?? ''
  const mark = /value='(\w+)'/.exec(q)?.[1]
  const parent = /'([\w-]+)' in parents/.exec(q)?.[1]
  return reply(200, {
    files: files
      .filter((f) => f.mark === mark && (!parent || f.parent === parent))
      .map((f) => ({
        id: f.id,
        version: String(f.version),
        ...(f.backup ? { appProperties: { hoya: f.mark, id: f.backup } } : {}),
      })),
  })
}

/**
 * 模擬的 Google Identity Services：要權杖時照交進來的結果回答。
 * @param answer 交回的權杖，沒有時當成關掉視窗
 * @returns 每一次要權杖時收到的設定
 */
function stubGis(answer?: { access_token: string; expires_in: number }): unknown[] {
  const asked: unknown[] = []
  vi.stubGlobal('google', {
    accounts: {
      oauth2: {
        initTokenClient: (options: Record<string, (value?: unknown) => void>) => {
          asked.push(options)
          return {
            requestAccessToken: () =>
              answer ? options.callback?.(answer) : options.error_callback?.(),
          }
        },
      },
    },
  })
  return asked
}

describe('drive.ts', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', drive)
  })

  // 換回真的 fetch 與時間，清掉模擬的檔
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
    files.length = 0
    auths.length = 0
  })

  describe('driveLogin', () => {
    it('登入了 → 權杖、雲端硬碟的帳號與到期的時間；用交進來的用戶端 ID，只要這個應用程式建的檔的權限', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(Date.UTC(2026, 11, 14, 3))
      const asked = stubGis({ access_token: 'tok', expires_in: 3600 })
      expect([await driveLogin('client.apps'), asked, auths]).toEqual([
        { token: 'tok', until: '2026-12-14T04:00:00.000Z', who: 'me@example.com' },
        [
          expect.objectContaining({
            client_id: 'client.apps',
            scope: 'https://www.googleapis.com/auth/drive.file',
          }),
        ],
        ['Bearer tok'],
      ])
    })

    it('關掉登入的視窗 → 沒有', async () => {
      stubGis()
      expect(await driveLogin('client.apps')).toBeUndefined()
    })

    it('交進來上一次登入的人 → 照那個帳號要，同意過的不再問；沒有交進來 → 不帶帳號', async () => {
      const asked = stubGis({ access_token: 'tok', expires_in: 3600 })
      await driveLogin('client.apps', 'me@example.com')
      await driveLogin('client.apps')
      expect(asked).toEqual([
        expect.objectContaining({ login_hint: 'me@example.com', prompt: '' }),
        expect.not.objectContaining({ prompt: '' }),
      ])
    })
  })

  describe('driveSpace', () => {
    it('最新的一份 → 還沒有時是沒有，讀的時候不建資料夾；帶著讀到的版本寫得進去，舊的版本寫不進去；請求帶著權杖', async () => {
      const space = driveSpace(async () => 'tok')
      const empty = await space.read()
      const untouched = files.length
      const first = await space.write('a', null)
      const stale = await space.write('b', null)
      const second = await space.write('c', first?.tag ?? null)
      const head = await space.read()
      expect([empty, untouched, stale, head, second?.tag === first?.tag, new Set(auths)]).toEqual([
        undefined,
        0,
        undefined,
        { body: 'c', tag: second?.tag },
        false,
        new Set(['Bearer tok']),
      ])
    })

    it('第一次寫入 → 雲端硬碟的最上層建 Hoya 資料夾，最新的一份是裡面的 hoya-money.json；再寫入不再建資料夾', async () => {
      const space = driveSpace(async () => 'tok')
      const first = await space.write('a', null)
      await space.write('b', first?.tag ?? null)
      const [folder, latest] = files
      expect([
        files.length,
        folder?.name,
        folder?.parent,
        latest?.name,
        latest?.parent === folder?.id,
      ]).toEqual([2, 'Hoya', undefined, 'hoya-money.json', true])
    })

    it('資料夾被刪掉 → 讀到沒有；寫入時重建資料夾與最新的一份', async () => {
      const space = driveSpace(async () => 'tok')
      await space.write('a', null)
      files.splice(0, 1)
      const empty = await space.read()
      const again = await space.write('b', null)
      expect([empty, files.filter((f) => f.name === 'Hoya').length, await space.read()]).toEqual([
        undefined,
        1,
        { body: 'b', tag: again?.tag },
      ])
    })

    it('備份 → 留下、照留的先後列出、刪掉一份；沒有那一份時刪不掉；超過上限時刪掉最舊的；識別寫著留下的那一刻；每一份是 Hoya 資料夾裡的檔，檔名帶著識別', async () => {
      const space = driveSpace(async () => 'tok')
      const ids: string[] = []
      for (let i = 0; i <= BACKUP_LIMIT; i++) ids.push(await space.keep(`k${i}`))
      const listed = await space.list()
      const dropped = await space.drop(ids.at(-1) ?? '')
      const again = await space.drop(ids.at(-1) ?? '')
      expect([
        listed.length,
        listed[0]?.body,
        listed.at(-1)?.body,
        dropped,
        again,
        (await space.list()).length,
      ]).toEqual([BACKUP_LIMIT, 'k1', `k${BACKUP_LIMIT}`, true, false, BACKUP_LIMIT - 1])
      expect(backupAt(ids[0] ?? '')).toBeDefined()
      const [folder] = files
      const backups = files.filter((f) => f.mark === 'backup')
      expect([
        files.filter((f) => f.mark === 'folder').length,
        backups.every((f) => f.parent === folder?.id),
        backups.every((f) => f.name === `hoya-money-backup-${f.backup}.json`),
      ]).toEqual([1, true, true])
    })

    it('請求送不出去 → 交回連不上，請人檢查網路', async () => {
      vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))
      const failed = await driveSpace(async () => 'tok')
        .list()
        .catch((e: unknown) => e)
      expect(failed instanceof MessageError ? failed.detail : failed).toEqual({
        key: 'file.stores.offline',
      })
    })
  })
})
