/** BaseStepper.vue 的測試：值在正中間、加粗、數字等寬，減與加是只有圖示的按鈕，走不到的那一頭停用，按了發出事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseButton from '../BaseButton.vue'
import BaseStepper from '../BaseStepper.vue'

/** 加減的屬性 */
const PROPS = { less: { name: '少一個月' }, more: { name: '多一個月' }, value: '每 2 個月' }

describe('BaseStepper.vue', () => {
  it('值 → 在正中間佔剩下的寬、加粗、數字等寬', () => {
    const text = mount(BaseStepper, { props: PROPS }).findComponent({ name: 'BaseText' })
    expect([text.props('strong'), text.props('numeric'), text.text()]).toEqual([
      true,
      true,
      '每 2 個月',
    ])
    expect(text.classes()).toEqual(expect.arrayContaining(['flex-1', 'text-center']))
  })

  it('減與加 → 只有圖示的按鈕，名稱是交進來的', () => {
    const buttons = mount(BaseStepper, { props: PROPS }).findAllComponents(BaseButton)
    expect(buttons.map((b) => [b.props('icon'), b.props('iconOnly'), b.props('name')])).toEqual([
      ['ph:minus', true, '少一個月'],
      ['ph:plus', true, '多一個月'],
    ])
  })

  it('走不到的那一頭 → 那一顆停用', () => {
    const wrapper = mount(BaseStepper, {
      props: { ...PROPS, less: { disabled: true, name: '少一個月' } },
    })
    expect(wrapper.findAll('button').map((b) => b.attributes('disabled') !== undefined)).toEqual([
      true,
      false,
    ])
  })

  it('按了減與加 → 發出 less 與 more', async () => {
    const wrapper = mount(BaseStepper, { props: PROPS })
    const [less, more] = wrapper.findAll('button')
    await less?.trigger('click')
    await more?.trigger('click')
    expect([wrapper.emitted('less'), wrapper.emitted('more')]).toEqual([[[]], [[]]])
  })
})
