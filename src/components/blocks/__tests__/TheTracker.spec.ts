/** TheTracker.vue 的測試：一塊捲動的面板，標題是圖示與名稱，每一段照一頁的內容畫，按了收合列送出收合的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { TrackerProps } from '@/types/page'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import TheTracker from '../TheTracker.vue'

/** 任務追蹤：到期的一段，一列 */
const TRACKER: TrackerProps = {
  body: [
    {
      count: 1,
      key: 'due',
      name: '到期的',
      on: { press: { id: 'due', type: 'fold' } },
      open: true,
      rows: [{ key: 'rent', name: '房租', note: '12/05 那一期' }],
      ui: 'group',
    },
  ],
  icon: 'ph:list-checks',
  key: 'tracker',
  name: '任務追蹤',
}

describe('TheTracker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('畫出來 → 捲動的面板，標題是名稱，鍵寫在 data-key，每一段在內容裡', () => {
    const wrapper = mount(TheTracker, { props: { tracker: TRACKER } })
    expect(wrapper.attributes('data-ui')).toBe('panel')
    expect(wrapper.attributes('data-scroll')).toBe('')
    expect(wrapper.attributes('data-key')).toBe('tracker')
    expect(wrapper.get('header').text()).toContain('任務追蹤')
    expect(wrapper.find('[data-body] [data-key="due"]').exists()).toBe(true)
  })

  it('按了收合列 → 送出收合的事件', async () => {
    const wrapper = mount(TheTracker, { props: { tracker: TRACKER } })
    await wrapper.get('[data-ui="fold"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ id: 'due', type: 'fold' }]])
  })
})
