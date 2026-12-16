/** 內建的儲存的地方：每一種在表單裡的名稱、說明、驗證的方式、要填的一欄與登入的按鈕的字，與照選的地方接上的儲存空間。還沒選時是這個瀏覽器；本機的檔案在瀏覽器能選資料夾時才列；GitHub 填 repo、用金鑰，Google 雲端硬碟用登入交回的權杖、登入的按鈕寫連結 Google 雲端硬碟、部署設定沒有給 OAuth 用戶端 ID 時填自己的，自訂的照 hoya 開放介面；每一個請求前拿到可以用的權杖，OAuth2 過期時換新的；少了要的設定或憑證時，儲存空間的每一個動作交回問題 */

import type { AuthKind, StoreOption } from '@/types/app'
import type { Secret, StorageSpace, StorageTarget } from '@/types/file'
import type { Message, MessageKey, Translate } from '@/types/message'

import { GOOGLE_CLIENT_ID } from '@/constants/storage'
import { message, MessageError } from '@/utils/ledger/message'
import { isCustom } from '@/utils/pages/openApi'

import { tokenFor } from './oauth'
import { browserSpace } from './spaces/browser'
import { driveSpace } from './spaces/drive'
import { canPickFolder, fileSpace } from './spaces/file'
import { githubSpace } from './spaces/github'
import { hoyaSpace } from './spaces/hoya'

/** 每一種的鍵、名稱、說明、驗證的方式、要填的一欄、登入的按鈕的字、部署設定給的值與這個瀏覽器能不能用，照表單裡的順序；第一個是還沒選時用的；部署設定給了值時，要填的一欄不用填，不列 */
const BUILTIN: Array<{
  key: string
  name: MessageKey
  note: MessageKey
  auth?: AuthKind
  field?: { name: MessageKey; hint: MessageKey }
  login?: MessageKey
  given?: () => string
  usable?: () => boolean
}> = [
  { key: 'browser', name: 'file.stores.browser.name', note: 'file.stores.browser.note' },
  {
    key: 'file',
    name: 'file.stores.file.name',
    note: 'file.stores.file.note',
    usable: canPickFolder,
  },
  {
    auth: 'key',
    field: { hint: 'file.stores.github.fieldHint', name: 'file.stores.github.field' },
    key: 'github',
    name: 'file.stores.github.name',
    note: 'file.stores.github.note',
  },
  {
    auth: 'oauth2',
    field: { hint: 'file.stores.drive.fieldHint', name: 'file.stores.drive.field' },
    given: () => GOOGLE_CLIENT_ID,
    key: 'drive',
    login: 'file.stores.drive.login',
    name: 'file.stores.drive.name',
    note: 'file.stores.drive.note',
  },
]

/** GitHub 的 repo 的寫法：owner/name，也收 repo 的網址與 .git */
const REPO = /^(?:https:\/\/github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/

/**
 * 用不了的儲存空間：每一個動作都交回同一個問題。
 * @param problem 用不了的原因
 * @returns 儲存空間
 */
function refused(problem: Message): StorageSpace {
  const fail = (): Promise<never> => Promise.reject(new MessageError(problem))
  return { drop: fail, keep: fail, list: fail, read: fail, write: fail }
}

/**
 * 內建的儲存的地方在表單裡的樣子：名稱、說明、要填的一欄與登入的按鈕的字照語系，這個瀏覽器用不了的不列，部署設定給了值的不列要填的一欄。
 * @param say 一句字照語系換成字
 * @returns 每一種的鍵、名稱、說明、驗證的方式、要填的一欄與登入的按鈕的字，照表單裡的順序
 */
export function builtinStores(say: Translate): StoreOption[] {
  return BUILTIN.filter((b) => b.usable?.() ?? true).map(
    ({ auth, field, given, key, login, name, note }) => ({
      key,
      name: say({ key: name }),
      note: say({ key: note }),
      ...(auth ? { auth } : {}),
      ...(field && !given?.()
        ? { field: { hint: say({ key: field.hint }), name: say({ key: field.name }) } }
        : {}),
      ...(login ? { login: say({ key: login }) } : {}),
    }),
  )
}

/**
 * 選的地方接上的儲存空間：要權杖的每一個請求前拿到可以用的權杖。
 * @param target 選的地方，還沒選時是沒有
 * @param secrets 本裝置存的憑證：儲存的地方的鍵 → 憑證
 * @returns 儲存空間：還沒選或不認識的鍵時是這個瀏覽器；少了 repo、網址、金鑰或登入時每一個動作交回問題，OAuth2 過期又換不到新的時每一個請求交回要重新登入
 */
export function spaceOf(
  target: StorageTarget | undefined,
  secrets: Record<string, Secret>,
): StorageSpace {
  const key = target?.key ?? 'browser'
  const has = secrets[key] !== undefined
  if (isCustom(key)) {
    const url = target?.url
    return url ? hoyaSpace(url, () => tokenFor(key, secrets, url)) : refused(message('file.stores.noUrl'))
  }
  const token = (): Promise<string | undefined> => tokenFor(key, secrets)
  switch (key) {
    case 'file':
      return fileSpace()
    case 'github': {
      const repo = REPO.exec(target?.url ?? '')?.[1]
      if (!repo) return refused(message('file.stores.noUrl'))
      return has ? githubSpace(repo, token) : refused(message('file.stores.noSecret'))
    }
    case 'drive':
      return has ? driveSpace(token) : refused(message('file.stores.noSecret'))
    default:
      return browserSpace()
  }
}
