/** 給人看的字：支援的語系的代號，核心交出語系的鍵與代進去的值，畫面照語系換成字 */

import type { MessageSchema } from '@/locales'

/** 支援的語系的代號 */
export type Locale = 'zh-TW' | 'zh-CN' | 'en'

/** 一個物件裡每一個字串的路徑，以 . 相接 */
export type LeafPath<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : LeafPath<T[K], `${P}${K}.`>
}[keyof T & string]

/** 語系的字的鍵 */
export type MessageKey = LeafPath<MessageSchema>

/** 代進字裡的值：數字、字、另一句字，或幾個值 */
export type MessageParam = Message | MessageParam[] | number | string

/** 給人看的一句字 */
export interface Message {
  /** 語系的鍵 */
  key: MessageKey
  /** 代進去的值 */
  params?: Record<string, MessageParam>
}

/** 一句字照語系換成字 */
export type Translate = (message: Message) => string

/** 語系的翻譯函式：鍵、代進去的值與單複數的依據 → 字 */
export type Lookup = (key: MessageKey, named: Record<string, string>, count?: number) => string
