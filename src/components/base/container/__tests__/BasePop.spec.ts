/** BasePop.vue 的測試：手機上由下面升起、後面暗幕，桌機上對著錨點、幕透明，視窗在螢幕下面置中；點幕或按完成發出事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { h } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BasePop from '../BasePop.vue'

describe('BasePop.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('手機 → 撐滿那一塊，暗幕淡入，那一塊升上來、上面兩角圓，名稱與完成在上面一列', () => {
    const wrapper = mount(BasePop, {
      props: { name: '選擇帳戶' },
      slots: { default: () => h('p', '內容') },
    })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['fixed', 'inset-0', 'grid']))
    expect(wrapper.get('[data-scrim]').classes()).toEqual(
      expect.arrayContaining(['bg-scrim', 'animate-fade-in']),
    )
    const sheet = wrapper.get('[data-sheet]')
    expect([
      sheet.element.tagName,
      sheet.attributes('open'),
      sheet.attributes('aria-label'),
    ]).toEqual(['DIALOG', '', '選擇帳戶'])
    expect(sheet.classes()).toEqual(
      expect.arrayContaining(['relative', 'animate-rise-in', 'rounded-t-panel', 'pt-item']),
    )
    expect(sheet.get('header h2').text()).toBe('選擇帳戶')
    expect(sheet.get('header [data-done]').attributes('aria-label')).toBe('完成')
    expect(sheet.get('[data-body]').text()).toBe('內容')
  })

  it('沒有名稱與完成那一列 → 只有內容，上緣一段的內距', () => {
    const sheet = mount(BasePop, { props: { bare: true } }).get('[data-sheet]')
    expect(sheet.find('header').exists()).toBe(false)
    expect(sheet.classes()).toEqual(
      expect.arrayContaining(['pt-panel', 'grid-rows-[minmax(0,1fr)]']),
    )
  })

  it('桌機 → 幕透明，那一塊對著錨點的左緣、四角圓、淡入，和右緣對齊的對著錨點的右緣', () => {
    const wrapper = mount(BasePop, { props: { anchor: '--pop-1', desk: true, name: '分類' } })
    expect(wrapper.attributes('data-desk')).toBe('')
    expect(wrapper.get('[data-scrim]').classes()).toContain('bg-transparent')
    const sheet = wrapper.get('[data-sheet]')
    expect(sheet.attributes('style')).toContain('--anchor: --pop-1')
    expect(sheet.classes()).toEqual(
      expect.arrayContaining([
        'fixed',
        'top-[anchor(bottom)]',
        'left-[anchor(left)]',
        'rounded-panel',
        'animate-fade-in',
      ]),
    )
    const end = mount(BasePop, { props: { desk: true, end: true } }).get('[data-sheet]')
    expect(end.classes()).toEqual(expect.arrayContaining(['left-auto', 'right-[anchor(right)]']))
  })

  it('桌機的視窗 → 不對著錨點，在螢幕下面置中、九顆按鈕寬', () => {
    const sheet = mount(BasePop, { props: { desk: true, dock: true, name: '數字鍵盤' } }).get(
      '[data-sheet]',
    )
    expect(sheet.classes()).toEqual(
      expect.arrayContaining(['mx-auto', 'w-[calc(var(--spacing-control)*9)]']),
    )
    expect(sheet.classes()).not.toContain('top-[anchor(bottom)]')
  })

  it('點幕、按完成 → 各發出一次 dismiss', async () => {
    const wrapper = mount(BasePop, { props: { name: '選擇帳戶' } })
    await wrapper.get('[data-scrim]').trigger('click')
    await wrapper.get('[data-done]').trigger('click')
    expect(wrapper.emitted('dismiss')).toHaveLength(2)
  })
})
