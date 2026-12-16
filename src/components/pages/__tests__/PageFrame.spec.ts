/** PageFrame.vue 的測試：沒有開頭的是面板，往下一層的頁面在平板與桌機上是視窗、在手機上是整頁；動作照框分到標題列與最下面一排；可以關閉的面板多一顆關閉；彈出的一層放在框的最後，點幕發出它的事件，錨點的名字只留在正在對著的那一段 */

import { flushPromises, mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { ActionProps, PageView } from '@/types/page'

import { stubIconFetch } from '@/__fixtures__/icons'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { handbookBook } from '@/utils/pages/handbook'

import PageFrame from '../PageFrame.vue'

/** 一頁：一段空的狀態，主要的與其餘的動作 */
const PAGE: PageView = {
  actions: [act('save', 'primary'), act('copy')],
  body: [{ key: 'empty', name: '還沒有東西', ui: 'empty' }],
  icon: 'ph:coins',
  key: 'units',
  name: '單位',
}

/**
 * 一個動作。
 * @param key 鍵
 * @param kind 種類
 * @returns 動作
 */
function act(key: string, kind?: 'primary'): ActionProps {
  return { key, name: key, on: { press: { id: key, type: 'pick' } }, ...(kind ? { kind } : {}) }
}

describe('PageFrame.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有開頭 → 面板，動作在標題列；可以關閉時最右邊多一顆關閉，按了送出 close', async () => {
    const wrapper = mount(PageFrame, {
      attachTo: document.body,
      props: { close: true, page: PAGE },
    })
    const panel = wrapper.get('[data-ui="panel"]')
    expect(panel.attributes('data-page')).toBe('units')
    expect(
      panel
        .get('header')
        .findAll('[data-key]')
        .map((b) => b.attributes('data-key')),
    ).toEqual(['save', 'copy', 'close'])
    await panel.get('[data-key="close"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'close' }]])
    wrapper.unmount()
  })

  it('往下一層的頁面在平板與桌機 → 視窗，動作都在標題列；按了關閉送出 back', async () => {
    const page: PageView = { ...PAGE, lead: 'back' }
    const wrapper = mount(PageFrame, { attachTo: document.body, props: { desk: true, page } })
    const dialog = wrapper.get('[data-ui="dialog"]')
    expect(dialog.get('header').findAll('[data-key]').length).toBe(2)
    await dialog.get('header [data-ui="button"]:last-child').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'back' }]])
    wrapper.unmount()
  })

  it('表單在手機 → 整頁，標題列只放主要的那一顆，其餘寫名稱排在最下面', () => {
    const page: PageView = { ...PAGE, lead: 'close' }
    const wrapper = mount(PageFrame, { attachTo: document.body, props: { page } })
    const sheet = wrapper.get('[data-ui="page"]')
    expect([
      sheet
        .get('[data-ui="titlebar"]')
        .findAll('[data-key]')
        .map((b) => b.attributes('data-key')),
      sheet.find('[data-key="copy"]').text(),
    ]).toEqual([['save'], 'copy'])
    wrapper.unmount()
  })

  it('彈出的一層 → 放在框的最後；點幕送出它的事件', async () => {
    const page: PageView = {
      ...PAGE,
      pop: {
        body: [{ key: 'none', name: '沒有選項', ui: 'empty' }],
        dismiss: { type: 'back' },
        key: 'pick',
        name: '選一個',
      },
    }
    const wrapper = mount(PageFrame, { attachTo: document.body, props: { page } })
    await flushPromises()
    const panel = document.querySelector('[data-ui="panel"]')
    const pop = panel?.lastElementChild
    expect(pop?.getAttribute('data-ui')).toBe('pop')
    pop?.querySelector<HTMLElement>('[data-scrim]')?.click()
    expect(wrapper.emitted('send')).toEqual([[{ type: 'back' }]])
    wrapper.unmount()
  })

  it('彈出的一層換了對著的那一段、收起 → 錨點的名字只留在正在對著的那一段', async () => {
    const page = (anchor?: string): PageView => ({
      ...PAGE,
      body: ['since', 'newVar'].map((key) => ({ key, name: key, ui: 'empty' as const })),
      ...(anchor
        ? { pop: { anchor, body: [], dismiss: { type: 'back' }, key: anchor, name: anchor } }
        : {}),
    })
    const named = (): string[] =>
      [...document.querySelectorAll<HTMLElement>('[data-ui="panel"] [data-key]')]
        .filter((el) => el.style.getPropertyValue('anchor-name'))
        .map((el) => el.dataset.key ?? '')
    const wrapper = mount(PageFrame, { attachTo: document.body, props: { page: page('newVar') } })
    await flushPromises()
    const seen = [named()]
    await wrapper.setProps({ page: page('since') })
    seen.push(named())
    await wrapper.setProps({ page: page() })
    seen.push(named())
    expect(seen).toEqual([['newVar'], ['since'], []])
    wrapper.unmount()
  })

  it('帶著書 → 畫成撐滿的書，平板與桌機上目錄與這一頁在同一塊面板裡，沒有視窗，最外面標上這一頁的鍵；按關閉送出 close', async () => {
    const page = handbookBook(widgetEnv(), 'recordCases.lend')
    const wrapper = mount(PageFrame, { attachTo: document.body, props: { desk: true, page } })
    await wrapper.get('[data-ui="book"] [aria-label="關閉"]').trigger('click')
    expect([
      wrapper.find('[data-ui="book"][data-page="handbook"]').exists(),
      wrapper.find('[data-ui="book"] [data-toc]').exists(),
      wrapper.get('[data-ui="book"]').classes().includes('panel-material'),
      wrapper.find('[data-ui="dialog"]').exists(),
      wrapper.emitted('send'),
    ]).toEqual([true, true, true, false, [[{ type: 'close' }]]])
    wrapper.unmount()
  })
})
