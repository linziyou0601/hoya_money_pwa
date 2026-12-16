/** BaseSwitches.vue 的測試：連著的是軌道與框裡的小按鈕、有選取的底，分開的一顆一顆、可以排成格子，選取照鍵或選項自己寫的，按了發出第幾顆 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import BaseButton from '../BaseButton.vue'
import BaseSwitches from '../BaseSwitches.vue'

/** 收支的種類 */
const KINDS = [
  { key: 'out', name: '支出' },
  { key: 'in', name: '收入' },
  { key: 'move', name: '轉帳' },
]

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notify: () => void = () => {}

describe('BaseSwitches.vue', () => {
  beforeAll(() => {
    vi.stubGlobal('ResizeObserver', function (callback: () => void) {
      notify = callback
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  it('連著 → 有底的軌道，每一顆是框裡的小按鈕，選取的那一顆按下、有選取的底', () => {
    const wrapper = mount(BaseSwitches, { props: { options: KINDS, picked: 'in' } })
    const buttons = wrapper.findAllComponents(BaseButton)
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['inline-flex', 'bg-fill', 'p-line']))
    expect(buttons.map((b) => b.props('inner'))).toEqual([true, true, true])
    expect(buttons.map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'true', 'false'])
    expect(wrapper.find('[data-thumb]').exists()).toBe(true)
  })

  it('量得到這一組的寬 → 選取的底寫上選取的那一顆的位置與寬，量好了才看得見', async () => {
    const wrapper = mount(BaseSwitches, { props: { options: KINDS, picked: 'in' } })
    await nextTick()
    Object.defineProperty(wrapper.element, 'clientWidth', { value: 176 })
    const now = wrapper.get('[aria-pressed="true"]').element
    Object.defineProperty(now, 'offsetLeft', { value: 60 })
    Object.defineProperty(now, 'offsetWidth', { value: 56 })
    notify()
    await nextTick()
    const thumb = wrapper.get('[data-thumb]')
    expect(thumb.attributes('data-ready')).toBe('')
    expect(thumb.attributes('style')).toBe('--w: 56; --x: 60;')
  })

  it('連著、沒有選取的 → 沒有選取的底', () => {
    const wrapper = mount(BaseSwitches, { props: { options: KINDS } })
    expect(wrapper.find('[data-thumb]').exists()).toBe(false)
  })

  it('分開 → 沒有軌道與選取的底，按鈕是一般的高、放不下時換行', () => {
    const wrapper = mount(BaseSwitches, { props: { apart: true, options: KINDS, picked: 'out' } })
    expect(wrapper.attributes('data-apart')).toBe('')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex-wrap', 'gap-line']))
    expect(wrapper.classes()).not.toContain('bg-fill')
    expect(wrapper.find('[data-thumb]').exists()).toBe(false)
    expect(wrapper.findComponent(BaseButton).props('inner')).toBe(false)
  })

  it('選項自己寫了選取 → 照它，分開的可以選好幾顆', () => {
    const options = KINDS.map((option, i) => ({ ...option, selected: i !== 1 }))
    const wrapper = mount(BaseSwitches, { props: { apart: true, options } })
    expect(wrapper.findAll('button').map((b) => b.attributes('aria-pressed'))).toEqual([
      'true',
      'false',
      'true',
    ])
  })

  it('排成格子 → 一片等寬的格子，一列幾顆寫在 --columns', () => {
    const wrapper = mount(BaseSwitches, { props: { apart: true, columns: 7, options: KINDS } })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['grid', 'gap-hair']))
    expect(wrapper.attributes('style')).toContain('--columns: 7')
  })

  it('等寬 → 撐滿所在的地方', () => {
    const wrapper = mount(BaseSwitches, { props: { equal: true, options: KINDS, picked: 'out' } })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex', 'w-full']))
    expect(wrapper.attributes('data-equal')).toBe('')
  })

  it('按了一顆 → 發出 pick 與第幾顆', async () => {
    const wrapper = mount(BaseSwitches, { props: { options: KINDS, picked: 'out' } })
    await wrapper.findAll('button')[2]?.trigger('click')
    expect(wrapper.emitted('pick')).toEqual([[2]])
  })
})
