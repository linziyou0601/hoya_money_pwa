/** 測試用的書：三頁的第二頁，帶著上一頁與下一頁，目錄是空的 */

import type { BookView } from '@/types/page'

/** 書翻到第二頁 */
export const BOOK: BookView = {
  at: 2,
  close: { name: '關閉', on: { press: { type: 'close' } } },
  head: '開始・記帳',
  index: false,
  next: { on: { press: { topic: 'start', type: 'handbook', page: 2 } } },
  page: '2 / 3',
  pageNext: '下一頁',
  pagePrev: '上一頁',
  prev: { on: { press: { topic: 'start', type: 'handbook', page: 0 } } },
  stepNext: '下一步',
  stepPrev: '上一步',
  title: '記一筆',
  toc: [],
  tocName: '目錄',
  toggle: { name: '目錄', on: { press: { type: 'close' } } },
  total: 3,
  where: '2 / 3',
}
