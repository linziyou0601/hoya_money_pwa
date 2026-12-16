/** SpanPicker.vue 的測試：一排預設的期間與自訂；自訂時多一排起訖兩顆按鈕；最下面寫出起訖；按了送出那一個的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { TODAY } from '@/__fixtures__/smallLedger'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { spanPicker } from '@/utils/widgets/picks'

import SpanPicker from '../SpanPicker.vue'

/** 虛構的帳本的環境 */
const ENV = widgetEnv()

describe('SpanPicker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('預設的期間 → 一排建議的籤，選了的按下，沒有起訖的按鈕', () => {
    const picker = spanPicker(ENV, null, { today: TODAY })
    const wrapper = mount(SpanPicker, { props: { picker } })
    const chips = wrapper.findAll('[data-ui="chip"]')
    expect(chips).toHaveLength(picker.options.length)
    expect(
      chips.filter((c) => c.attributes('aria-pressed') === 'true').map((c) => c.text()),
    ).toEqual(['全部'])
    expect(wrapper.find('[data-ui="switches"]').exists()).toBe(false)
    expect(wrapper.get('p').text()).toBe('全部')
  })

  it('自訂 → 多一排起訖兩顆按鈕，按了送出開月曆', async () => {
    const picker = spanPicker(ENV, { since: '2026-11-25', until: '2027-01-24' }, { today: TODAY })
    const wrapper = mount(SpanPicker, { props: { picker } })
    const ends = wrapper.findAll('[data-ui="switches"] > [data-ui="button"]')
    expect(ends.map((b) => b.text())).toEqual(['由 2026/11/25', '到 2027/01/24'])
    await ends[1]?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'open', what: 'until' }]])
  })
})
