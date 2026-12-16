/** NumberCard.vue 的測試：數字或字、說明與問題照屬性畫，沒有動作的卡按了送出卡的事件，有動作的卡只有動作的那一顆能按，放在資訊卡裡的不包卡也不寫名稱 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { NumberCardProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import NumberCard from '../NumberCard.vue'

/** 按了卡送出的事件 */
const OPEN: AppEvent = { id: 'food', type: 'node' }

/** 一張數字卡 */
const CARD: NumberCardProps = {
  amount: { decimals: 0, value: 12000 },
  level: 'warning',
  name: '本月支出',
  note: '比上月多',
  on: { press: OPEN },
}

describe('NumberCard.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有動作的卡 → 名稱、數字與說明都畫出來，整張可以按，按了送出卡的事件', async () => {
    const wrapper = mount(NumberCard, { props: { card: CARD } })
    expect(wrapper.text()).toContain('本月支出')
    expect(wrapper.find('[data-ui="amount"]').exists()).toBe(true)
    expect(wrapper.find('[data-note] [data-ui="dot"]').exists()).toBe(true)
    await wrapper.get('[data-ui="card"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })

  it('沒有數字也沒有字 → 一槓；有問題 → 危急的顏色寫在下面', () => {
    const wrapper = mount(NumberCard, {
      props: { card: { name: '淨資產', problem: '2 筆 ZZZ 換不到 TWD' } },
    })
    expect(wrapper.text()).toContain('-')
    expect(wrapper.get('.text-critical').text()).toBe('2 筆 ZZZ 換不到 TWD')
  })

  it('有動作的卡 → 整張不能按，最下面的按鈕按了送出動作的事件', async () => {
    const take: AppEvent = { id: 'mine', type: 'fold' }
    const wrapper = mount(NumberCard, {
      props: { card: { ...CARD, act: { name: '採用', on: { press: take } } } },
    })
    expect(wrapper.get('[data-ui="card"]').element.tagName).toBe('DIV')
    await wrapper.get('[data-ui="button"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[take]])
  })

  it('放在資訊卡裡的 → 不包卡、不寫名稱，數字直接放在裡面', () => {
    const wrapper = mount(NumberCard, { props: { card: { ...CARD, inline: true } } })
    expect(wrapper.find('[data-ui="card"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('本月支出')
    expect(wrapper.attributes('data-inline')).toBe('')
  })
})
