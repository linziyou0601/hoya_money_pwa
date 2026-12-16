/** OAuth2 的登入與權杖：自訂的服務用授權碼加 PKCE，登入在彈出的視窗裡做，回到本站的回呼的路徑之後用 code_verifier 換權杖；Google 雲端硬碟用它自己的登入。資料源與儲存空間都經這裡拿到可以用的權杖，過期時用更新的權杖換新的，換到的交給聽著的存進本裝置，換不到時留下沒有更新用的權杖的憑證、要求重新登入。雜湊與亂數用瀏覽器內建的 crypto */

import type { OAuthSpec } from '@/types/app'
import type { OAuthSecret, Secret, StorageTarget } from '@/types/file'

import { SITE_PATHS } from '@/constants/site'
import { GOOGLE_CLIENT_ID } from '@/constants/storage'
import { message, MessageError } from '@/utils/ledger/message'
import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'
import { isCustom, readAuth, specUrl } from '@/utils/pages/openApi'

import { discover } from './discover'
import { driveLogin } from './spaces/drive'
import { toBase64 } from './spaces/shared'

/** 登入的視窗的名稱與大小 */
const POPUP = { features: 'popup,width=480,height=640', name: 'hoya-oauth' }

/** 多久看一次登入的視窗回到本站了沒有，毫秒 */
const POLL_MS = 250

/** 換權杖的回答沒有寫多久到期時用的秒數 */
const TOKEN_SECONDS = 3600

/** code_verifier 與 state 各用幾個亂數的位元組 */
const RANDOM_BYTES = 32

/** 聽著換到新憑證的：憑證的鍵與新的憑證 */
const listeners = new Set<(key: string, secret: OAuthSecret) => void>()

/** 換新權杖的請求：更新用的權杖 → 換到的憑證，同一把更新用的權杖只換一次 */
const renewing = new Map<string, Promise<OAuthSecret | undefined>>()

/**
 * 位元組寫成 base64url：+ 換成 -、/ 換成 _，去掉結尾的 =。
 * @param bytes 位元組
 * @returns base64url 的字
 */
function base64url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * 一段亂數的字：code_verifier 與 state 用它。
 * @returns base64url 的字
 */
function randomText(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(RANDOM_BYTES)))
}

/**
 * PKCE 的 code_challenge：code_verifier 的 SHA-256 寫成 base64url。
 * @param verifier code_verifier
 * @returns code_challenge
 */
async function challengeOf(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(digest))
}

/**
 * 回呼的網址：本站的根接上回呼的路徑。
 * @returns 網址
 */
function callbackUrl(): string {
  return `${location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}${SITE_PATHS.oauth}`
}

/**
 * 換到的新憑證交給每一個聽著的。
 * @param key 憑證的鍵
 * @param secret 新的憑證
 */
function tell(key: string, secret: OAuthSecret): void {
  for (const listener of listeners) listener(key, secret)
}

/**
 * 等登入的視窗回到回呼的網址：每隔一下子讀它的網址，還在服務的網域時讀不到，關掉時停。
 * @param popup 登入的視窗
 * @param redirect 回呼的網址
 * @returns 回呼的網址的參數，視窗關掉時是沒有
 */
function answerOf(popup: Window, redirect: string): Promise<URLSearchParams | undefined> {
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      // 視窗關掉時停，當成沒有登入
      if (popup.closed) {
        clearInterval(timer)
        resolve(undefined)
        return
      }

      // 視窗還在服務的網域時讀它的網址會拋出錯誤，下一次再看
      let at: URL
      try {
        at = new URL(popup.location.href)
      } catch {
        return
      }
      if (`${at.origin}${at.pathname}` !== redirect) return
      clearInterval(timer)
      resolve(at.searchParams)
    }, POLL_MS)
  })
}

/**
 * 向換權杖的網址換權杖：表單的內容帶著用戶端的識別，回答要有 access_token。
 * @param oauth 服務的 OAuth2 登入
 * @param form 表單的內容：授權碼或更新用的權杖
 * @param refresh 回答沒有新的更新用的權杖時留著的那一把，沒有時是沒有
 * @returns 權杖、到期的時間與更新用的權杖，換不到時是沒有
 */
async function exchange(
  oauth: OAuthSpec,
  form: Record<string, string>,
  refresh?: string,
): Promise<OAuthSecret | undefined> {
  // 表單的內容帶著用戶端的識別，回答讀不成 JSON 或沒有 access_token 時是沒有
  const response = await fetch(oauth.token, {
    body: new URLSearchParams({ client_id: oauth.client, ...form }),
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    method: 'POST',
  }).catch(() => undefined)
  const body: unknown = response?.ok ? await response.json().catch(() => undefined) : undefined
  if (!isRecord(body) || !isText(body.access_token)) return undefined

  // 到期的時間照回答的秒數，沒有寫或小於等於 0 時用預設的秒數
  const seconds = Number(body.expires_in)
  const life = isFiniteNumber(seconds) && seconds > 0 ? seconds : TOKEN_SECONDS
  const next = isText(body.refresh_token) ? body.refresh_token : refresh
  return {
    token: body.access_token,
    until: new Date(Date.now() + life * 1000).toISOString(),
    who: '',
    ...(next ? { refresh: next } : {}),
  }
}

/**
 * 服務的規格裡的 OAuth2 登入。
 * @param url 服務填的網址
 * @returns OAuth2 的登入，讀不到規格或規格的驗證另有其他方式時是沒有
 */
async function oauthOf(url: string): Promise<OAuthSpec | undefined> {
  const read = readAuth(await discover(specUrl(url)))
  return 'problem' in read ? undefined : read.oauth
}

/**
 * 登入自訂的服務：先開彈出的視窗，讀規格之後帶著 code_challenge 與 state 開授權的網址，回到回呼的網址時核對 state，用授權碼與 code_verifier 換權杖；不論結果都關掉視窗。
 * @param url 服務填的網址
 * @returns 權杖、到期的時間與更新用的權杖，瀏覽器不讓開視窗、規格沒有 OAuth2、關掉視窗、拒絕、state 不符或換不到權杖時是沒有
 */
async function customLogin(url: string): Promise<OAuthSecret | undefined> {
  // 先開視窗再讀規格：瀏覽器只在按下去的當下讓網頁開彈出的視窗
  const popup = window.open('', POPUP.name, POPUP.features)
  if (!popup) return undefined
  try {
    const oauth = await oauthOf(url)
    if (!oauth) return undefined

    // 授權的網址帶著用戶端、回呼的網址、範圍、state 與 code_challenge
    const verifier = randomText()
    const state = randomText()
    const redirect = callbackUrl()
    const at = new URL(oauth.authorize)
    const params = {
      client_id: oauth.client,
      code_challenge: await challengeOf(verifier),
      code_challenge_method: 'S256',
      redirect_uri: redirect,
      response_type: 'code',
      state,
      ...(oauth.scope ? { scope: oauth.scope } : {}),
    }
    for (const [name, value] of Object.entries(params)) at.searchParams.set(name, value)
    popup.location.href = at.href

    // 回到回呼的網址：state 相同、有授權碼時換權杖
    const answer = await answerOf(popup, redirect)
    const code = answer?.get('code')
    if (!code || answer?.get('state') !== state) return undefined
    return await exchange(oauth, {
      code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: redirect,
    })
  } finally {
    popup.close()
  }
}

/**
 * 用更新用的權杖換新的憑證：同一把只換一次，換到時登入的人照舊，換不到時新的憑證少了更新用的權杖；結果交給聽著的。
 * @param key 憑證的鍵
 * @param secret 過期的憑證
 * @param refresh 更新用的權杖
 * @param url 服務填的網址
 * @returns 新的憑證，換不到時是沒有
 */
function renewed(
  key: string,
  secret: OAuthSecret,
  refresh: string,
  url: string,
): Promise<OAuthSecret | undefined> {
  const asked = renewing.get(refresh)
  if (asked) return asked
  const asking = (async (): Promise<OAuthSecret | undefined> => {
    const oauth = await oauthOf(url)
    const next = oauth
      ? await exchange(oauth, { grant_type: 'refresh_token', refresh_token: refresh }, refresh)
      : undefined
    const kept = next
      ? { ...next, who: secret.who }
      : { token: secret.token, until: secret.until, who: secret.who }
    tell(key, kept)
    return next && kept
  })()
  renewing.set(refresh, asking)
  return asking
}

/**
 * 聽著換到新的憑證：過期的權杖換到新的，或換不到、少了更新用的權杖。
 * @param listener 收到憑證的鍵與新的憑證
 * @returns 不再聽的函式
 */
export function onRenewed(listener: (key: string, secret: OAuthSecret) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * 拿到可以用的權杖：資料源與儲存空間共用。金鑰原樣；OAuth2 還沒過期時是權杖，過期時有更新用的權杖與服務的網址就換新的，換到的又過期時接著換。
 * @param key 憑證的鍵：資料源或儲存的地方的鍵
 * @param secrets 本裝置存的憑證
 * @param url 自訂的服務填的網址，過期時讀它的規格換新的權杖；內建的沒有
 * @returns 金鑰或權杖，沒有憑證時是沒有
 * @throws {MessageError} OAuth2 過期又換不到新的時，要重新登入
 */
export async function tokenFor(
  key: string,
  secrets: Record<string, Secret>,
  url?: string,
): Promise<string | undefined> {
  const stored = secrets[key]
  if (typeof stored !== 'object') return stored
  let secret: OAuthSecret = stored
  while (Date.parse(secret.until) <= Date.now()) {
    const next: OAuthSecret | undefined =
      secret.refresh && url ? await renewed(key, secret, secret.refresh, url) : undefined
    if (!next) throw new MessageError(message('file.stores.loginAgain'))
    secret = next
  }
  return secret.token
}

/**
 * 登入一個儲存的地方或資料源：自訂的服務用授權碼加 PKCE，Google 雲端硬碟用部署設定給的 OAuth 用戶端 ID，沒有給時用填的，其餘的不用登入。
 * @param target 儲存的地方或資料源：鍵與填的網址或一欄
 * @param who 上一次登入的人：Google 雲端硬碟照它登入同一個帳號，沒有登入過時是沒有
 * @returns 權杖、登入的人、到期的時間與更新用的權杖，不用登入、少了網址或用戶端 ID、沒有登入時是沒有
 */
export function loginTo(target: StorageTarget, who?: string): Promise<OAuthSecret | undefined> {
  if (isCustom(target.key)) return target.url ? customLogin(target.url) : Promise.resolve(undefined)
  const client = GOOGLE_CLIENT_ID || target.url
  return target.key === 'drive' && client ? driveLogin(client, who) : Promise.resolve(undefined)
}
