/** SectionCallout.vue 的測試：提醒框的等級、圖示、名稱與說明照這一段，鍵寫在 data-key */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { CalloutSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import { loadIcons } from '@/composables/useIcons'

import SectionCallout from '../SectionCallout.vue'

/** 一段：注意 */
const SECTION: CalloutSection = {
  key: 'tip',
  level: 'warning',
  name: '注意',
  note: '併入之後回不去，先備份一份再做。',
  ui: 'callout',
}

describe('SectionCallout.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('注意 → 警告的提醒框，名稱與說明，鍵寫在 data-key', () => {
    const wrapper = mount(SectionCallout, { props: { section: SECTION } })
    expect([
      wrapper.attributes('data-ui'),
      wrapper.attributes('data-key'),
      wrapper.attributes('data-level'),
      wrapper.findComponent(BaseIcon).props('name'),
      wrapper.text(),
    ]).toEqual(['callout', 'tip', 'warning', 'ph:warning', '注意併入之後回不去，先備份一份再做。'])
  })

  it('進階帶燈泡的圖示 → 中性的等級，圖示換成燈泡', () => {
    const wrapper = mount(SectionCallout, {
      props: { section: { ...SECTION, icon: 'ph:lightbulb', level: 'neutral', name: '進階' } },
    })
    expect([
      wrapper.attributes('data-level'),
      wrapper.findComponent(BaseIcon).props('name'),
    ]).toEqual(['neutral', 'ph:lightbulb'])
  })
})
