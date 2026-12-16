/** StepRow.vue 的測試：減與加各送出自己的事件，沒有事件的不送 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import StepRow from '../StepRow.vue'

describe('StepRow.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按了減與加 → 有事件的送出它的事件，沒有事件的不送', async () => {
    const wrapper = mount(StepRow, {
      props: {
        step: {
          less: { disabled: true, name: '少一個' },
          more: {
            name: '多一個',
            on: { press: { type: 'cycle', value: 'FREQ=DAILY;INTERVAL=2' } },
          },
          value: '每天',
        },
      },
    })
    expect(wrapper.text()).toBe('每天')
    const [less, more] = wrapper.findAll('[data-ui="button"]')
    await less?.trigger('click')
    await more?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'cycle', value: 'FREQ=DAILY;INTERVAL=2' }]])
  })
})
