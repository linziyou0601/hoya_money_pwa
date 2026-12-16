/** Google 雲端硬碟的儲存空間：使用者雲端硬碟裡看得到的 Hoya 資料夾，帳本是一個檔，每一份備份是一個檔。登入用 Google Identity Services 的 token client，範圍是 drive.file，只讀寫這個應用程式建的檔，交回權杖、帳號與到期的時間；最新的一份的記號是檔的版本，寫入前先比對記號，不符時寫不進去；超過備份的上限時刪掉最舊的 */

import type { Backup, OAuthSecret, StorageSpace } from '@/types/file'

import { message, MessageError } from '@/utils/ledger/message'
import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'

import { backupId, offline, ok, overflowOf } from './shared'

/** Drive API 的網址 */
const API = 'https://www.googleapis.com/drive/v3'

/** 上傳內容的網址 */
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'

/** Google Identity Services 的程式 */
const GIS = 'https://accounts.google.com/gsi/client'

/** 只讀寫這個應用程式建的檔的權限 */
const SCOPE = 'https://www.googleapis.com/auth/drive.file'

/** 雲端硬碟裡資料夾的類型 */
const FOLDER_TYPE = 'application/vnd.google-apps.folder'

/** 資料夾的名稱 */
const FOLDER_NAME = 'Hoya'

/** 最新的一份的檔名 */
const LATEST_NAME = 'hoya-money.json'

/** 備份的檔名：備份的識別接在後面，檔名在雲端硬碟裡一眼分得出每一份 */
const BACKUP_NAME = 'hoya-money-backup'

/** 每一種檔的標記：放在檔的 appProperties，用它找檔，資料夾改了名也找得到 */
const MARKS = { backup: 'backup', folder: 'folder', latest: 'latest' } as const

/** 內容的格式 */
const JSON_TYPE = 'application/json; charset=UTF-8'

/** 多段上傳的分隔 */
const BOUNDARY = 'hoya-money-part'

/** 登入沒有交回多久到期時用的秒數 */
const TOKEN_SECONDS = 3600

/**
 * 回應的 JSON 裡的識別與版本。
 * @param response 成功的回應
 * @returns 識別與版本
 * @throws {MessageError} 回應不成功或沒有識別與版本時
 */
async function versionOf(response: Response): Promise<{ id: string; tag: string }> {
  const body: unknown = await ok(response).json()
  if (!isRecord(body) || !isText(body.id) || !isText(body.version))
    throw new MessageError(message('file.stores.unreachable', { status: response.status }))
  return { id: body.id, tag: body.version }
}

/**
 * Google Identity Services 的 oauth2：載入過時有。
 * @returns oauth2 的物件，還沒載入時是沒有
 */
function oauthOf(): Record<string, unknown> | undefined {
  const google: unknown = Reflect.get(globalThis, 'google')
  const accounts = isRecord(google) ? google.accounts : undefined
  return isRecord(accounts) && isRecord(accounts.oauth2) ? accounts.oauth2 : undefined
}

/**
 * 載入 Google Identity Services：載入過時不再載入。
 * @returns oauth2 的物件
 * @throws {MessageError} 載入失敗時
 */
async function loadedOAuth(): Promise<Record<string, unknown>> {
  const loaded = oauthOf()
  if (loaded) return loaded
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS
    script.async = true
    script.onload = () => resolve()
    script.onerror = () =>
      reject(new MessageError(message('file.stores.unreachable', { status: GIS })))
    document.head.append(script)
  })
  const oauth = oauthOf()
  if (!oauth) throw new MessageError(message('file.stores.unreachable', { status: GIS }))
  return oauth
}

/**
 * 用 token client 要一個權杖：跳出 Google 的登入視窗，關掉或拒絕時是沒有；知道上一次登入的人時照那個帳號要，同意過的不再問，視窗自己關掉。
 * @param oauth Google Identity Services 的 oauth2
 * @param client OAuth 用戶端 ID
 * @param hint 上一次登入的人，沒有登入過時是沒有
 * @returns 權杖與幾秒後到期，沒有登入時是沒有
 */
function tokenOf(
  oauth: Record<string, unknown>,
  client: string,
  hint?: string,
): Promise<{ token: string; seconds: number } | undefined> {
  return new Promise((resolve) => {
    const init = oauth.initTokenClient
    if (typeof init !== 'function') {
      resolve(undefined)
      return
    }

    // 交回權杖時讀出權杖與到期的秒數，錯誤與關掉視窗時是沒有
    const closed = (): void => resolve(undefined)
    const tokens: unknown = Reflect.apply(init, oauth, [
      {
        callback: (answer: unknown) => {
          const seconds = isRecord(answer) ? Number(answer.expires_in) : NaN
          resolve(
            isRecord(answer) && isText(answer.access_token)
              ? {
                  seconds: isFiniteNumber(seconds) ? seconds : TOKEN_SECONDS,
                  token: answer.access_token,
                }
              : undefined,
          )
        },
        client_id: client,
        error_callback: closed,
        scope: SCOPE,
        ...(hint ? { login_hint: hint, prompt: '' } : {}),
      },
    ])
    const request = isRecord(tokens) ? tokens.requestAccessToken : undefined
    if (typeof request === 'function') Reflect.apply(request, tokens, [])
    else resolve(undefined)
  })
}

/**
 * 用 OAuth 用戶端 ID 登入雲端硬碟，只要讀寫這個應用程式建的檔的權限。
 * @param client OAuth 用戶端 ID，部署設定給的或自架的人填的，網站的網址要加進那個用戶端允許的來源
 * @param hint 上一次登入的人，沒有登入過時是沒有
 * @returns 權杖、登入的帳號與到期的時間，關掉登入的視窗或拒絕時是沒有
 */
export async function driveLogin(client: string, hint?: string): Promise<OAuthSecret | undefined> {
  const got = await tokenOf(await loadedOAuth(), client, hint)
  if (!got) return undefined

  // 登入的帳號：讀雲端硬碟的使用者，讀不到時是空的
  const response = await fetch(`${API}/about?fields=user(emailAddress)`, {
    headers: { Authorization: `Bearer ${got.token}` },
  })
  const about: unknown = response.ok ? await response.json() : undefined
  const who = isRecord(about) && isRecord(about.user) ? about.user.emailAddress : undefined
  return {
    token: got.token,
    until: new Date(Date.now() + got.seconds * 1000).toISOString(),
    who: isText(who) ? who : '',
  }
}

/**
 * Google 雲端硬碟的儲存空間。
 * @param token 拿到可以用的權杖：登入交回的，過期時拋出要重新登入
 * @returns 儲存空間：讀寫最新的一份，記號是檔的版本；留、列出與刪除備份，備份的識別寫著留下的那一刻，存在檔的 appProperties；檔都在 Hoya 資料夾裡，資料夾不見時寫入會重建
 */
export function driveSpace(token: () => Promise<string | undefined>): StorageSpace {
  // 每一個請求前拿到可以用的權杖帶著，有內容時帶著內容的格式，送不出去時拋出連不上；不用瀏覽器的快取，寫完再讀時讀到新的版本
  const ask = async (
    url: string,
    init: { method?: string; body?: string; type?: string } = {},
  ): Promise<Response> =>
    fetch(url, {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${(await token()) ?? ''}`,
        ...(init.type ? { 'Content-Type': init.type } : {}),
      },
      method: init.method ?? 'GET',
      ...(init.body === undefined ? {} : { body: init.body }),
    }).catch(offline)

  // 一種檔的每一個：檔的識別、備份的識別與版本，照建立的先後，只找這個應用程式建的檔；沒有備份的識別時用檔的識別
  const found = async (
    mark: keyof typeof MARKS,
    parent?: string,
  ): Promise<Array<{ file: string; id: string; tag: string }>> => {
    const inside = parent ? ` and '${parent}' in parents` : ''
    const query = new URLSearchParams({
      fields: 'files(id,version,appProperties)',
      orderBy: 'createdTime',
      q: `appProperties has { key='hoya' and value='${MARKS[mark]}' }${inside} and trashed = false`,
    })
    const rows: unknown = await ok(await ask(`${API}/files?${query}`)).json()
    const listed: unknown[] = isRecord(rows) && Array.isArray(rows.files) ? rows.files : []
    return listed.flatMap((row) => {
      if (!isRecord(row) || !isText(row.id) || !isText(row.version)) return []
      const id = isRecord(row.appProperties) ? row.appProperties.id : undefined
      return [{ file: row.id, id: isText(id) ? id : row.id, tag: row.version }]
    })
  }

  // Hoya 資料夾的識別：最早建的那一個，還沒有時是沒有
  const folder = async (): Promise<string | undefined> => (await found('folder'))[0]?.file

  // 取得 Hoya 資料夾：還沒有時建在雲端硬碟的最上層
  const ensured = async (): Promise<string> => {
    const have = await folder()
    if (have) return have
    const meta = { appProperties: { hoya: MARKS.folder }, mimeType: FOLDER_TYPE, name: FOLDER_NAME }
    const made = await ask(`${API}/files?fields=id,version`, {
      body: JSON.stringify(meta),
      method: 'POST',
      type: JSON_TYPE,
    })
    return (await versionOf(made)).id
  }

  // 資料夾裡一種檔的每一個：還沒有資料夾時是空的
  const files = async (mark: 'backup' | 'latest') => {
    const parent = await folder()
    return parent ? found(mark, parent) : []
  }

  // 一個檔的內容
  const content = async (id: string): Promise<string> =>
    ok(await ask(`${API}/files/${id}?alt=media`)).text()

  // 新增一個檔到資料夾：名稱、標記、備份的識別與內容一起上傳
  const create = async (
    mark: 'backup' | 'latest',
    body: string,
    parent: string,
    id?: string,
  ): Promise<{ id: string; tag: string }> => {
    const meta = {
      appProperties: { hoya: MARKS[mark], ...(id ? { id } : {}) },
      name: id ? `${BACKUP_NAME}-${id}.json` : LATEST_NAME,
      parents: [parent],
    }
    const parts = [`--${BOUNDARY}`, `Content-Type: ${JSON_TYPE}`, '', JSON.stringify(meta)]
    parts.push(`--${BOUNDARY}`, `Content-Type: ${JSON_TYPE}`, '', body, `--${BOUNDARY}--`)
    return versionOf(
      await ask(`${UPLOAD}/files?uploadType=multipart&fields=id,version`, {
        body: parts.join('\r\n'),
        method: 'POST',
        type: `multipart/related; boundary=${BOUNDARY}`,
      }),
    )
  }

  // 刪掉一個檔：沒有那個檔時是 false
  const remove = async (id: string): Promise<boolean> => {
    const response = await ask(`${API}/files/${id}`, { method: 'DELETE' })
    if (response.status === 404) return false
    ok(response)
    return true
  }
  return {
    drop: async (id) => {
      const target = (await files('backup')).find((f) => f.id === id)
      return target ? remove(target.file) : false
    },
    keep: async (body) => {
      const id = backupId()
      const parent = await ensured()
      await create('backup', body, parent, id)

      // 超過上限時刪掉最舊的幾份
      const all = await found('backup', parent)
      const stale = new Set(overflowOf(all.map((f) => f.id)))
      for (const f of all.filter((x) => stale.has(x.id))) await remove(f.file)
      return id
    },
    list: async () => {
      const kept: Backup[] = []
      for (const f of await files('backup')) kept.push({ body: await content(f.file), id: f.id })
      return kept
    },
    read: async () => {
      const [latest] = await files('latest')
      return latest && { body: await content(latest.file), tag: latest.tag }
    },
    write: async (body, expected) => {
      const [latest] = await files('latest')
      if ((latest?.tag ?? null) !== expected) return undefined
      if (!latest) return { tag: (await create('latest', body, await ensured())).tag }

      // 換掉內容，交回新的版本
      const url = `${UPLOAD}/files/${latest.file}?uploadType=media&fields=id,version`
      return {
        tag: (await versionOf(await ask(url, { body, method: 'PATCH', type: JSON_TYPE }))).tag,
      }
    },
  }
}
