/** 轉移到另一台裝置：本裝置的那一筆，本機的那一份、憑證與選的儲存的地方，加上建立與到期的時間，壓縮之後用轉移碼加密成一段字，經 QR、剪貼簿或檔案帶到另一台裝置；接收端用同一個轉移碼解開，讀不出、解不開或過期時交回問題。金鑰由轉移碼經 PBKDF2-SHA256 算出，加密用 AES-256-GCM，壓縮用 gzip，都是瀏覽器內建的 */

import type { DeviceRecord, SealResult, UnsealResult } from '@/types/file'

import { message } from '@/utils/ledger/message'
import { isRecord, isText } from '@/utils/ledger/value'

import { deviceRecordOf } from './deviceStore'
import { fromBase64, toBase64 } from './spaces/shared'

/** 轉移的內容的開頭，帶著格式的版本 */
const VERSION = 'hoya1'

/** 轉移的內容裡每一段的分隔 */
const SEPARATOR = '.'

/** PBKDF2 算幾輪 */
const ROUNDS = 600_000

/** 鹽的位元組數 */
const SALT_BYTES = 16

/** AES-GCM 的 IV 的位元組數 */
const IV_BYTES = 12

/** 產生的轉移碼用的字：數字與英文字母，去掉容易看錯的 I、L、O、U */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** 產生的轉移碼幾組、一組幾個字 */
const CODE_SHAPE = { groups: 4, size: 4 }

/** 自己輸入的轉移碼至少幾個字 */
const CODE_MIN = 8

/** 轉移多久之後過期，毫秒 */
const LIFETIME = 10 * 60 * 1000

/** 壓縮的格式 */
const GZIP = 'gzip'
/**
 * 轉移碼的寫法統一：全形換成半形，去掉空白與 -，英文字母換成大寫。
 * @param code 轉移碼
 * @returns 統一之後的轉移碼
 */
function codeOf(code: string): string {
  return code.normalize('NFKC').replace(/[\s-]/g, '').toUpperCase()
}

/**
 * 轉移碼與鹽算出的金鑰。
 * @param code 統一之後的轉移碼
 * @param salt 鹽
 * @returns AES-256-GCM 的金鑰
 */
async function keyOf(code: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(code),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { hash: 'SHA-256', iterations: ROUNDS, name: 'PBKDF2', salt },
    base,
    { length: 256, name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  )
}

/**
 * 位元組經過一段串流的轉換：壓縮或解壓縮。
 * @param bytes 位元組
 * @param stream 轉換的串流
 * @returns 轉換之後的位元組
 */
async function piped(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer(),
  )
}

/**
 * 位元組寫成網址裡也能用的 base64。
 * @param bytes 位元組
 * @returns 字
 */
function urlSafe(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * 網址裡也能用的 base64 讀回位元組。
 * @param text 字
 * @returns 位元組
 * @throws {DOMException} 字裡有 base64 以外的字時
 */
function bytesOf(text: string): Uint8Array<ArrayBuffer> {
  return fromBase64(text.replace(/-/g, '+').replace(/_/g, '/'))
}

/**
 * 產生一個轉移碼：亂數的字分成幾組，以 - 相接。
 * @returns 轉移碼
 */
export function transferCode(): string {
  const { groups, size } = CODE_SHAPE
  const picks = crypto.getRandomValues(new Uint8Array(groups * size))
  const chars = [...picks].map((n) => ALPHABET[n % ALPHABET.length] ?? '')
  return Array.from({ length: groups }, (_, i) =>
    chars.slice(i * size, (i + 1) * size).join(''),
  ).join('-')
}

/**
 * 封裝本裝置的那一筆：記下建立與到期的時間，壓縮之後用轉移碼加密，包上版本、鹽與 IV；轉移碼是空的時產生一個。
 * @param record 本裝置的那一筆：本機的那一份、憑證與選的儲存的地方
 * @param code 自己輸入的轉移碼，空的時由應用程式產生
 * @param at 建立的那一刻，預設是這一刻
 * @returns 轉移的內容與用的轉移碼，或轉移碼太短的問題
 */
export async function sealRecord(
  record: DeviceRecord,
  code: string,
  at = new Date(),
): Promise<SealResult> {
  const used = code.trim() === '' ? transferCode() : code
  const typed = codeOf(used)
  if (typed.length < CODE_MIN)
    return { problem: message('file.transfer.shortCode', { n: CODE_MIN }) }

  // 建立與到期的時間放進加密的內容，由 AES-GCM 一起驗證，接收端照它判斷過期
  const plain = JSON.stringify({
    created: at.toISOString(),
    expires: new Date(at.getTime() + LIFETIME).toISOString(),
    record,
  })
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const packed = await piped(new TextEncoder().encode(plain), new CompressionStream(GZIP))
  const sealed = await crypto.subtle.encrypt(
    { iv, name: 'AES-GCM' },
    await keyOf(typed, salt),
    packed,
  )
  return {
    code: used,
    text: [VERSION, urlSafe(salt), urlSafe(iv), urlSafe(new Uint8Array(sealed))].join(SEPARATOR),
  }
}

/**
 * 解開轉移的內容：照版本讀出鹽、IV 與密文，用轉移碼解密、解壓縮，到期之前交回那一筆。
 * @param text 轉移的內容
 * @param code 轉移碼
 * @param at 收到的那一刻，預設是這一刻
 * @returns 那一筆：形狀不對的憑證不留、檔案照讀檔的檢查；讀不出、轉移碼不對或過期時是問題
 */
export async function openRecord(
  text: string,
  code: string,
  at = new Date(),
): Promise<UnsealResult> {
  const unreadable = { problem: message('file.transfer.unreadable') }
  const [version, salt, iv, sealed, ...rest] = text.trim().split(SEPARATOR)
  if (version !== VERSION || salt === undefined || iv === undefined || sealed === undefined)
    return unreadable
  if (rest.length) return unreadable

  // 讀回位元組；用轉移碼解密，解不開時是轉移碼不對或內容不完整
  let bytes: {
    salt: Uint8Array<ArrayBuffer>
    iv: Uint8Array<ArrayBuffer>
    sealed: Uint8Array<ArrayBuffer>
  }
  try {
    bytes = { iv: bytesOf(iv), salt: bytesOf(salt), sealed: bytesOf(sealed) }
  } catch {
    return unreadable
  }
  let packed: ArrayBuffer
  try {
    const key = await keyOf(codeOf(code), bytes.salt)
    packed = await crypto.subtle.decrypt({ iv: bytes.iv, name: 'AES-GCM' }, key, bytes.sealed)
  } catch {
    return { problem: message('file.transfer.wrongCode') }
  }

  // 解壓縮與讀出內容，過了到期的時間不收
  let payload: unknown
  try {
    const plain = await piped(new Uint8Array(packed), new DecompressionStream(GZIP))
    payload = JSON.parse(new TextDecoder().decode(plain))
  } catch {
    return unreadable
  }
  if (!isRecord(payload) || !isText(payload.expires)) return unreadable
  if (!(Date.parse(payload.expires) > at.getTime()))
    return { problem: message('file.transfer.expired') }
  return { record: deviceRecordOf(payload.record) }
}

