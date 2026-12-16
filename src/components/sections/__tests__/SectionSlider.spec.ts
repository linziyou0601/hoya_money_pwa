/** SectionSlider.vue 的測試：名稱、說明與問題寫在欄上，滑桿在下，按了加送出修改的事件，值由滑桿補上 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { SliderSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionSlider from '../SectionSlider.vue'

/** 一段：緩衝，0 到 1，一格 0.1 */
const SECTION: SliderSection = {
  key: 'buffer',
  max: 1,
  min: 0,
  name: '緩衝',
  note: '時代退一級之前的餘裕',
  on: { change: { key: 'buffer', type: 'config' } },
  step: 0.1,
  ui: 'slider',
  value: 0.5,
}

describe('SectionSlider.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('滑桿 → 名稱與說明寫在欄上，滑桿在下，鍵寫在 data-key', () => {
    const wrapper = mount(SectionSlider, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('field')
    expect(wrapper.attributes('data-key')).toBe('buffer')
    expect(wrapper.get('[data-label]').text()).toBe('緩衝')
    expect(wrapper.find('[data-ui="slider"]').exists()).toBe(true)
  })

  it('按了加 → 送出修改的事件，值是多一格', async () => {
    const wrapper = mount(SectionSlider, { props: { section: SECTION } })
    await wrapper.findAll('[data-ui="slider"] > [data-ui="button"]').at(-1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ key: 'buffer', type: 'config', value: 0.6 }]])
  })
})
