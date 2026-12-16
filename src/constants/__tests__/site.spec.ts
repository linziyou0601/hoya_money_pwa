/** site.ts 的測試：每一頁的路徑在站內、開始使用連到應用程式，網頁標題的寫法對，評估 ID 照部署設定，版本號照 package.json、commit 是短 hash 或空字串，修改的日期是一天，聯絡的地方是回報問題那一頁的網址，隱私權政策與服務條款的每一段在每一個語系都有標題與內文 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n, LOCALES } from '@/locales'

import manifest from '../../../package.json'
import {
  APP_COMMIT,
  APP_VERSION,
  ISSUES_URL,
  LEGAL_DOCS,
  LEGAL_UPDATED,
  PAGE_TITLES,
  SITE_PATHS,
  SITE_START,
} from '../site'

describe('site.ts', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('每一頁的路徑與開始使用 → 一條斜線開頭的站內路徑，開始使用連到應用程式', () => {
    expect(Object.values(SITE_PATHS).every((path) => /^\/(?!\/)/.test(path))).toBe(true)
    expect(SITE_START.href).toBe(SITE_PATHS.app)
  })

  it('網頁標題 → 有名稱的頁在站內的路徑裡，每一個語系都有那一頁的名稱', () => {
    const paths: string[] = Object.values(SITE_PATHS)
    expect(Object.keys(PAGE_TITLES).every((path) => paths.includes(path))).toBe(true)
    for (const locale of LOCALES)
      for (const key of Object.values(PAGE_TITLES))
        expect(i18n.global.te(`site.${key}`, locale)).toBe(true)
  })

  it('評估 ID → 部署設定給的值去掉頭尾的空白；沒有設定或只有空白時是空字串', async () => {
    vi.stubEnv('VITE_ANALYTICS_ID', ' G-ABCDE12345 ')
    vi.resetModules()
    const given = (await import('../site')).ANALYTICS_ID
    vi.stubEnv('VITE_ANALYTICS_ID', '  ')
    vi.resetModules()
    const blank = (await import('../site')).ANALYTICS_ID
    vi.stubEnv('VITE_ANALYTICS_ID', undefined)
    vi.resetModules()
    const unset = (await import('../site')).ANALYTICS_ID
    expect([given, blank, unset]).toEqual(['G-ABCDE12345', '', ''])
  })

  it('版本號與 commit → 版本號是 package.json 的 version，commit 是 git 的短 hash，沒有 git 時是空字串', () => {
    expect(APP_VERSION).toBe(manifest.version)
    expect(APP_COMMIT).toMatch(/^(?:[0-9a-f]{7,})?$/)
  })

  it('修改的日期與聯絡的地方 → 一天的寫法與回報問題那一頁的網址', () => {
    expect(LEGAL_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(ISSUES_URL).toMatch(/^https:\/\/github\.com\/[\w-]+\/[\w-]+\/issues$/)
  })

  it('隱私權政策與服務條款的每一段 → 不重複，每一個語系都有標題、開頭與每一段的標題與內文', () => {
    for (const [doc, { sections }] of Object.entries(LEGAL_DOCS)) {
      expect(new Set(sections).size).toBe(sections.length)
      for (const locale of LOCALES) {
        expect(i18n.global.te(`legal.${doc}.title`, locale)).toBe(true)
        expect(i18n.global.te(`legal.${doc}.intro`, locale)).toBe(true)
        for (const key of sections) {
          expect(i18n.global.te(`legal.${doc}.sections.${key}.title`, locale)).toBe(true)
          expect(i18n.global.te(`legal.${doc}.sections.${key}.text`, locale)).toBe(true)
        }
      }
    }
  })
})
