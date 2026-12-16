/** index.ts 的測試：每一種語系的鍵相同、每一句代進去的名稱相同或在挑選的名稱裡、沒有空的字；每一種語言的名稱是它自己的寫法 */

import { describe, expect, it } from 'vitest'

import en from '../en'
import { i18n, LANGUAGE_NAMES, LOCALES, pickLocale } from '../index'
import zhCN from '../zh-CN'
import zhTW from '../zh-TW'

/** 每一種語系的字 */
const MESSAGES = { en, 'zh-CN': zhCN, 'zh-TW': zhTW }

/** 每一種語系代進不同名稱的鍵：鍵 → 程式代進去的每一個名稱，每一種語系挑它要的 */
const CHOOSING: Record<string, string[]> = {
  // 月曆的年月：中文代月份的數字，英文代瀏覽器給的月份簡稱
  'parts.calendar.month': ['month', 'name', 'year'],
  // 月份：中文代數字，英文代瀏覽器給的簡稱
  'parts.chart.month': ['month', 'name'],
  // 整數的萬：中文代萬數，英文代千數
  'widgets.how.tenThousand': ['k', 'n'],
  // 條款修改的日期：照原文的寫法，中文代年月日，英文代長日期
  'legal.privacy.sections.changes.text': ['date', 'day', 'month', 'year'],
  'legal.terms.sections.changes.text': ['date', 'day', 'month', 'year'],
}

/**
 * 一棵字的樹攤平成「鍵 → 字」。
 * @param tree 字的樹
 * @param prefix 前面的鍵
 * @returns 每一個字串的路徑與字
 */
function leavesOf(tree: object, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string') out.set(`${prefix}${key}`, value)
    else if (typeof value === 'object' && value !== null) {
      for (const [k, v] of leavesOf(value, `${prefix}${key}.`)) out.set(k, v)
    }
  }
  return out
}

/**
 * 一句字裡代進去的名稱。
 * @param text 字
 * @returns 大括號裡的名稱，不重複、照字母排序
 */
function namesOf(text: string): string[] {
  return [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? ''))].sort()
}

describe('index.ts', () => {
  it('每一種語系 → 和正體中文的鍵相同', () => {
    const want = [...leavesOf(zhTW).keys()].sort()
    for (const locale of LOCALES)
      expect([...leavesOf(MESSAGES[locale]).keys()].sort()).toEqual(want)
  })

  it('同一個鍵在每一種語系 → 代進去的名稱相同', () => {
    const base = leavesOf(zhTW)
    const differ = LOCALES.flatMap((locale) =>
      [...leavesOf(MESSAGES[locale])]
        .filter(([key]) => !(key in CHOOSING))
        .filter(([key, text]) => namesOf(text).join() !== namesOf(base.get(key) ?? '').join())
        .map(([key]) => `${locale} ${key}`),
    )
    expect(differ).toEqual([])
  })

  it('每一種語系挑名稱的鍵 → 用到的名稱都在程式代進去的那幾個裡', () => {
    for (const locale of LOCALES) {
      const leaves = leavesOf(MESSAGES[locale])
      for (const [key, names] of Object.entries(CHOOSING)) {
        const used = namesOf(leaves.get(key) ?? '')
        expect([key, used.length > 0 && used.every((n) => names.includes(n))]).toEqual([key, true])
      }
    }
  })

  it('每一句字 → 有內容', () => {
    for (const locale of LOCALES) {
      for (const [key, text] of leavesOf(MESSAGES[locale]))
        expect([key, text.trim().length > 0]).toEqual([key, true])
    }
  })

  it('每一種語言的名稱 → 每一個支援的語系都有，每一種語系裡寫的都是那一種語言自己的寫法', () => {
    const names = LOCALES.map((locale) =>
      LOCALES.map((shown) => i18n.global.t(LANGUAGE_NAMES[locale], {}, { locale: shown })),
    )
    expect(names).toEqual([
      ['正體中文', '正體中文', '正體中文'],
      ['简体中文', '简体中文', '简体中文'],
      ['English', 'English', 'English'],
    ])
  })

  describe('pickLocale', () => {
    it('完全相同的語系 → 那一個；繁體中文的地區 → 正體中文；其餘的中文 → 简体中文；其餘的語言 → English；沒有偏好 → 正體中文', () => {
      expect([
        pickLocale(['zh-CN']),
        pickLocale(['zh-HK']),
        pickLocale(['zh-Hant-TW']),
        pickLocale(['zh']),
        pickLocale(['fr-FR', 'zh-TW']),
        pickLocale([]),
      ]).toEqual(['zh-CN', 'zh-TW', 'zh-TW', 'zh-CN', 'en', 'zh-TW'])
    })
  })
})
