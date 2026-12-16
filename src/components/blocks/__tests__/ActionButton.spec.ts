/** ActionButton.vue 的測試：按了送出動作的事件，只有圖示的動作照選項寫名稱或畫成透明的 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ActionProps } from '@/types/page'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import ActionButton from '../ActionButton.vue'

/** 按了送出的事件 */
const HOW: AppEvent = { topic: 'net', type: 'how' }

/** 只有圖示的動作 */
const ICON_ONLY: ActionProps = {
  icon: 'ph:function',
  iconOnly: true,
  key: 'how',
  name: '怎麼算',
  on: { press: HOW },
}

describe('ActionButton.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按了 → 送出動作的事件，鍵寫在 data-key', async () => {
    const wrapper = mount(ActionButton, { props: { action: ICON_ONLY } })
    expect(wrapper.attributes('data-key')).toBe('how')
    await wrapper.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[HOW]])
  })

  it('只有圖示的動作 → 名稱寫在 aria-label；一律寫名稱 → 名稱畫出來', () => {
    expect(mount(ActionButton, { props: { action: ICON_ONLY } }).attributes('aria-label')).toBe(
      '怎麼算',
    )
    expect(mount(ActionButton, { props: { action: ICON_ONLY, named: true } }).text()).toContain(
      '怎麼算',
    )
  })

  it('只有圖示、沒有種類、畫成透明的 → 透明的按鈕', () => {
    const wrapper = mount(ActionButton, { props: { action: ICON_ONLY, ghost: true } })
    expect(wrapper.attributes('data-kind')).toBe('ghost')
  })
})
