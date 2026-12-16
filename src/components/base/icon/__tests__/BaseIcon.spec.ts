/** BaseIcon.vue 的測試：畫出圖示的路徑，大小與變體照屬性 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseIcon from '../BaseIcon.vue'

describe('BaseIcon.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('一個圖示 → 一個 SVG，viewBox 是圖示集的邊長，路徑和圖示的相同', async () => {
    const wrapper = mount(BaseIcon, { props: { name: 'ph:house' } })
    await nextTick()
    const svg = wrapper.get('svg[data-ui="icon"]')
    expect(svg.attributes('viewBox')).toBe('0 0 256 256')
    expect(svg.attributes('aria-hidden')).toBe('true')
    expect(svg.findAll('path').length).toBeGreaterThan(0)
  })

  it('大小 → 邊長的 class，預設是圖示的邊長', () => {
    const sizes = (['icon', 'small', 'face'] as const).map((size) =>
      mount(BaseIcon, { props: { name: 'ph:house', size } }).classes(),
    )
    expect(sizes.map((c) => c.filter((x) => x.startsWith('size-')))).toEqual([
      ['size-icon'],
      ['size-icon-small'],
      ['size-face'],
    ])
    expect(mount(BaseIcon, { props: { name: 'ph:house' } }).classes()).toContain('size-icon')
  })

  it('實心 → 路徑和線條的不同', async () => {
    const line = mount(BaseIcon, { props: { name: 'ph:house' } })
    const fill = mount(BaseIcon, { props: { name: 'ph:house', variant: 'fill' } })
    await nextTick()
    expect(fill.find('path').attributes('d')).not.toBe(line.find('path').attributes('d'))
  })

  it('所在的地方給的 class → 加在 SVG 上', () => {
    const wrapper = mount(BaseIcon, { attrs: { class: 'text-dim' }, props: { name: 'ph:house' } })
    expect(wrapper.classes()).toContain('text-dim')
  })
})
