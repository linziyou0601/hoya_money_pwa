/** InfoCard.vue 的測試：標題列的名稱與怎麼算各送出自己的事件，視角的幾段畫在 slot；編輯中多一顆移除，怎麼算換成樣子的下拉，選了一項送出那一項的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { CardEdit, InfoCardProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import InfoCard from '../InfoCard.vue'

/** 按了名稱送出的事件 */
const OPEN: AppEvent = { id: 'out_month', type: 'lens' }

/** 按了怎麼算送出的事件 */
const HOW: AppEvent = { topic: 'out_month', type: 'how' }

/** 一張資訊卡 */
const CARD: InfoCardProps = {
  badge: { hue: 'orange', main: 'ph:fork-knife' },
  body: [],
  key: 'c1',
  name: '每個月的支出',
  on: { how: { topic: 'out_month', type: 'how' }, press: { id: 'out_month', type: 'lens' } },
  size: 'm',
}

/** 編輯中：長條圖與表的視角、中與大的大小與移除 */
const EDIT: CardEdit = {
  remove: {
    icon: 'ph:minus',
    key: 'remove',
    kind: 'danger',
    name: '移除',
    on: { press: { id: 'c1', remove: true, type: 'card' } },
  },
  sizes: [
    { key: 'm', name: '中', on: { press: { id: 'c1', size: 'm', type: 'card' } }, selected: true },
    { key: 'l', name: '大', on: { press: { id: 'c1', size: 'l', type: 'card' } } },
  ],
  views: [
    {
      icon: 'ph:chart-bar',
      key: 'bars',
      name: '長條圖',
      on: { press: { id: 'c1', type: 'card', view: 'bars' } },
      selected: true,
    },
    { key: 'table', name: '表', on: { press: { id: 'c1', type: 'card', view: 'table' } } },
  ],
}

describe('InfoCard.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('名稱與怎麼算 → 各送出自己的事件；視角的幾段畫在 slot', async () => {
    const wrapper = mount(InfoCard, {
      props: { card: CARD },
      slots: { default: '<p data-test>內容</p>' },
    })
    expect(wrapper.get('[data-view] [data-test]').text()).toBe('內容')
    const [name, how] = wrapper.findAll('header [data-ui="button"]')
    await name?.trigger('click')
    await how?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN], [HOW]])
  })

  it('編輯中 → 左上角一顆移除，沒有怎麼算，按了移除送出移除的事件', async () => {
    const wrapper = mount(InfoCard, { props: { card: { ...CARD, edit: EDIT } } })
    expect(wrapper.find('[aria-label="怎麼算"]').exists()).toBe(false)
    await wrapper.get('[data-remove]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[EDIT.remove.on.press]])
  })

  it('樣子的下拉選了分隔線後面的一項 → 送出那一種大小的事件', () => {
    const wrapper = mount(InfoCard, { props: { card: { ...CARD, edit: EDIT } } })
    wrapper.findComponent({ name: 'BaseSelect' }).vm.$emit('pick', 4)
    expect(wrapper.emitted('send')).toEqual([[EDIT.sizes[1]?.on.press]])
  })
})
