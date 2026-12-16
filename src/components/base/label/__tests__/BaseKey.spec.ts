/** BaseKey.vue 的測試：鍵的名稱與鍵帽的樣子，修飾鍵照裝置寫，所在的地方給的樣子 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseKey from '../BaseKey.vue'

describe('BaseKey.vue', () => {
  it('鍵的名稱 → kbd，細框、按鈕的底、弱化的最小的字', () => {
    const wrapper = mount(BaseKey, { slots: { default: () => 'Enter' } })
    expect([wrapper.element.tagName, wrapper.attributes('data-ui')]).toEqual(['KBD', 'key'])
    expect(wrapper.text()).toBe('Enter')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['border', 'border-line', 'bg-fill', 'font-sans', 'text-micro']),
    )
  })

  it('Mod 與 Alt 在 Windows 與 Linux 上 → Ctrl+ 與 Alt+', () => {
    expect(mount(BaseKey, { slots: { default: () => 'Mod+K' } }).text()).toBe('Ctrl+K')
    expect(mount(BaseKey, { slots: { default: () => 'AltN' } }).text()).toBe('Alt+N')
  })

  it('觸控的裝置、手機的畫面與主要的按鈕裡 → 各自的 class', () => {
    const classes = mount(BaseKey, { slots: { default: () => 'N' } }).classes()
    expect(classes).toEqual(
      expect.arrayContaining([
        '[@media(hover:none)_and_(pointer:coarse)]:hidden',
        'in-[[data-ui=screen][data-size=phone]]:hidden',
        '[[data-ui=button]:is([data-kind=primary],[aria-pressed=true])>&]:bg-accent-key',
      ]),
    )
  })
})
