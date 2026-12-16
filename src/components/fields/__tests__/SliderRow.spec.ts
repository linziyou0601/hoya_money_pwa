/** SliderRow.vue 的測試：放開或按加時送出修改的事件，值由元件補上 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { SliderSpec } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SliderRow from '../SliderRow.vue'

/** 時代退一級的緩衝：0 到 1，一格 0.1 */
const SLIDER: SliderSpec = {
  max: 1,
  min: 0,
  name: '緩衝',
  on: { change: { key: 'buffer', type: 'config' } },
  step: 0.1,
  value: 0.5,
}

describe('SliderRow.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按了加 → 送出修改的事件，值是多一格', async () => {
    const wrapper = mount(SliderRow, { props: { slider: SLIDER } })
    const buttons = wrapper.findAll('[data-ui="slider"] > [data-ui="button"]')
    await buttons.at(-1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ key: 'buffer', type: 'config', value: 0.6 }]])
  })
})
