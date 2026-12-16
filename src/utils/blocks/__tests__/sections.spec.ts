/** sections.ts 的測試：動作、編輯的模式、快捷鍵、收合的一段、表單的欄與一頁的段排成設定的卡 */

import { describe, expect, it } from 'vitest'

import type { Section } from '@/types/sections'
import type { ListRowProps } from '@/types/widgets'

import { widgetEnv } from '@/__fixtures__/widgetEnv'

import {
  action,
  arrange,
  choice,
  find,
  group,
  inMode,
  input,
  isField,
  lead,
  modeAction,
  option,
  press,
  settingRows,
  shortcutOf,
  sortAction,
  toggle,
} from '../sections'

/** 虛構的帳本的環境 */
const ENV = widgetEnv()

/** 收合的一段底下的列 */
const ROWS: ListRowProps[] = [
  { key: '1', name: '一' },
  { key: '2', name: '二' },
]

describe('sections.ts', () => {
  describe('action', () => {
    it('沒有圖示 → 只寫名稱；空的狀態裡的那一顆 → 寫名稱、主要的顏色', () => {
      expect([
        action('a', '甲', undefined, { type: 'close' }),
        lead(action('n', '新增', 'ph:plus', { type: 'new' }, { iconOnly: true })),
      ]).toEqual([
        { key: 'a', name: '甲', on: { press: { type: 'close' } } },
        {
          icon: 'ph:plus',
          iconOnly: false,
          key: 'n',
          kind: 'primary',
          name: '新增',
          on: { press: { type: 'new' } },
        },
      ])
    })
  })

  describe('modeAction', () => {
    it('在模式裡 → 完成、打勾、主要的；不在 → 只有圖示的那一顆', () => {
      expect([
        modeAction(ENV, 'edit', '編輯', 'ph:pencil', { type: 'editBoard' }, true),
        modeAction(ENV, 'edit', '編輯', 'ph:pencil', { type: 'editBoard' }, false),
      ]).toEqual([
        {
          icon: 'ph:check',
          iconOnly: true,
          key: 'edit',
          kind: 'primary',
          name: '完成',
          on: { press: { type: 'editBoard' } },
        },
        {
          icon: 'ph:pencil',
          iconOnly: true,
          key: 'edit',
          name: '編輯',
          on: { press: { type: 'editBoard' } },
        },
      ])
    })
  })

  describe('inMode', () => {
    it('在模式裡 → 停用；不在 → 沒有多的屬性', () => {
      expect([inMode(true), inMode(false)]).toEqual([{ disabled: true }, {}])
    })
  })

  describe('sortAction', () => {
    it('排序 → 按了進入排序的模式，在模式裡是完成', () => {
      expect([
        sortAction(ENV, false).name,
        sortAction(ENV, false).on,
        sortAction(ENV, true).name,
      ]).toEqual(['排序', { press: { type: 'sort' } }, '完成'])
    })
  })

  describe('lead', () => {
    it('頁首只有圖示的動作 → 寫名稱、主要的顏色', () => {
      expect(lead({ iconOnly: true, name: '新增', on: { press: { type: 'new' } } })).toEqual({
        iconOnly: false,
        kind: 'primary',
        name: '新增',
        on: { press: { type: 'new' } },
      })
    })
  })

  describe('shortcutOf', () => {
    it('新增、隱藏金額、任務追蹤與搜尋 → 各自的鍵', () => {
      expect([
        shortcutOf('new'),
        shortcutOf('mask'),
        shortcutOf('tracker'),
        shortcutOf('search'),
      ]).toEqual(['N', 'H', 'T', 'Mod+K'])
    })
  })

  describe('group', () => {
    it('收合的一段 → 數量是底下的個數，收合的不帶底下的；一開始收起的一段在收合的裡面 → 展開', () => {
      expect([
        group('g', '甲', [], { rows: ROWS }),
        group('g', '甲', ['g'], { rows: ROWS }),
        group('z', '零', ['z'], { rows: ROWS.slice(0, 1) }, false).open,
      ]).toEqual([
        {
          count: 2,
          key: 'g',
          name: '甲',
          on: { press: { id: 'g', type: 'fold' } },
          open: true,
          rows: ROWS,
          ui: 'group',
        },
        {
          count: 2,
          key: 'g',
          name: '甲',
          on: { press: { id: 'g', type: 'fold' } },
          open: false,
          ui: 'group',
        },
        true,
      ])
    })
  })

  describe('input', () => {
    it('輸入框改了 → 發出設定那一個欄位；按了開挑選的一列 → 打開；開關 → 帶著說明', () => {
      expect([
        input('name', '名稱', undefined).on,
        press('up', '上層', '餐飲', 'up').on,
        toggle('hidden', '封存', false, { field: 'hidden', type: 'set' }, '說明'),
      ]).toEqual([
        { change: { field: 'name', type: 'set' } },
        { press: { type: 'open', what: 'up' } },
        {
          key: 'hidden',
          name: '封存',
          note: '說明',
          on: { change: { field: 'hidden', type: 'set' } },
          ui: 'toggle',
          value: false,
        },
      ])
    })
  })

  describe('press', () => {
    it('打開什麼是事件 → 照它送出；有清除 → 一起帶著', () => {
      expect(
        press('rule', '規則', undefined, { type: 'sync' }, { clear: { type: 'close' } }).on,
      ).toEqual({
        clear: { type: 'close' },
        press: { type: 'sync' },
      })
    })
  })

  describe('option', () => {
    it('選了的 → 標選取；沒選的 → 沒有選取', () => {
      expect([
        option('a', '甲', true, { type: 'close' }),
        option('b', '乙', false, { type: 'close' }),
      ]).toEqual([
        { key: 'a', name: '甲', on: { press: { type: 'close' } }, selected: true },
        { key: 'b', name: '乙', on: { press: { type: 'close' } } },
      ])
    })
  })

  describe('choice', () => {
    it('一排選項 → 選了的那一個標選取', () => {
      expect(
        choice('k', '種類', [
          option('a', '甲', true, { type: 'close' }),
          option('b', '乙', false, { type: 'close' }),
        ]).options.map((o) => [o.key, Boolean(o.selected)]),
      ).toEqual([
        ['a', true],
        ['b', false],
      ])
    })
  })

  describe('find', () => {
    it('搜尋的一格 → 提示、打的字與打字的事件', () => {
      expect(find('search', '搜尋', undefined, { type: 'query' })).toEqual({
        hint: '搜尋',
        key: 'search',
        on: { change: { type: 'query' } },
        ui: 'find',
        value: '',
      })
    })
  })

  describe('toggle', () => {
    it('沒有說明 → 不帶說明，值照開或關', () => {
      expect(toggle('on', '啟用', undefined, { type: 'held' })).toEqual({
        key: 'on',
        name: '啟用',
        on: { change: { type: 'held' } },
        ui: 'toggle',
        value: false,
      })
    })
  })
  describe('isField', () => {
    it('輸入、按了開挑選、選項、有名稱的滾輪、寫成名稱加冒號的一句 → 欄；一句說明、沒有名稱的滾輪、小標與沒有 → 其餘的一段', () => {
      expect([
        isField(input('a', '名稱', '午餐')),
        isField(press('b', '單位', 'TWD', 'unit')),
        isField(choice('c', '週', [])),
        isField({ columns: [], key: 'w', name: '時間', ui: 'wheels' }),
        isField({ key: 'd', text: '名稱：午餐', ui: 'say' }),
        isField({ columns: [], key: 'x', ui: 'wheels' }),
        isField({ key: 'e', text: '一句說明', ui: 'say' }),
        isField({ key: 'f', name: '小標', ui: 'heading' }),
        isField(undefined),
      ]).toEqual([true, true, true, true, true, false, false, false, false])
    })
  })

  describe('arrange', () => {
    it('小標接著兩欄、一句說明、沒有小標的一欄 → 小標與兩欄是一張卡、說明自己一塊、單獨的一欄是沒有標題的卡', () => {
      const head: Section = { key: 'h', name: '基本', ui: 'heading' }
      const a = input('a', '名稱', '午餐')
      const b = input('b', '備註', '')
      const tip: Section = { key: 'tip', text: '一句說明', ui: 'say' }
      const c = input('c', '標籤', '')
      expect(arrange([head, a, b, tip, c])).toEqual([
        { key: 'h.card', rows: [a, b], title: head },
        { key: 'tip', one: tip },
        { key: 'c.card', rows: [c] },
      ])
    })

    it('有動作的小標與後面沒有欄的小標 → 小標自己一塊，不當卡的標題', () => {
      const act: Section = {
        action: action('add', '新增', undefined, { type: 'new' }),
        key: 'h1',
        name: '清單',
        ui: 'heading',
      }
      const lone: Section = { key: 'h2', name: '孤單', ui: 'heading' }
      const a = input('a', '名稱', '午餐')
      expect(arrange([act, a, lone])).toEqual([
        { key: 'h1', one: act },
        { key: 'a.card', rows: [a] },
        { key: 'h2', one: lone },
      ])
    })
  })

  describe('settingRows', () => {
    it('帶著打開那一頁的一列的有預覽的選項 → 選項與那一列兩列；其餘的一段 → 自己一列', () => {
      const open = press('unit', '歸帳的單位', 'TWD', 'unit')
      const looks: Section = { key: 'style', name: '風格', open, options: [], ui: 'looks' }
      const plain: Section = { key: 'style2', name: '風格', options: [], ui: 'looks' }
      expect([
        settingRows(looks).map((x) => x.key),
        settingRows(plain).map((x) => x.key),
        settingRows(open).map((x) => x.key),
      ]).toEqual([['style', 'unit'], ['style2'], ['unit']])
    })
  })
})
