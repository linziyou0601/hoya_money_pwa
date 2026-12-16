/** TheBook.vue 的測試：平板與桌機上是一塊面板，左邊是目錄、右邊是這一頁，最上面是章名與主題、小標與說明，下面兩欄是說明的列與插圖，翻頁的一排左右對稱；編號一步一步出現，走完再往下翻頁，第一步再往回翻回上一頁的最後一步；說明的列與圖上的記號滑過時一起亮起；手機上一次一頁，最下面固定正在走的那一步的說明、走完時加上提示，滑動或點兩邊走一步，目錄由按鈕叫出來；鍵盤的左右鍵走一步 */

import { mount } from '@vue/test-utils'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import type { BookPage } from '@/types/page'

import { stubIconFetch } from '@/__fixtures__/icons'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { handbookBook } from '@/utils/pages/handbook'

import TheBook from '../TheBook.vue'

/**
 * 百科的一頁，帶著書。
 * @param topic 主題的鍵
 * @param page 主題裡的第幾頁
 * @param open 手機上目錄打開了
 * @returns 一頁的屬性
 * @throws 那一頁沒有書時
 */
function bookPage(topic: string, page: number, open = false): BookPage {
  const view = handbookBook(widgetEnv(), topic, page, open ? { open: 'toc' } : {})
  if (!view.book) throw new Error('no book')
  return { ...view, book: view.book }
}

/**
 * 在一個元素上按下與放開。
 * @param el 元素
 * @param from 按下的那一點
 * @param to 放開的那一點
 */
function drag(el: Element, from: [number, number], to: [number, number]): void {
  el.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, clientX: from[0], clientY: from[1] }),
  )
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: to[0], clientY: to[1] }))
}

describe('TheBook.vue', () => {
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

  it('平板與桌機 → 一塊面板，左邊是目錄、隔一條線，右邊最上面是小字的章名與主題、標題字的小標與說明，下面兩欄是說明的列與插圖，翻頁的一排左右對稱', () => {
    const page = bookPage('recordCases.lend', 0)
    const wrapper = mount(TheBook, { attachTo: document.body, props: { desk: true, page } })
    const book = wrapper.get('[data-ui="book"]')
    expect([
      book.classes(),
      wrapper.findAll('[data-ui="panel"]').length,
      wrapper.get('nav[data-toc]').classes(),
      wrapper.find('[data-toc] [data-key="recordCases.lend"]').attributes('aria-current'),
      wrapper.get('[data-ui="text"][data-size="note"]').text(),
      wrapper.get('article[data-sheet] h2').text(),
      wrapper.get('article[data-sheet] h2').attributes('data-size'),
      wrapper.find('article[data-sheet] header [data-key="text"]').exists(),
      wrapper.find('article[data-sheet] > div > [data-body] [data-key="marks"]').exists(),
      wrapper.find('article[data-sheet] > div > div > [data-figure]').exists(),
      wrapper.findAll('[data-ui="pager"] [data-ui="button"]').map((b) => b.text()),
    ]).toEqual([
      expect.arrayContaining(['panel-material', 'border']),
      0,
      expect.arrayContaining(['border-e', 'overflow-y-auto']),
      'true',
      page.book.head,
      page.book.title,
      'title',
      true,
      true,
      true,
      ['上一頁', '下一步'],
    ])
    wrapper.unmount()
  })

  it('整本的第一頁 → 往前的按鈕還在、停用', () => {
    const wrapper = mount(TheBook, {
      attachTo: document.body,
      props: { desk: true, page: bookPage('intro.why', 0) },
    })
    const prev = wrapper.findAll('[data-ui="pager"] [data-ui="button"]')[0]
    expect([prev?.text(), prev?.attributes('disabled')]).toEqual(['上一頁', ''])
    wrapper.unmount()
  })

  it('進到一頁 → 只有第 1 個編號、第 1 列亮起、其餘的列淡掉；下一步 → 多一個編號、那一列亮起、前一個記號淡掉；按鈕與步驟點照步驟換；走完再按 → 下一頁', async () => {
    const page = bookPage('recordCases.lend', 0)
    const wrapper = mount(TheBook, { attachTo: document.body, props: { desk: true, page } })
    await nextTick()
    const look = (): unknown[] => [
      wrapper.findAll('[data-mark]').map((x) => [x.text(), x.attributes('data-past')]),
      wrapper
        .findAll('[data-sheet] [data-body] [data-ui="row"]')
        .map((x) => [
          x.attributes('data-key'),
          x.attributes('aria-current'),
          x.attributes('data-away'),
        ]),
      wrapper.findAll('[data-steps] i').map((x) => x.attributes('data-done')),
      wrapper.findAll('[data-ui="pager"] [data-ui="button"]').map((x) => x.text()),
    ]
    const first = look()
    const next = (): Promise<void> | undefined =>
      wrapper.findAll('[data-ui="pager"] [data-ui="button"]').at(-1)?.trigger('click')
    await next()
    const second = look()
    await next()
    expect([first, second, wrapper.emitted('send')]).toEqual([
      [
        [['1', undefined]],
        [
          ['from', 'true', undefined],
          ['to', undefined, ''],
        ],
        ['', undefined],
        ['上一頁', '下一步'],
      ],
      [
        [
          ['1', ''],
          ['2', undefined],
        ],
        [
          ['from', undefined, undefined],
          ['to', 'true', undefined],
        ],
        ['', ''],
        ['上一步', '下一頁'],
      ],
      [[page.book.next?.on.press]],
    ])
    wrapper.unmount()
  })

  it('第一步再往回 → 翻回上一頁，那一頁從最後一步開始；鍵盤的左右鍵走一步，按著修飾鍵時不走；目錄跳到一頁 → 從第一步開始', async () => {
    const wrapper = mount(TheBook, {
      attachTo: document.body,
      props: { desk: true, page: bookPage('recordCases.lend', 1) },
    })
    const marks = (): number => wrapper.findAll('[data-mark]').length
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    await wrapper.setProps({ page: bookPage('recordCases.lend', 0) })
    await nextTick()
    const last = marks()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    await nextTick()
    const back = marks()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', metaKey: true }))
    await nextTick()
    const still = marks()
    await wrapper.setProps({ page: bookPage('recordCases.advance', 0) })
    await nextTick()
    expect([last, back, still, marks(), wrapper.emitted('send')]).toEqual([
      2,
      1,
      1,
      1,
      [[bookPage('recordCases.lend', 1).book.prev?.on.press]],
    ])
    wrapper.unmount()
  })

  it('滑過說明的列 → 圖上同一個鍵的記號變亮，離開時恢復；滑過圖上的記號 → 同一個鍵的列是選取的；還沒走到的列不亮', async () => {
    const page = bookPage('recordCases.lend', 0)
    const wrapper = mount(TheBook, { attachTo: document.body, props: { desk: true, page } })
    await nextTick()
    const litMarks = (): number[] =>
      wrapper
        .findAll('[data-mark]')
        .flatMap((x, k) => (x.attributes('data-lit') === '' ? [k + 1] : []))
    await wrapper.get('[data-body] [data-ui="row"][data-key="to"]').trigger('pointerover')
    const ahead = litMarks()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await nextTick()
    await wrapper.get('[data-body] [data-ui="row"][data-key="from"]').trigger('pointerover')
    const lit = litMarks()
    await wrapper.findAll('[data-sheet] [data-body]')[1]?.trigger('pointerleave')
    const off = litMarks()
    await wrapper.findAll('[data-mark]')[0]?.trigger('pointerenter')
    expect([
      ahead,
      lit,
      off,
      wrapper.get('[data-body] [data-key="from"]').attributes('aria-current'),
    ]).toEqual([[], [1], [], 'true'])
    wrapper.unmount()
  })

  it('手機 → 一次一頁的整頁，最上面是標題列與進度，目錄收起；往左滑走一步、走完翻到下一頁，點左邊退一步、第一步再退翻到上一頁', async () => {
    const page = bookPage('recordCases.lend', 0)
    const wrapper = mount(TheBook, { attachTo: document.body, props: { page } })
    await nextTick()
    const sheet = wrapper.get('[data-sheet]').element
    drag(sheet, [200, 100], [80, 110])
    await nextTick()
    const marks = wrapper.findAll('[data-mark]').length
    drag(sheet, [200, 100], [80, 110])
    drag(sheet, [0, 100], [0, 100])
    drag(sheet, [0, 100], [0, 100])
    expect([
      wrapper.find('[data-ui="book"] > [data-ui="page"] [data-ui="titlebar"]').text(),
      wrapper.find('[data-ui="meter"]').exists(),
      wrapper.find('[data-toc]').exists(),
      marks,
      wrapper.emitted('send'),
    ]).toEqual([
      page.book.head,
      true,
      false,
      2,
      [[page.book.next?.on.press], [page.book.prev?.on.press]],
    ])
    wrapper.unmount()
  })

  it('手機 → 最下面固定的一排只有正在走的那一步的說明，走完最後一步時加上注意與進階', async () => {
    const wrapper = mount(TheBook, {
      attachTo: document.body,
      props: { page: bookPage('prepare.accounts', 1) },
    })
    const foot = (): unknown[] => [
      wrapper.findAll('[data-foot] [data-ui="row"]').map((x) => x.attributes('data-key')),
      wrapper.findAll('[data-foot] [data-ui="callout"]').map((x) => x.attributes('data-level')),
      wrapper.find('[data-sheet] [data-key="marks"]').exists(),
    ]
    const first = foot()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await nextTick()
    expect([first, foot()]).toEqual([
      [['worth'], [], false],
      [['advanced'], ['warning', 'neutral'], false],
    ])
    wrapper.unmount()
  })

  it('手機上目錄打開 → 目錄疊在這一頁上，按一個主題送出翻到那一個主題，按標題列的返回收起目錄', async () => {
    const page = bookPage('recordCases.lend', 0, true)
    const wrapper = mount(TheBook, { attachTo: document.body, props: { page } })
    await wrapper.get('[data-toc] [data-key="recordCases.advance"]').trigger('click')
    await wrapper.get('[data-toc] [data-ui="titlebar"] [data-ui="button"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ page: 0, topic: 'recordCases.advance', type: 'handbook' }],
      [page.book.toggle.on.press],
    ])
    wrapper.unmount()
  })
})
