/** BaseBadge.vue 的測試：底形、主體、裝飾、輔色、遮罩與大小 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseBadge from '../BaseBadge.vue'

describe('BaseBadge.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有填寫底形與主色 → 圓的底形、ink 的主色、按鈕的高', () => {
    const svg = mount(BaseBadge, { props: { main: 'ph:bank' } }).get('svg[data-ui="badge"]')
    expect([svg.attributes('data-base'), svg.attributes('data-hue')]).toEqual(['circle', 'ink'])
    expect(svg.classes()).toContain('size-control')
    expect(svg.find('circle[data-role="base"]').exists()).toBe(true)
  })

  it('有主體的圖示 → 畫成實心的圖示；沒有時 → 名稱的第一個字', async () => {
    const icon = mount(BaseBadge, { props: { main: 'ph:bank' } })
    const text = mount(BaseBadge, { props: { name: '稅與手續費' } })
    await nextTick()
    expect(icon.find('svg[data-role="main"] path').exists()).toBe(true)
    expect(text.get('text[data-role="main"]').text()).toBe('稅')
  })

  it('底形是無 → 沒有底形，主體是主色', () => {
    const wrapper = mount(BaseBadge, { props: { base: 'none', main: 'ph:bank' } })
    expect(wrapper.find('[data-role="base"]').exists()).toBe(false)
    expect(wrapper.get('[data-role="main"]').classes()).toContain('fill-(--color-hue)')
  })

  it('角落的記號 → 底形與主體由遮罩挖出一道縫', () => {
    const wrapper = mount(BaseBadge, { props: { main: 'ph:bank', trim: 'star' } })
    const mask = wrapper.get('mask')
    expect(wrapper.get('g[mask]').attributes('mask')).toBe(`url(#${mask.attributes('id')})`)
  })

  it('小的徽章 → 沒有裝飾', () => {
    const wrapper = mount(BaseBadge, { props: { main: 'ph:bank', size: 'small', trim: 'ring' } })
    expect(wrapper.find('[data-role="ring"]').exists()).toBe(false)
    expect(wrapper.classes()).toContain('size-icon')
  })

  it('輔色 → 裝飾帶著輔色的色系，none 是沒有輔色', () => {
    const yellow = mount(BaseBadge, {
      props: { main: 'ph:bank', secondary: 'yellow', trim: 'ring' },
    })
    const none = mount(BaseBadge, { props: { main: 'ph:bank', secondary: 'none', trim: 'ring' } })
    expect(yellow.get('[data-role="ring"]').attributes('data-hue')).toBe('yellow')
    expect(none.get('[data-role="ring"]').attributes('data-hue')).toBeUndefined()
  })

  it('月桂 → 底形照最外緣縮小', () => {
    const wrapper = mount(BaseBadge, { props: { main: 'ph:bank', trim: 'laurel' } })
    expect(wrapper.get('g[transform]').attributes('transform')).toBe(
      'translate(50 50) scale(0.7604) translate(-50 -50)',
    )
  })
})
