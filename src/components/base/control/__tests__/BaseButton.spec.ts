/** BaseButton.vue 的測試：底與字照種類、選取與停用，大小與形狀每一個屬性一個 class，只有圖示時寫提示，按了發出事件；有連到的地方時是連結，站內的由路由換頁 */

import { flushPromises, mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { testRouter } from '@/__fixtures__/router'
import { loadIcons } from '@/composables/useIcons'

import BaseButton from '../BaseButton.vue'

describe('BaseButton.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('一般的按鈕 → 按鈕的底，滑過與按下換底，名稱在 span 裡', () => {
    const wrapper = mount(BaseButton, { props: { name: '儲存' } })
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'bg-fill',
        'hover:bg-fill-hover',
        'active:bg-fill-press',
        'text-text',
      ]),
    )
    expect(wrapper.get('span').text()).toBe('儲存')
  })

  it('主要的與選取的 → 強調色的底，滑過不換底', () => {
    for (const props of [{ kind: 'primary' as const }, { pressed: true }]) {
      const classes = mount(BaseButton, { props: { name: '儲存', ...props } }).classes()
      expect(classes).toEqual(expect.arrayContaining(['bg-accent', 'text-accent-ink']))
      expect(classes).not.toContain('hover:bg-fill-hover')
    }
  })

  it('選取的透明按鈕 → 沒有底，字是強調色；照等級上色 → 等級的顏色', () => {
    const ghost = mount(BaseButton, { props: { kind: 'ghost', name: 'x', pressed: true } })
    const level = mount(BaseButton, { props: { kind: 'ghost', level: 'critical', name: 'x' } })
    expect(ghost.classes()).toEqual(expect.arrayContaining(['ghost-fill', 'text-accent']))
    expect(level.classes()).toContain('text-serious')
  })

  it('停用 → 一般的淡掉；主要的與危險的換成按鈕的底與最淡的字', () => {
    const plain = mount(BaseButton, { props: { disabled: true, name: 'x' } })
    const primary = mount(BaseButton, { props: { disabled: true, kind: 'primary', name: 'x' } })
    expect(plain.classes()).toContain('opacity-(--opacity-away)')
    expect(primary.classes()).toEqual(expect.arrayContaining(['bg-fill', 'text-faint']))
    expect(primary.classes()).not.toContain('opacity-(--opacity-away)')
    expect(plain.attributes('disabled')).toBeDefined()
  })

  it('每一個屬性只有一個 class → 只有圖示沒有左右的內距，外框是小按鈕的高與膠囊的圓角', () => {
    const iconOnly = mount(BaseButton, { props: { icon: 'ph:gear', iconOnly: true, name: '設定' } })
    const outline = mount(BaseButton, { props: { kind: 'outline', name: '2026/12/07' } })
    const padding = (c: string[]) => c.filter((x) => /^p[xy]?-/.test(x))
    expect(padding(iconOnly.classes())).toEqual(['p-0'])
    expect(outline.classes().filter((x) => x.startsWith('rounded-'))).toEqual(['rounded-pill'])
    expect(outline.attributes('data-inner')).toBe('')
  })

  it('只有圖示 → 沒有名稱的字，aria-label 與提示是名稱與快捷鍵', () => {
    const wrapper = mount(BaseButton, {
      props: { icon: 'ph:gear', iconOnly: true, name: '設定', shortcut: ',' },
    })
    expect(wrapper.find('span').exists()).toBe(false)
    expect(wrapper.attributes('aria-label')).toBe('設定')
    expect(wrapper.attributes('data-tip')).toBe('[["設定",","]]')
  })

  it('選取或實心 → 圖示是實心；按了 → 發出 press', async () => {
    const wrapper = mount(BaseButton, { props: { icon: 'ph:plus', name: '記一筆', pressed: true } })
    expect(wrapper.findComponent({ name: 'BaseIcon' }).props('variant')).toBe('fill')
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  it('連到站內的路徑 → 路由的連結，沒有 type 與 aria-pressed，按了換頁；連到站外 → 一般的連結', async () => {
    const router = testRouter()
    await router.push('/')
    const inside = mount(BaseButton, {
      global: { plugins: [router] },
      props: { href: '/terms', kind: 'ghost', name: '服務條款', pressed: true },
    })
    const outside = mount(BaseButton, { props: { href: 'mailto:a@b.co', name: '寫信' } })
    expect([
      inside.element.tagName,
      inside.attributes('href'),
      inside.attributes('type'),
      inside.attributes('aria-pressed'),
      inside.classes(),
    ]).toEqual([
      'A',
      '/terms',
      undefined,
      undefined,
      expect.arrayContaining(['no-underline', 'text-accent']),
    ])
    expect([outside.element.tagName, outside.attributes('href')]).toEqual(['A', 'mailto:a@b.co'])
    await inside.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/terms')
  })
})
