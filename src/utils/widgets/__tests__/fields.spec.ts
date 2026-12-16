/** fields.ts 的測試：科目的兩行、表頭、從與到、數字那一條、日期那幾格、明細的清單與整筆的問題 */

import { describe, expect, it } from 'vitest'

import type { SheetView } from '@/types/app'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { seen, widgetEnv } from '@/__fixtures__/widgetEnv'

import {
  amountBar,
  dateCells,
  endRows,
  entryHead,
  linesList,
  pathLines,
  problemLines,
} from '../fields'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 記帳單畫出來的樣子：刷卡付午餐，另一組明細是兌換 */
const VIEW: SheetView = {
  actions: [],
  add: {
    icon: 'ph:plus',
    key: 'add',
    label: '新增一筆',
    on: { press: { type: 'addLine' } },
    ui: 'button',
  },
  form: [
    {
      key: 'from',
      label: '從',
      on: { press: { type: 'open', what: 'from' } },
      role: 'held',
      ui: 'end',
      value: '虛構卡',
    },
    {
      empty: true,
      key: 'to',
      label: '到',
      on: { press: { type: 'open', what: 'to' } },
      role: 'reason',
      ui: 'end',
      value: '請選擇',
    },
    {
      key: 'amount',
      label: '數字',
      number: true,
      on: { press: { type: 'open', what: 'keypad' } },
      ui: 'field',
      value: '150',
    },
    {
      key: 'unit',
      label: 'TWD',
      on: { press: { type: 'open', what: 'unit' } },
      ui: 'field',
      value: 'TWD',
    },
    {
      key: 'on',
      label: '歸帳的日期',
      on: { press: { type: 'open', what: 'on' } },
      ui: 'field',
      value: '',
    },
    { key: 'tags', label: '標籤', on: {}, ui: 'field', value: 'a b' },
    {
      key: 'remove',
      kind: 'danger',
      label: '刪除這一筆',
      on: { press: { type: 'removeLine' } },
      ui: 'button',
    },
  ],
  head: [
    { key: 'day', label: '日期', on: {}, ui: 'field', value: '2026-12-07' },
    { key: 'time', label: '時間', on: {}, ui: 'field', value: '12:00' },
    { key: 'note', label: '備註', on: {}, ui: 'field', value: '午餐' },
  ],
  ids: { from: 'cardX' },
  problems: ['整筆的問題'],
  rows: [
    {
      note: '支出　2026-12-20　#a',
      on: { press: { index: 0, type: 'line' } },
      pair: { from: '虛構卡', to: '餐飲' },
      selected: true,
      tail: { decimals: 0, ui: 'amount', unit: 'TWD', value: 150 },
      title: '餐飲',
      ui: 'row',
    },
    {
      note: '兌換',
      on: { press: { index: 1, type: 'line' } },
      pair: { from: '虛構銀行活存', to: '虛構銀行外幣' },
      selected: false,
      tail: { decimals: 0, ui: 'amount', unit: 'TWD', value: 3200 },
      title: '兌換',
      toTail: { decimals: 2, unit: 'USD', value: 100 },
      ui: 'row',
    },
  ],
  title: '記一筆',
  ui: 'sheet',
}

describe('fields.ts', () => {
  describe('pathLines', () => {
    it('最上層 → 沒有上一行；底下的層少 → 上一行是最上層；層多 → 上一行是最上層與中間的層', () => {
      const deep = widgetEnv({
        ...LEDGER,
        nodes: [
          ...LEDGER.nodes,
          { id: 'n1', name: '一', up: 'bankA' },
          { id: 'n2', name: '二', up: 'n1' },
        ],
      })
      expect([
        pathLines(ENV.book, 'assets'),
        pathLines(ENV.book, 'bankA'),
        pathLines(deep.book, 'n2'),
        pathLines(ENV.book, 'nope'),
      ]).toEqual([
        [null, '資產'],
        ['資產', '銀行 - 虛構銀行活存'],
        ['資產 › 銀行 › 虛構銀行活存', '一 - 二'],
        [null, 'nope'],
      ])
    })
  })

  describe('entryHead', () => {
    it('幾組明細 → 總金額照單位分開合計，換成的寫在下面一句；日期與時間兩顆小籤與備註', () => {
      const head = entryHead(ENV, VIEW)
      expect(
        seen([
          head.name,
          head.total,
          head.sub,
          head.when.map((w) => [w.key, w.name, w.icon]),
          head.note,
        ]),
      ).toEqual([
        '2 筆明細的總金額',
        { decimals: 0, unit: 'TWD', value: 3350 },
        '換成 100.00 USD',
        [
          ['day', '2026/12/07', 'ph:calendar-blank'],
          ['time', '12:00', 'ph:clock'],
        ],
        { hint: '寫下這一筆是什麼', name: '備註', on: { change: { type: 'note' } }, value: '午餐' },
      ])
    })
  })

  describe('endRows', () => {
    it('選了科目的那一端 → 兩行的名稱與數字、幣別；還沒選的 → 寫請選擇', () => {
      const [from, to] = endRows(ENV, VIEW)
      expect(
        seen([
          from?.top,
          from?.main,
          from?.amount?.text,
          from?.unit?.name,
          to?.top,
          to?.main,
          to?.empty,
          to?.amount ?? null,
        ]),
      ).toEqual(['從・負債', '信用卡 - 虛構卡', '150', 'TWD', '到', '請選擇', true, null])
    })
  })

  describe('amountBar', () => {
    it('兩邊的單位相同 → 一列、不寫名稱，按了開鍵盤', () => {
      expect(amountBar(ENV, VIEW)).toEqual([
        {
          key: 'amount',
          label: '數字',
          on: { press: { type: 'open', what: 'keypad' } },
          quiet: true,
          text: '150',
          unit: { name: 'TWD', on: { press: { type: 'open', what: 'unit' } } },
        },
      ])
    })
  })

  describe('dateCells', () => {
    it('日期、時間、歸帳的日期與標籤 → 沒有填寫的寫淡的字', () => {
      expect(dateCells(ENV, VIEW).map((c) => [c.key, c.label, c.value, c.faint ?? null])).toEqual([
        ['day', '日期', '2026/12/07', null],
        ['time', '時間', '12:00', null],
        ['on', '歸帳的日期', '和日期相同', true],
        ['tags', '標籤', '#a #b', null],
      ])
    })
  })

  describe('linesList', () => {
    it('每一組明細 → 一列，說明是兩端與歸帳的日，兌換寫換成多少；下面是新增與刪除', () => {
      const list = linesList(ENV, VIEW)
      expect([
        list.rows.map((r) => [r.name, r.note, r.minor ?? null, r.selected ?? null]),
        list.actions.map((a) => a.name),
      ]).toEqual([
        [
          ['餐飲', '虛構卡 → 餐飲・歸帳 2026/12/20・#a', null, true],
          ['兌換', '虛構銀行活存 → 虛構銀行外幣', '換成 100.00 USD', null],
        ],
        ['新增一筆', '刪除這一筆'],
      ])
    })
  })

  describe('problemLines', () => {
    it('放不到任何一格旁邊的問題 → 照交回來的順序', () => {
      expect(problemLines(VIEW)).toEqual(['整筆的問題'])
    })
  })
})
