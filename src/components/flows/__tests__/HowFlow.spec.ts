/** HowFlow.vue 的測試：按了可以按的節點送出它的事件，有圖示的節點的圓點裡畫圖示 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { FlowProps } from '@/types/parts'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import HowFlow from '../HowFlow.vue'

/** 按了收入送出的事件 */
const SALARY: AppEvent = { id: 'salary', type: 'node' }

/** 收入可以按、有圖示，淨資產由收入算出 */
const FLOW: FlowProps = {
  links: [{ from: 'salary', to: 'net' }],
  name: '淨資產怎麼算',
  nodes: [
    {
      column: 0,
      icon: 'ph:coins',
      key: 'salary',
      lit: true,
      name: '收入',
      on: { press: SALARY },
      row: 0,
    },
    { column: 1, key: 'net', lit: true, name: '淨資產', row: 0 },
  ],
}

describe('HowFlow.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按了可以按的節點 → 送出它的事件', async () => {
    const wrapper = mount(HowFlow, { props: { flow: FLOW } })
    await wrapper.get('[data-key="salary"] [data-hit]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[SALARY]])
  })

  it('有圖示的節點 → 圓點裡畫圖示；沒有的 → 只有圓點', () => {
    const wrapper = mount(HowFlow, { props: { flow: FLOW } })
    expect(wrapper.find('[data-key="salary"] [data-hit] > i svg').exists()).toBe(true)
    expect(wrapper.find('[data-key="net"] > i').exists()).toBe(true)
    expect(wrapper.find('[data-key="net"] > i svg').exists()).toBe(false)
  })
})
