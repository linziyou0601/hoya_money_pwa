/** BasePicker.vue 的測試：不打字時一段一段排，打字時是全部裡符合的；沒有符合的寫一句話；項目多時先畫一批，最後一個捲到快看得到時畫下一批 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BasePicker from '../BasePicker.vue'

/** 分段：銀行與現金 */
const GROUPS = [
  { key: 'bank', name: '銀行', items: ['活存', '定存'] },
  { key: 'cash', name: '現金', items: ['錢包'] },
]

/**
 * 一個項目畫成一顆標著名稱的 i。
 * @param scope 項目與打的字
 * @param scope.item 項目
 * @returns 節點
 */
function item({ item }: { item: string }) {
  return h('i', { 'data-name': item })
}

describe('BasePicker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  // 每一個測試之後換回全域的物件
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('不打字而且有分段 → 一段一段排，每一段一行小標', () => {
    const wrapper = mount(BasePicker<string>, {
      props: { groups: GROUPS, hint: '搜尋', textOf: (x: string) => x },
      slots: { item },
    })
    expect(wrapper.findAll('h4').map((x) => x.text())).toEqual(['銀行', '現金'])
    expect(wrapper.findAll('[data-name]')).toHaveLength(3)
    expect(wrapper.attributes('data-count')).toBe('3')
  })

  it('打字 → 全部裡符合的，沒有小標；沒有符合的 → 寫一句話', async () => {
    const wrapper = mount(BasePicker<string>, {
      props: { groups: GROUPS, hint: '搜尋', textOf: (x: string) => x },
      slots: { item },
    })
    await wrapper.get('input').setValue('存')
    expect(wrapper.findAll('[data-name]').map((x) => x.attributes('data-name'))).toEqual([
      '活存',
      '定存',
    ])
    expect(wrapper.find('h4').exists()).toBe(false)
    await wrapper.get('input').setValue('火星')
    expect(wrapper.find('[data-items]').exists()).toBe(false)
    expect(wrapper.get('p').text()).toBe('沒有符合的項目')
  })

  it('項目比一批多 → 先畫一批，最後一個捲到快看得到時畫下一批', async () => {
    let notify: (entries: Array<{ isIntersecting: boolean }>) => void = () => {}
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        /**
         * 記下通知的函式。
         * @param callback 通知的函式
         */
        constructor(callback: typeof notify) {
          notify = callback
        }
        /** 停止觀察 */
        disconnect(): void {}
        /** 開始觀察 */
        observe(): void {}
      },
    )
    const wrapper = mount(BasePicker<string>, {
      props: { hint: '搜尋', items: ['a', 'b', 'c', 'd', 'e'], step: 2, textOf: (x: string) => x },
      slots: { item },
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('[data-name]')).toHaveLength(2)
    notify([{ isIntersecting: true }])
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('[data-name]')).toHaveLength(4)
  })
})
