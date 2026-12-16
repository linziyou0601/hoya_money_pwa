/** 雜湊：內容的寫法固定，內容相同時雜湊就相同，本機與遠端有沒有修改都由它比出來 */

import type { Ledger } from '@/types/ledger'
import type { WorldState } from '@/types/world'

/** 雜湊留幾個十六進位的字 */
const HASH_LENGTH = 16

/** SHA-256 每一輪的常數：由小到大每一個質數的立方根的小數部分 */
const ROUND_CONSTANTS = Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

/** SHA-256 的起始值：由小到大每一個質數的平方根的小數部分 */
const INITIAL = Uint32Array.from([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
])

/** 每一樣東西自己的雜湊，寫入不改原來的物件，同一個物件算一次 */
const itemHashes = new WeakMap<object, string>()

/** 整本帳的雜湊，照帳本與狀態這一對物件留著 */
const ledgerHashes = new WeakMap<Ledger, WeakMap<WorldState, string>>()

/**
 * 向右轉幾位。
 * @param x 32 位元的整數
 * @param n 幾位
 * @returns 轉過的整數
 */
function rotate(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n))
}

/**
 * 讀一個 32 位元的字。
 * @param words 字
 * @param i 第幾個
 * @returns 那一個字，超出範圍時是 0
 */
function wordAt(words: Uint32Array, i: number): number {
  return words[i] ?? 0
}

/**
 * 壓縮一塊：把這一塊展開的字併進雜湊。
 * @param hash 雜湊的每一個字，原地更新
 * @param words 這一塊展開的字
 */
function compress(hash: Uint32Array, words: Uint32Array): void {
  let a = wordAt(hash, 0)
  let b = wordAt(hash, 1)
  let c = wordAt(hash, 2)
  let d = wordAt(hash, 3)
  let e = wordAt(hash, 4)
  let f = wordAt(hash, 5)
  let g = wordAt(hash, 6)
  let h = wordAt(hash, 7)
  for (let i = 0; i < 64; i++) {
    const t1 =
      (h +
        (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) +
        ((e & f) ^ (~e & g)) +
        wordAt(ROUND_CONSTANTS, i) +
        wordAt(words, i)) >>>
      0
    const t2 =
      ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
    h = g
    g = f
    f = e
    e = (d + t1) >>> 0
    d = c
    c = b
    b = a
    a = (t1 + t2) >>> 0
  }

  // 這一塊的結果加回雜湊
  ;[a, b, c, d, e, f, g, h].forEach((x, i) => {
    hash[i] = (wordAt(hash, i) + x) >>> 0
  })
}

/**
 * 一樣東西的雜湊，同一個物件只算一次。
 * @param value 一樣東西
 * @returns 雜湊
 */
function itemHash(value: unknown): string {
  if (typeof value !== 'object' || value === null)
    return sha256(stable(value) ?? '').slice(0, HASH_LENGTH)
  const known = itemHashes.get(value)
  if (known) return known
  const hash = sha256(stable(value) ?? '').slice(0, HASH_LENGTH)
  itemHashes.set(value, hash)
  return hash
}

/**
 * 內容寫成固定的字串：物件的鍵照字母排序，值是 undefined 的鍵略過。
 * @param value 內容
 * @returns 字串，value 是 undefined 或函式時是沒有
 */
export function stable(value: unknown): string | undefined {
  if (typeof value === 'undefined' || typeof value === 'function') return undefined
  if (value === null || typeof value !== 'object') return JSON.stringify(value)

  // 陣列：每一個照順序，沒有字串的那一格是空的
  if (Array.isArray(value)) return `[${value.map((x: unknown) => stable(x) ?? '').join(',')}]`

  // 物件：鍵照字母排序
  const parts: string[] = []
  for (const [key, x] of Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const text = stable(x)
    if (text !== undefined) parts.push(`${JSON.stringify(key)}:${text}`)
  }
  return `{${parts.join(',')}}`
}

/**
 * SHA-256。
 * @param text 字串，以 UTF-8 編碼
 * @returns 十六進位的雜湊
 */
export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const bits = bytes.length * 8
  const total = Math.ceil((bytes.length + 9) / 64) * 64

  // 補位：一個 1、一串 0，最後的位元組寫原本的位元數
  const data = new Uint8Array(total)
  data.set(bytes)
  data[bytes.length] = 0x80
  const view = new DataView(data.buffer)
  view.setUint32(total - 8, Math.floor(bits / 2 ** 32))
  view.setUint32(total - 4, bits >>> 0)

  // 每一塊照 SHA-256 的塊長
  const hash = Uint32Array.from(INITIAL)
  const words = new Uint32Array(64)
  for (let offset = 0; offset < total; offset += 64) {
    for (let i = 0; i < 16; i++) words[i] = view.getUint32(offset + i * 4)
    for (let i = 16; i < 64; i++) {
      const w15 = wordAt(words, i - 15)
      const w2 = wordAt(words, i - 2)
      const s0 = rotate(w15, 7) ^ rotate(w15, 18) ^ (w15 >>> 3)
      const s1 = rotate(w2, 17) ^ rotate(w2, 19) ^ (w2 >>> 10)
      words[i] = (wordAt(words, i - 16) + s0 + wordAt(words, i - 7) + s1) >>> 0
    }
    compress(hash, words)
  }
  return [...hash].map((x) => x.toString(16).padStart(8, '0')).join('')
}

/**
 * 整本帳與狀態的雜湊：由設定與每一樣東西的雜湊算出來，新增一筆交易時多算那一筆。
 * @param ledger 帳本
 * @param state 狀態
 * @returns 雜湊，內容相同時相同
 */
export function hashOf(ledger: Ledger, state: WorldState): string {
  const byState = ledgerHashes.get(ledger) ?? new WeakMap<WorldState, string>()
  ledgerHashes.set(ledger, byState)
  const known = byState.get(state)
  if (known) return known

  // 每一個鍵：清單是每一樣的雜湊，其餘是固定的字串
  const parts = Object.entries(ledger)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]: [string, unknown]) =>
      Array.isArray(value)
        ? `${key}:${value.map(itemHash).join(',')}`
        : `${key}:${stable(value) ?? ''}`,
    )
  const hash = sha256(parts.join('|') + (stable(state) ?? '')).slice(0, HASH_LENGTH)
  byState.set(state, hash)
  return hash
}
