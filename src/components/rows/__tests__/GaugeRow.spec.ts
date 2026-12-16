/** GaugeRow.vue 的測試：名稱、值與說明照屬性畫，有事件的整塊是一張可以按的卡，按了送出它的事件，沒有事件的不包卡 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { GaugeProps } from '@/types/widgets'

import GaugeRow from '../GaugeRow.vue'

/** 按了送出的事件 */
const HOW: AppEvent = { topic: 'era', type: 'how' }

/** 時代的長條 */
const GAUGE: GaugeProps = {
  meter: { value: 0.4 },
  name: '時代',
  note: '第 3 級：淨值 10 萬 到 30 萬',
  on: { press: HOW },
  tip: ['走了 40%'],
  value: '第 3 級',
}

describe('GaugeRow.vue', () => {
  it('有事件 → 整塊是一張可以按的卡，按了送出它的事件，提示寫在 data-tip', async () => {
    const wrapper = mount(GaugeRow, { props: { gauge: GAUGE } })
    const card = wrapper.get('[data-ui="card"]')
    expect(card.element.tagName).toBe('BUTTON')
    expect(wrapper.get('[data-ui="gauge"]').attributes('data-tip')).toContain('走了 40%')
    await card.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[HOW]])
  })

  it('沒有事件 → 不包卡，名稱、值、長條與說明直接排著', () => {
    const wrapper = mount(GaugeRow, {
      props: { gauge: { meter: { value: 0.5 }, name: '量', value: '一半' } },
    })
    expect(wrapper.find('[data-ui="card"]').exists()).toBe(false)
    expect(wrapper.get('[data-line]').text()).toBe('量一半')
    expect(wrapper.find('[data-ui="meter"]').exists()).toBe(true)
  })
})
