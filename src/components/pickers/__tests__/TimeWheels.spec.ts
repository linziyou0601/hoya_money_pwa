/** TimeWheels.vue 的測試：一欄一個滾輪，滾輪之間是分隔的字；停在別的格送出那一格的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { WheelsSpec } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import TimeWheels from '../TimeWheels.vue'

/** 點與分各三格，選了 01:00 */
const WHEELS: WheelsSpec = {
  columns: ['點', '分'].map((name, k) => ({
    name,
    options: ['00', '01', '02'].map((key) => ({
      key,
      name: key,
      on: { press: { type: 'time', value: k ? `01:${key}` : `${key}:00` } },
      ...(key === (k ? '00' : '01') ? { selected: true } : {}),
    })),
  })),
  joint: ':',
}

describe('TimeWheels.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn<(options?: ScrollToOptions) => void>(),
    })
  })

  it('每一欄 → 一個滾輪，中間是分隔的字，選了的那一格標選取', () => {
    const wrapper = mount(TimeWheels, { props: { wheels: WHEELS } })
    expect(wrapper.findAll('[data-ui="wheel"]')).toHaveLength(2)
    expect(wrapper.get('[data-joint]').text()).toBe(':')
    expect(
      wrapper.findAll('[aria-selected="true"]').map((cell) => cell.attributes('data-key')),
    ).toEqual(['01', '00'])
  })

  it('分停在 02 → 送出 01:02', async () => {
    const wrapper = mount(TimeWheels, { props: { wheels: WHEELS } })
    const track = wrapper.findAll('[data-track]')[1]
    if (!track) throw new Error('沒有分的滾輪')
    track.element.scrollTop = 2
    await track.trigger('scrollend')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'time', value: '01:02' }]])
  })
})
