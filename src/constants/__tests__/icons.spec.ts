/** icons.ts 的測試：分類的鍵與名稱的鍵都不重複，每一個名稱在每一個語系都有字 */

import { describe, expect, it } from 'vitest'

import { i18n, LOCALES } from '@/locales'

import { ICON_CATEGORIES } from '../icons'

describe('icons.ts', () => {
  it('每一個分類 → Phosphor 的分類與名稱的鍵都不重複，系統在裡面', () => {
    const categories = ICON_CATEGORIES.map(([category]) => category)
    const keys = ICON_CATEGORIES.map(([, key]) => key)
    expect(new Set(categories).size).toBe(categories.length)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toContain('system')
  })

  it('每一個分類與自己的圖示 → 每一個語系都有名稱', () => {
    for (const locale of LOCALES)
      for (const key of ['own', ...ICON_CATEGORIES.map(([, k]) => k)])
        expect(i18n.global.te(`widgets.iconSets.${key}`, locale)).toBe(true)
  })
})
