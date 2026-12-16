/** SectionFigure.vue 的測試：裡面的每一段照段的畫法畫在一張卡裡、不能操作，每一個記號在圖上標出那一塊與編號的徽章，亮起的那一個換樣子，滑過時發出它的鍵；百科每一頁的記號都找得到它對著的那一塊 */

import { mount } from '@vue/test-utils'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import type { HandbookEvent } from '@/types/app'
import type { PageView } from '@/types/page'
import type { FigureSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { handbookBook } from '@/utils/pages/handbook'

import SectionFigure from '../SectionFigure.vue'

/** 一張插圖：一句說明、一列打開挑選的列與它們的記號 */
const SECTION: FigureSection = {
  body: [
    { key: 'say', text: '借阿明 5,000', ui: 'say' },
    {
      key: 'card',
      rows: [
        {
          key: 'tags',
          name: '標籤',
          on: { press: { type: 'open', what: 'tags' } },
          ui: 'press',
          value: '報帳',
        },
      ],
      ui: 'card',
    },
  ],
  hue: 'sky',
  key: 'figure',
  marks: [
    { key: 'say', text: '一句說明' },
    { key: 'tags', text: '標籤' },
  ],
  ui: 'figure',
}

/**
 * 百科由第一頁翻到最後一頁的每一張插圖。
 * @returns 每一張插圖與它在哪一頁
 */
function everyFigure(): Array<[string, FigureSection]> {
  const env = widgetEnv()
  const out: Array<[string, FigureSection]> = []
  for (let page: PageView | undefined = handbookBook(env, ''); page;) {
    const figure = page.body.find((x) => x.ui === 'figure')
    if (figure?.ui === 'figure') out.push([`${page.name} ${page.book?.at}`, figure])
    const next: HandbookEvent | undefined = page.book?.next?.on.press
    page = next ? handbookBook(env, next.topic, next.page) : undefined
  }
  return out
}

describe('SectionFigure.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
    // 量大小的觀察者一開始觀察就通知，下一個畫面立刻跑
    vi.stubGlobal('ResizeObserver', function (callback: () => void) {
      return { disconnect: () => {}, observe: () => callback() }
    })
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
      run()
      return 0
    })
  })

  // 全部的測試之後還原量大小與下一個畫面
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('畫出來 → 插圖不能操作、不讀出來，裡面的每一段直排、外面沒有卡，每一個記號一個色系的徽章寫編號', async () => {
    const wrapper = mount(SectionFigure, { props: { section: SECTION } })
    await nextTick()
    const stage = wrapper.get('[inert]')
    const marks = wrapper.findAll('[data-mark]')
    expect([
      wrapper.element.tagName,
      wrapper.attributes('data-key'),
      stage.attributes('aria-hidden'),
      stage.find('[data-key="say"]').text(),
      stage.find(':scope > [data-ui="card"]').exists(),
      stage.find('[data-ui="settings"] [data-key="tags"]').exists(),
      marks.map((x) => [
        x.attributes('aria-hidden'),
        x.attributes('data-hue'),
        x.get('[data-ui="badge"]').attributes('data-hue'),
        x.get('[data-ui="badge"]').text(),
      ]),
      wrapper.find('figcaption').exists(),
    ]).toEqual([
      'FIGURE',
      'figure',
      'true',
      '借阿明 5,000',
      false,
      true,
      [
        ['true', 'sky', 'sky', '1'],
        ['true', 'sky', 'sky', '2'],
      ],
      false,
    ])
  })

  it('走到第 2 步 → 畫到第 2 個記號，之前的淡掉；第 1 步 → 只有第 1 個；滑過淡掉的 → 亮回來、變亮', async () => {
    const section = {
      ...SECTION,
      marks: [...(SECTION.marks ?? []), { key: 'card', text: '一張卡' }],
    }
    const wrapper = mount(SectionFigure, { props: { section, step: 2 } })
    await nextTick()
    const looks = (): Array<[string, string | undefined, string | undefined]> =>
      wrapper
        .findAll('[data-mark]')
        .map((x) => [x.text(), x.attributes('data-past'), x.attributes('data-lit')])
    const two = looks()
    await wrapper.setProps({ lit: 'say' })
    const lit = looks()
    await wrapper.setProps({ lit: undefined, step: 1 })
    expect([two, lit, looks()]).toEqual([
      [
        ['1', '', undefined],
        ['2', undefined, undefined],
      ],
      [
        ['1', undefined, ''],
        ['2', undefined, undefined],
      ],
      [['1', undefined, undefined]],
    ])
  })

  it('有給最高的高 → 照手機上的寬排好，整張縮到放得進那個高，框是縮放之後的大小', async () => {
    const wrapper = mount(SectionFigure, { props: { fit: 200, section: SECTION } })
    await nextTick()
    Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: 560 })
    Object.defineProperty(wrapper.get('[inert]').element, 'offsetHeight', {
      configurable: true,
      value: 400,
    })
    await wrapper.setProps({ step: 1 })
    await nextTick()
    const stage = wrapper.get('[inert]').element
    const frame = stage.parentElement
    expect([
      stage instanceof HTMLElement && [
        stage.style.getPropertyValue('--stage-w'),
        stage.style.transform,
      ],
      frame instanceof HTMLElement && [
        frame.style.getPropertyValue('--frame-w'),
        frame.style.getPropertyValue('--frame-h'),
      ],
    ]).toEqual([
      ['360', 'scale(0.5)'],
      ['180', '200'],
    ])
  })

  it('要縮得太小、又有記號以外的段 → 只畫放不下時只畫的那幾段', async () => {
    const wrapper = mount(SectionFigure, {
      props: { fit: 200, section: { ...SECTION, focus: ['card'] } },
    })
    await nextTick()
    const full = wrapper.find('[inert] [data-key="say"]').exists()
    Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: 360 })
    Object.defineProperty(wrapper.get('[inert]').element, 'offsetHeight', {
      configurable: true,
      value: 400,
    })
    await wrapper.setProps({ step: 1 })
    await nextTick()
    expect([
      full,
      wrapper.find('[inert] [data-key="say"]').exists(),
      wrapper.find('[inert] [data-key="tags"]').exists(),
    ]).toEqual([true, false, true])
  })

  it('滑過與離開記號 → 發出它的鍵與沒有', async () => {
    const wrapper = mount(SectionFigure, { props: { section: SECTION } })
    await nextTick()
    const marks = wrapper.findAll('[data-mark]')
    await marks[0]?.trigger('pointerenter')
    await marks[0]?.trigger('pointerleave')
    expect([marks.length, wrapper.emitted('lit')]).toEqual([2, [['say'], [undefined]]])
  })

  it('按裡面的列 → 插圖不送出事件', async () => {
    const wrapper = mount(SectionFigure, { props: { section: SECTION } })
    await wrapper.get('[data-key="tags"]').trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('百科的每一頁 → 每一個記號都找得到它對著的 data-key', () => {
    const figures = everyFigure()
    const missing = figures.flatMap(([where, figure]) => {
      const wrapper = mount(SectionFigure, { props: { section: figure } })
      const lost = (figure.marks ?? [])
        .filter((m) => !wrapper.find(`[inert] [data-key="${m.key}"]`).exists())
        .map((m) => `${where} ${m.key}`)
      wrapper.unmount()
      return lost
    })
    expect([missing, figures.length > 0]).toEqual([[], true])
  })
})
