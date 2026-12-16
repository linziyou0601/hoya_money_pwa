/** landing.ts 的測試：展示與承諾的每一個鍵不重複，每一個語系都有字 */

import { describe, expect, it } from 'vitest'

import { i18n, LOCALES } from '@/locales'

import { LANDING_PROMISES, LANDING_SHOWCASE } from '../landing'

describe('landing.ts', () => {
  it('展示的每一列 → 鍵不重複，每一個語系都有分類、小標與每一點', () => {
    const keys = LANDING_SHOWCASE.map((one) => one.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const locale of LOCALES)
      for (const key of keys)
        for (const part of ['kicker', 'title', 'points'])
          expect(i18n.global.te(`home.showcase.sections.${key}.${part}`, locale)).toBe(true)
  })

  it('承諾的每一格 → 鍵不重複，每一個語系都有名稱與一句話', () => {
    const keys = LANDING_PROMISES.map((one) => one.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const locale of LOCALES)
      for (const key of keys)
        for (const part of ['title', 'text'])
          expect(i18n.global.te(`home.promise.sections.${key}.${part}`, locale)).toBe(true)
  })
})
