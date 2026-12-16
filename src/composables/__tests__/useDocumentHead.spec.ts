/** useDocumentHead.ts 的測試：標題照目前的頁面與語系，有名稱的頁寫頁面的名稱接產品的名稱，其餘只寫產品的名稱；html 的 lang 照語系，切語言時隨著換 */

import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import { i18n } from '@/locales'

import { useDocumentHead } from '../useDocumentHead'

/** 用它的元件 */
const Probe = defineComponent({
  setup() {
    useDocumentHead()
    return () => h('p')
  },
})

/**
 * 放上畫面並走到一個路徑。
 * @param path 路徑
 * @returns 放上畫面的元件
 */
async function mountAt(path: string): Promise<ReturnType<typeof mount>> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/privacy', '/terms', '/app'].map((p) => ({
      component: { render: () => null },
      path: p,
    })),
  })
  await router.push(path)
  return mount(Probe, { global: { plugins: [router, i18n] } })
}

describe('useDocumentHead.ts', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-TW'
  })

  describe('useDocumentHead', () => {
    it('主頁與應用程式 → 標題只寫產品的名稱；隱私權政策與服務條款 → 頁面的名稱接產品的名稱', async () => {
      const seen: string[] = []
      for (const path of ['/', '/app', '/privacy', '/terms']) {
        const wrapper = await mountAt(path)
        seen.push(document.title)
        wrapper.unmount()
      }
      expect(seen).toEqual([
        'Hoya 記帳',
        'Hoya 記帳',
        '隱私權政策 - Hoya 記帳',
        '服務條款 - Hoya 記帳',
      ])
    })

    it('切語言 → 標題與 html 的 lang 隨著換', async () => {
      const wrapper = await mountAt('/privacy')
      const seen = [[document.title, document.documentElement.lang]]
      i18n.global.locale.value = 'en'
      await nextTick()
      seen.push([document.title, document.documentElement.lang])
      i18n.global.locale.value = 'zh-CN'
      await nextTick()
      seen.push([document.title, document.documentElement.lang])
      wrapper.unmount()
      expect(seen).toEqual([
        ['隱私權政策 - Hoya 記帳', 'zh-TW'],
        ['Privacy Policy - Hoya Money', 'en'],
        ['隐私权政策 - Hoya 记账', 'zh-CN'],
      ])
    })
  })
})
