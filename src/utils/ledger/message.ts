/** 給人看的字的寫法：交出一句字、拋出帶著一句字的錯誤、把一句字照語系換成字、讀出帶著位置的問題 */

import type { Lookup, Message, MessageKey, MessageParam, Translate } from '@/types/message'

/** 帶著一句給人看的字的錯誤 */
export class MessageError extends Error {
  /** 給人看的字 */
  readonly detail: Message

  /**
   * 建立錯誤。
   * @param detail 給人看的字
   */
  constructor(detail: Message) {
    super(detail.key)
    this.detail = detail
  }
}

/**
 * 一句給人看的字。
 * @param key 語系的鍵
 * @param params 代進去的值
 * @returns 一句字，沒有代進去的值時只有鍵
 */
export function message(key: MessageKey, params?: Record<string, MessageParam>): Message {
  return params ? { key, params } : { key }
}

/**
 * 使用者或外部服務給的字，包成一句字。
 * @param text 字
 * @returns 原樣顯示那一段字的一句字
 */
export function literal(text: string): Message {
  return { key: 'common.text', params: { text } }
}

/**
 * 把一句字照語系換成字的函式。
 * @param lookup 語系的翻譯函式
 * @returns 換字的函式：代進去的一句字先換成字，幾個值以語系的分隔號相接，數字 n 是單複數的依據
 */
export function translator(lookup: Lookup): Translate {
  const separator = lookup('common.listSeparator', {})
  const valueOf = (value: MessageParam): string => {
    if (Array.isArray(value)) return value.map(valueOf).join(separator)
    if (typeof value === 'object') return say(value)
    return String(value)
  }
  const say = (m: Message): string => {
    const named = Object.fromEntries(
      Object.entries(m.params ?? {}).map(([k, v]) => [k, valueOf(v)]),
    )
    const count = m.params?.n
    return typeof count === 'number' ? lookup(m.key, named, count) : lookup(m.key, named)
  }
  return say
}

/**
 * 代進一句字的值是一句字。
 * @param value 代進去的值
 * @returns 是一句字時是 true，字、數與清單是 false
 */
export function isMessage(value: MessageParam | undefined): value is Message {
  return typeof value === 'object' && !Array.isArray(value)
}

/**
 * 帶著位置的問題分成位置與問題本身：寫成 problems.located 的問題，位置與問題都是一句字。
 * @param problem 一句問題
 * @returns 位置與去掉位置的問題；沒有位置的問題原樣當成問題本身，位置是沒有
 */
export function locatedOf(problem: Message): { at?: Message; problem: Message } {
  const at = problem.params?.at
  const inner = problem.params?.problem
  if (problem.key !== 'problems.located' || !isMessage(at) || !isMessage(inner)) return { problem }
  return { at, problem: inner }
}

/**
 * 代進一句字的值：字串與數字原樣，其餘寫成字。
 * @param value 任何值
 * @returns 代進去的值
 */
export function paramOf(value: unknown): MessageParam {
  return typeof value === 'string' || typeof value === 'number' ? value : String(value)
}
