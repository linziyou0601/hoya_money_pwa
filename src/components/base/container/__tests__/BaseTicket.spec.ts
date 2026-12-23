/** BaseTicket.vue 的測試：由上到下是上聯、內容與下聯，內容與下聯的最上面各一條虛線的撕線 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseTicket from '../BaseTicket.vue'

describe('BaseTicket.vue', () => {
  it('放了每一聯 → 由上到下是上聯、內容與下聯，內容與下聯的最上面是撕線', () => {
    const wrapper = mount(BaseTicket, {
      slots: { default: () => '內容', foot: () => '下聯', head: () => '上聯' },
    })
    expect(wrapper.attributes('data-ui')).toBe('ticket')
    expect(
      [...wrapper.element.children].map((x) => [
        x.textContent,
        x.classList.contains('before:border-dashed'),
      ]),
    ).toEqual([
      ['上聯', false],
      ['內容', true],
      ['下聯', true],
    ])
  })
})
