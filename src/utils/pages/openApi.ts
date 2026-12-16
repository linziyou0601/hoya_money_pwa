/** hoya 開放介面：照這一份規格做的服務都接得上，資料源回答價格、K 線與候選，儲存的地方讀、寫、留一份、列出與刪除備份；服務的規格放在網址根的 /.well-known/hoya，寫明版本、名稱、驗證的方式、每一項能力的方法與路徑、服務自己的市場，OAuth2 另外寫授權的網址、換權杖的網址、用戶端的識別與範圍。這裡檢查規格、寫出讀到的、登記自訂的服務與本裝置上的憑證的狀態 */

import type {
  AuthKind,
  Capability,
  CapabilityCalls,
  Cred,
  OAuthSpec,
  PlugListing,
  SpecAuthRead,
  SpecProblem,
  SpecRead,
  SpecUse,
} from '@/types/app'
import type { Secret } from '@/types/file'
import type { Source } from '@/types/ledger'
import type { Env } from '@/types/widgets'

import { readMarkets } from '@/utils/ledger/market'
import { message } from '@/utils/ledger/message'
import { isRecord, isText } from '@/utils/ledger/value'

/** 服務的規格在網址根的哪裡 */
const WELL_KNOWN = '/.well-known/hoya'

/** 規格的版本 */
const VERSION = 1

/** 每一項能力，照規格的順序 */
const CAPABILITIES: Capability[] = [
  'price',
  'bars',
  'candidates',
  'read',
  'write',
  'keep',
  'list',
  'drop',
]

/** 一項能力可以用的方法 */
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

/** 路徑裡代進備份的識別的那一格：刪除一份備份的路徑要有它 */
const ID_SLOT = '{id}'

/** 每一種驗證的方式 */
const AUTHS: AuthKind[] = ['none', 'key', 'oauth2']

/** 每一種用途至少要的能力：資料源要價格，儲存的地方要讀、寫、留一份與列出 */
const NEEDS: Record<SpecUse, Capability[]> = {
  source: ['price'],
  storage: ['read', 'write', 'keep', 'list'],
}

/** 自訂的服務的鍵的開頭 */
const CUSTOM = 'hoya:'

/**
 * 一個值是 https 的網址。
 * @param value 任何值
 * @returns 是 https 的網址時是 true
 */
function isHttps(value: unknown): value is string {
  if (!isText(value)) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * 規格的版本：設定的關於那一句寫它。
 * @returns 版本
 */
export function specVersion(): number {
  return VERSION
}

/**
 * 服務的規格的網址：只收 https，路徑換成網址根的服務的規格。
 * @param url 填的網址
 * @returns 網址，填的網址寫錯或用 http 時沒有，是 null
 */
export function specUrl(url: string | undefined): string | null {
  try {
    const u = new URL(url ?? '')
    return u.protocol === 'https:' ? new URL(WELL_KNOWN, u).href : null
  } catch {
    return null
  }
}

/**
 * 讀規格裡的驗證：沒有寫時不用驗證；OAuth2 要有 https 的授權網址與換權杖的網址和用戶端的識別，範圍選填。
 * @param doc 服務的規格
 * @returns 驗證的方式與 OAuth2 的登入，或問題
 */
export function readAuth(doc: unknown): SpecAuthRead {
  if (!isRecord(doc)) return { problem: message('pages.openApi.unreadable') }
  const raw = isRecord(doc.auth) ? doc.auth : {}
  const type = raw.type ?? 'none'
  const auth = AUTHS.find((a) => a === type)
  if (!auth) return { problem: message('pages.openApi.auth', { auth: String(type) }) }
  if (auth !== 'oauth2') return { auth }
  const { authorize, client, scope, token } = raw
  const oauth: OAuthSpec | undefined =
    isHttps(authorize) && isHttps(token) && isText(client) && (scope === undefined || isText(scope))
      ? { authorize, client, scope: scope ?? '', token }
      : undefined
  return oauth ? { auth, oauth } : { problem: message('pages.openApi.oauth') }
}

/**
 * 讀規格裡的能力：每一項寫方法與以 / 開頭的路徑，刪除一份備份的路徑裡要有代進識別的那一格；規格以外的名稱略過。
 * @param doc 服務的規格的 capabilities
 * @returns 每一項能力怎麼呼叫，或第一項寫法不合的能力的問題
 */
export function readCalls(doc: unknown): { calls: CapabilityCalls } | SpecProblem {
  const raw = isRecord(doc) ? doc : {}
  const calls: CapabilityCalls = {}
  for (const name of CAPABILITIES) {
    if (!(name in raw)) continue
    const one = raw[name]
    const { method, path } = isRecord(one) ? one : {}
    const good =
      isText(method) &&
      METHODS.includes(method) &&
      isText(path) &&
      path.startsWith('/') &&
      (name !== 'drop' || path.includes(ID_SLOT))
    if (!good)
      return {
        problem: message('pages.openApi.call', {
          name: message(`pages.openApi.capabilities.${name}`),
          slot: ID_SLOT,
        }),
      }
    calls[name] = { method, path }
  }
  return { calls }
}

/**
 * 一項能力的網址：路徑接在服務的網址的根後面，備份的識別代進路徑，查詢的參數接在問號後面。
 * @param url 服務的網址
 * @param path 能力的路徑
 * @param options 要代進去的值
 * @param options.id 備份的識別
 * @param options.query 查詢的參數
 * @returns 網址
 */
export function callUrl(
  url: string,
  path: string,
  options: { id?: string; query?: Record<string, string> } = {},
): string {
  const at = new URL(path.replace(ID_SLOT, encodeURIComponent(options.id ?? '')), url)
  for (const [key, value] of Object.entries(options.query ?? {})) at.searchParams.set(key, value)
  return at.href
}

/**
 * 讀規格：照規格檢查版本、驗證的方式、每一項能力的方法與路徑、這一種用途要的能力與宣告的市場。
 * @param doc 服務的規格
 * @param use 資料源或儲存的地方
 * @returns 名稱、驗證的方式、能做的事與宣告的市場，或問題
 */
export function readSpec(doc: unknown, use: SpecUse): SpecRead {
  if (!isRecord(doc)) return { problem: message('pages.openApi.unreadable') }
  if (doc.hoya !== VERSION)
    return { problem: message('pages.openApi.version', { version: VERSION }) }
  const auth = readAuth(doc)
  if ('problem' in auth) return auth
  const read = readCalls(doc.capabilities)
  if ('problem' in read) return read
  const missing = NEEDS[use].filter((k) => !read.calls[k])
  if (missing.length)
    return {
      problem: message('pages.openApi.missing', {
        names: missing.map((k) => message(`pages.openApi.capabilities.${k}`)),
      }),
    }
  const markets = readMarkets(doc.markets)
  if ('problem' in markets) return markets
  return {
    ...auth,
    capabilities: read.calls,
    markets: markets.markets,
    name: typeof doc.name === 'string' ? doc.name : '',
  }
}

/**
 * 讀到的規格寫成幾句：名稱、驗證的方式、能做的事，有宣告市場時多一句宣告的市場。
 * @param env 環境
 * @param spec 讀規格的結果
 * @returns 每一句，有問題時是空的
 */
export function specLines(env: Env, spec: SpecRead): string[] {
  if ('problem' in spec) return []
  return [
    env.say({ key: 'pages.openApi.name', params: { name: spec.name || '-' } }),
    env.say({
      key: 'pages.openApi.authIs',
      params: { auth: message(`pages.openApi.auths.${spec.auth}`) },
    }),
    env.say({
      key: 'pages.openApi.can',
      params: {
        names: CAPABILITIES.filter((k) => spec.capabilities[k]).map((k) =>
          message(`pages.openApi.capabilities.${k}`),
        ),
      },
    }),
    ...(spec.markets.length
      ? [
          env.say({
            key: 'pages.openApi.marketsAre',
            params: { names: spec.markets.map((m) => m.name) },
          }),
        ]
      : []),
  ]
}

/**
 * 自訂的服務的鍵：hoya: 加上網址的主機名稱，帳本裡一份自訂的資料源一個鍵。
 * @param url 填的網址
 * @returns 鍵，網址還不對時只有開頭
 */
export function customKey(url: string | undefined): string {
  try {
    return `${CUSTOM}${new URL(url ?? '').host}`
  } catch {
    return CUSTOM
  }
}

/**
 * 一個鍵是自訂的服務。
 * @param key 鍵
 * @returns 是 hoya: 開頭時是 true
 */
export function isCustom(key: string): boolean {
  return key.startsWith(CUSTOM)
}

/**
 * 自訂的服務的主機名稱：鍵去掉 hoya: 的開頭。
 * @param key 自訂的鍵
 * @returns 主機名稱
 */
export function customHost(key: string): string {
  return key.slice(CUSTOM.length)
}

/**
 * 登記的實作：內建的加上帳本裡每一份自訂的資料源，自訂的要網址。
 * @param sources 帳本裡的資料源
 * @param builtin 內建的實作
 * @returns 每一份實作
 */
export function plugsOf(sources: Source[], builtin: PlugListing[]): PlugListing[] {
  return [
    ...builtin,
    ...sources
      .filter((s) => isCustom(s.key))
      .map((s) => ({ custom: true, key: s.key, name: customHost(s.key), url: true })),
  ]
}

/**
 * 本裝置上的憑證：金鑰是字串，OAuth2 登入之後存權杖、登入的人、到什麼時候與更新用的權杖；過了那時又沒有更新用的權杖時是過期，有更新用的權杖時下一次用到時換新的。
 * @param secret 存的憑證，沒有時是沒有
 * @param now 現在
 * @returns 有沒有、過期了沒有與登入的人，不知道登入的人時沒有登入的人
 */
export function credOf(secret: Secret | undefined, now: string): Cred {
  if (secret === undefined) return { has: false }
  if (typeof secret === 'string') return { has: true }
  return {
    expired: Date.parse(secret.until) <= Date.parse(now) && !secret.refresh,
    has: true,
    ...(secret.who ? { who: secret.who } : {}),
  }
}
