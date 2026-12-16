/** KeeperPortrait.vue 的測試：一張可以按的卡，名稱是島主的名稱，提示寫在 data-tip，按了送出它的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { KeeperProps } from '@/types/widgets'

import KeeperPortrait from '../KeeperPortrait.vue'

/** 島主 */
const KEEPER: KeeperProps = {
  expression: 'smile',
  key: 'keeper',
  name: '島主',
  look: { headwear: 'none', keeper: 'otter', outfit: 'daily', prop: 'none' },
  on: { press: { to: 'progress', type: 'go' } },
  tip: ['微笑：燈號都沒有問題'],
}

describe('KeeperPortrait.vue', () => {
  it('島主 → 可以按的卡寫島主的名稱，提示寫在 data-tip，按了送出它的事件', async () => {
    const wrapper = mount(KeeperPortrait, {
      global: { stubs: { SceneThumb: true } },
      props: { keeper: KEEPER },
    })
    const card = wrapper.get('[data-ui="card"]')
    expect(card.attributes('aria-label')).toBe('島主')
    expect(wrapper.attributes('data-tip')).toContain('燈號都沒有問題')
    await card.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[KEEPER.on.press]])
  })
})
