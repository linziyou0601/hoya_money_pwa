/** SectionSay.vue 的測試：寫成「名稱：值」的是一欄，名稱在上、值在下，其餘是一句弱化的說明 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { SaySection } from '@/types/sections'

import SectionSay from '../SectionSay.vue'

/** 一段：名稱與值 */
const SECTION: SaySection = { key: 'say', text: '版本：1.2.0', ui: 'say' }

describe('SectionSay.vue', () => {
  it('名稱：值 → 一欄，名稱在上、值在下，鍵寫在 data-key', () => {
    const wrapper = mount(SectionSay, { props: { section: SECTION } })
    const field = wrapper.get('[data-key="say"]')
    expect(field.attributes('data-ui')).toBe('field')
    expect(field.get('[data-label]').text()).toBe('版本')
    expect(field.get('p').text()).toBe('1.2.0')
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('沒有冒號 → 一句弱化的說明', () => {
    const wrapper = mount(SectionSay, {
      props: { section: { ...SECTION, text: '資料只存在這台裝置' } },
    })
    const line = wrapper.get('[data-key="say"]')
    expect(line.attributes('data-ui')).toBe('text')
    expect(line.attributes('data-size')).toBe('note')
    expect(line.text()).toBe('資料只存在這台裝置')
  })

  it('冒號在最前面 → 畫成一句說明，沒有欄', () => {
    const wrapper = mount(SectionSay, { props: { section: { ...SECTION, text: '：值' } } })
    expect(wrapper.find('[data-ui="field"]').exists()).toBe(false)
  })
})
