/** BaseWheel.vue 的測試：一個選項一格，選了的那一格加粗、到頭時那一邊的按鈕停用；鍵盤與按鈕捲一格，停下時發出停在的那一格，和選了的相同時不發 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseWheel from '../BaseWheel.vue'

/** 幾點：00 到 05，選了 00 */
const PROPS = {
  name: '點',
  options: ['00', '01', '02', '03', '04', '05'].map((key) => ({ key, name: key })),
  picked: '00',
}

describe('BaseWheel.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn<(options?: ScrollToOptions) => void>(),
    })
  })

  it('選了第一格 → 那一格加粗、標選取，往前一格的按鈕停用', () => {
    const wrapper = mount(BaseWheel, { props: PROPS })
    const cells = wrapper.findAll('[data-track] > span')
    expect(cells.map((c) => c.attributes('aria-selected'))).toEqual([
      'true',
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect(cells[0]?.classes()).toContain('text-body-strong')
    const [prev, next] = wrapper.findAll('[data-ui="button"]')
    expect([prev?.attributes('disabled'), next?.attributes('disabled')]).toEqual(['', undefined])
    expect(wrapper.get('[data-track]').attributes('aria-valuetext')).toBe('00')
  })

  it('按下鍵與 End → 往後捲一格與捲到最後一格', async () => {
    const wrapper = mount(BaseWheel, { props: PROPS })
    const track = wrapper.get('[data-track]')
    const scroll = vi.mocked(track.element.scrollTo)
    scroll.mockClear()
    await track.trigger('keydown', { key: 'ArrowDown' })
    await track.trigger('keydown', { key: 'End' })
    expect(scroll.mock.calls.map(([options]) => options)).toEqual([
      { behavior: 'smooth', top: 1 },
      { behavior: 'smooth', top: 5 },
    ])
  })

  it('停在別的格 → 發出那一格的鍵；停在選了的那一格 → 不發', async () => {
    const wrapper = mount(BaseWheel, { props: PROPS })
    const track = wrapper.get('[data-track]')
    track.element.scrollTop = 0
    await track.trigger('scrollend')
    track.element.scrollTop = 3
    await track.trigger('scroll')
    await track.trigger('scrollend')
    expect(wrapper.emitted('pick')).toEqual([['03']])
    expect(track.attributes('aria-valuenow')).toBe('3')
  })
})
