/** BaseRow.vue 的測試：整列一顆按鈕或撐滿整列的透明按鈕，左邊一格、幾行、收合的箭頭、動作、把手與下面一行，每一種狀態的底與內距各是一個 class；名稱可以換行，整列可以是一個連結 */

import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import { testRouter } from '@/__fixtures__/router'
import BaseChip from '@/components/base/label/BaseChip.vue'

import BaseRow from '../BaseRow.vue'

describe('BaseRow.vue', () => {
  it('一般的列 → 一顆按鈕，按了發出 press，名稱與靠右的數字在第一行', async () => {
    const wrapper = mount(BaseRow, { props: { name: '活存', tail: '125,300' } })
    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.attributes('type')).toBe('button')
    expect(wrapper.get('[data-line]').text()).toBe('活存125,300')
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  it('不能按的 → div，沒有透明按鈕，游標是一般的', () => {
    const wrapper = mount(BaseRow, { props: { name: '活存', still: true } })
    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.find('[data-hit]').exists()).toBe(false)
    expect(wrapper.classes()).toContain('cursor-default')
  })

  it('徽章、圖示或等級 → 左邊一格，多一欄；什麼都沒有 → 只有一欄', () => {
    const badge = mount(BaseRow, {
      props: { badge: { main: 'ph:bank' }, hue: 'sky', name: '銀行' },
    })
    const bare = mount(BaseRow, { props: { name: '銀行' } })
    expect(badge.find('[data-lead] [data-ui="badge"]').exists()).toBe(true)
    expect(badge.classes()).toContain('grid-cols-[auto_minmax(0,1fr)]')
    expect(
      mount(BaseRow, { props: { level: 'warning', name: 'x' } })
        .find('[data-ui="dot"]')
        .exists(),
    ).toBe(true)
    expect(bare.find('[data-lead]').exists()).toBe(false)
    expect(bare.classes()).toContain('grid-cols-[minmax(0,1fr)]')
  })

  it('說明或數字下面的 → 上下一個項目的內距；只有一行 → 上下一行，內距只有一個 class', () => {
    const two = mount(BaseRow, { props: { name: '活存', note: '資產 / 銀行' } })
    const one = mount(BaseRow, { props: { name: '活存' } })
    const block = (c: string[]) => c.filter((x) => /^p[ytb]-/.test(x))
    expect(block(two.classes())).toEqual(['py-item'])
    expect(block(one.classes())).toEqual(['py-line'])
    expect(two.get('[data-note]').text()).toBe('資產 / 銀行')
  })

  it('選取 → aria-current 與混入色系的底，滑過與按下換底', () => {
    const wrapper = mount(BaseRow, { props: { hue: 'teal', name: '活存', selected: true } })
    expect(wrapper.attributes('aria-current')).toBe('true')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'bg-[var(--color-hue-picked,var(--color-picked))]',
        'hover:bg-fill-hover',
        'active:bg-fill-press',
      ]),
    )
    expect(wrapper.classes()).not.toContain('bg-transparent')
  })

  it('有下層的 → div 裡一顆透明按鈕與收合的箭頭，展開時數字下面寫合計', async () => {
    const wrapper = mount(BaseRow, {
      props: { depth: 1, name: '銀行', tail: '980,000', twist: { open: true } },
    })
    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.attributes('data-branch')).toBe('')
    expect(wrapper.attributes('style')).toContain('--depth: 1')
    expect(wrapper.get('[data-sum]').text()).toBe('合計')
    const twist = wrapper.get('[data-twist]')
    expect(twist.attributes('aria-expanded')).toBe('true')
    expect(twist.attributes('data-tip')).toBe('["收起"]')
    await twist.trigger('click')
    await wrapper.get('[data-hit]').trigger('click')
    expect(wrapper.emitted('update:twist')).toEqual([[{ open: false }]])
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  it('收起 → 箭頭轉向右邊，提示寫展開，沒有合計', () => {
    const wrapper = mount(BaseRow, {
      props: { name: '投資', tail: '552,000', twist: { open: false } },
    })
    expect(wrapper.get('[data-twist] [data-ui="icon"]').classes()).toContain('-rotate-90')
    expect(wrapper.get('[data-twist]').attributes('aria-label')).toBe('展開')
    expect(wrapper.find('[data-sum]').exists()).toBe(false)
  })

  it('數字下面的標籤 → 一個一個標籤，每一個與加起來留的字數照標籤的多寡與名稱', () => {
    const wrapper = mount(BaseRow, {
      props: {
        name: '午餐',
        note: '便當',
        tailChips: [{ hue: 'teal', name: '悠遊卡' }, { name: '#家庭' }],
      },
    })
    const minor = wrapper.get('[data-minor]')
    const chips = minor.findAll('[data-ui="chip"]')
    expect(chips.map((c) => c.attributes('style'))).toEqual(['--chars: 3;', '--chars: 2.6;'])
    expect(minor.attributes('style')).toBe('--chars: 5.6; --chips: 2;')
  })

  it('數字下面的 slot → 放在靠右的那一格', () => {
    const wrapper = mount(BaseRow, {
      props: { name: '午餐' },
      slots: { tailNote: () => h(BaseChip, { name: '悠遊卡' }) },
    })
    expect(wrapper.get('[data-minor] [data-ui="chip"]').text()).toBe('悠遊卡')
  })

  it('長條 → 名稱與色系交給長條，量可以帶等級', () => {
    const plain = mount(BaseRow, { props: { hue: 'violet', meter: 0.5, name: '娛樂' } })
    const level = mount(BaseRow, {
      props: { meter: { level: 'critical', value: 1.2 }, name: '婚禮' },
    })
    const meter = plain.get('[data-ui="meter"]')
    expect([meter.attributes('aria-label'), meter.attributes('data-hue')]).toEqual([
      '娛樂',
      'violet',
    ])
    expect(level.get('[data-ui="meter"]').attributes('data-level')).toBe('critical')
  })

  it('上面一行、還沒選擇與問題 → 弱化的上面一行、最淡的名稱、危急的顏色的最下面一行', () => {
    const wrapper = mount(BaseRow, {
      props: { empty: true, name: '選擇分類', over: '到', problem: '這張卡已經封存' },
    })
    expect(wrapper.get('[data-over]').classes()).toContain('text-dim')
    expect(wrapper.get('[data-name]').attributes('data-empty')).toBe('')
    expect(wrapper.get('[data-name]').classes()).toContain('text-faint')
    expect(wrapper.get('[data-problem]').classes()).toContain('text-critical')
  })

  it('動作與往右的箭頭 → 動作放在同一格由左到右、箭頭一欄，按了動作發出 act 與第幾顆', async () => {
    const wrapper = mount(BaseRow, {
      props: {
        act: [
          { icon: 'ph:arrow-counter-clockwise', iconOnly: true, name: '還原' },
          { icon: 'ph:trash', iconOnly: true, kind: 'danger', name: '刪除' },
        ],
        badge: {},
        go: true,
        name: '備份',
      },
    })
    expect(wrapper.classes()).toContain('grid-cols-[auto_minmax(0,1fr)_auto_auto]')
    const acts = wrapper.get('[data-acts]')
    const buttons = acts.findAll('[data-ui="button"]')
    expect([acts.classes(), buttons.length]).toEqual([
      expect.arrayContaining(['relative', 'z-1', 'flex']),
      2,
    ])
    await buttons[1]?.trigger('click')
    expect(wrapper.emitted('act')).toEqual([[1]])
  })

  it('下面一行與往下 → 透明按鈕，下面一行在第二列、上面一條框線，往下的箭頭在徽章下面', () => {
    const wrapper = mount(BaseRow, {
      props: { badge: {}, down: true, go: true, name: '銀行', over: '從' },
      slots: { foot: () => [h('button', 'USD')] },
    })
    expect(wrapper.find('[data-hit]').exists()).toBe(true)
    expect(wrapper.get('[data-foot]').classes()).toEqual(
      expect.arrayContaining(['row-start-2', 'border-t', '[&>*]:rounded-none']),
    )
    expect(wrapper.get('[data-down]').classes()).toEqual(
      expect.arrayContaining(['col-start-1', 'row-start-2']),
    )
    expect(wrapper.get('[data-go]').classes()).toContain(
      '[[data-ui=row]:has(>[data-foot])>&]:col-start-3',
    )
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['pt-item', 'pb-0']))
  })

  it('拖曳的把手 → 透明按鈕與把手，把手的事件往外發', async () => {
    const wrapper = mount(BaseRow, { props: { drag: '拖曳調整順位', name: 'twse' } })
    const handle = wrapper.get('[data-ui="handle"]')
    expect(handle.attributes('aria-label')).toBe('拖曳調整順位')
    await handle.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('move')).toEqual([[1]])
  })

  it('淡掉與還沒成立 → 左邊一格與幾行淡掉，還沒成立的標 data-ghost', () => {
    const wrapper = mount(BaseRow, { props: { away: true, badge: {}, ghost: true, name: '房租' } })
    expect(wrapper.get('[data-lead]').classes()).toContain('opacity-(--opacity-away)')
    expect(wrapper.get('[data-lines]').classes()).toContain('opacity-(--opacity-away)')
    expect(wrapper.attributes('data-ghost')).toBe('')
  })

  it('名稱換行 → 名稱不省略，每一格靠上，左邊一格是一行的高，上下的內距讓一行時和一般的列同高', () => {
    const wrapper = mount(BaseRow, {
      props: { icon: 'ph:check-circle', name: '一張單可以分成幾筆明細', still: true, wrap: true },
    })
    const padding = wrapper.classes().filter((c) => /^p[ty]?-/.test(c))
    expect([
      wrapper.get('[data-name]').classes().includes('truncate'),
      wrapper.classes().filter((c) => c.startsWith('items-')),
      padding,
      wrapper.get('[data-lead]').classes(),
    ]).toEqual([
      false,
      ['items-start'],
      ['py-[calc((var(--spacing-control)-var(--text-body--line-height))/2)]'],
      expect.arrayContaining(['h-lh', 'items-center']),
    ])
  })

  it('連到站內的錨點 → 路由的連結，按了換到那裡；連到站外 → 一般的連結；連結沒有 type', async () => {
    const router = testRouter()
    await router.push('/privacy')
    const inside = mount(BaseRow, {
      global: { plugins: [router] },
      props: { href: '#scope', name: '適用範圍' },
    })
    const outside = mount(BaseRow, {
      props: { href: 'mailto:a@b.co', icon: 'ph:envelope-simple', name: 'a@b.co' },
    })
    expect([inside.element.tagName, inside.attributes('href'), inside.attributes('type')]).toEqual([
      'A',
      '/privacy#scope',
      undefined,
    ])
    expect([outside.element.tagName, outside.attributes('href')]).toEqual(['A', 'mailto:a@b.co'])
    await inside.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/privacy#scope')
  })
})
