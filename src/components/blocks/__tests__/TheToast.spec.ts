/** TheToast.vue 的測試：一則提示訊息寫等級與說明，按了關閉送出收起的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import TheToast from '../TheToast.vue'

describe('TheToast.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('畫出來 → 說明寫出來，按了關閉送出收起的事件', async () => {
    const wrapper = mount(TheToast, { props: { toast: { level: 'good', n: 1, name: '已儲存' } } })
    expect(wrapper.attributes('data-ui')).toBe('toast')
    expect(wrapper.text()).toContain('已儲存')
    await wrapper.get('[data-ui="button"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'toast' }]])
  })
})
