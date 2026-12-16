/** book.ts 的測試：進到一頁從第一步開始，往下一步走完再往下翻到下一頁，第一步再往回翻回上一頁，往回翻時從那一頁的最後一步開始；沒有編號的頁整頁一次顯示；一頁照走到的步驟切成插圖前後與手機最下面的幾段，翻頁的一排 */

import { describe, expect, it } from 'vitest'

import type { Section } from '@/types/sections'

import { BOOK } from '@/__fixtures__/bookView'

import { firstStep, landStep, pagerOf, splitPage, stepBack, stepOn } from '../book'

/** 一頁：小標、插圖、三列編號的說明與一句提示，插圖上的記號是 a、b、c */
const BODY: Section[] = [
  { key: 'title', name: '記一筆', ui: 'heading' },
  { body: [], key: 'fig', marks: [], ui: 'figure' },
  {
    key: 'steps',
    rows: [
      { key: 'a', name: '一' },
      { key: 'b', name: '二' },
      { key: 'c', name: '三' },
    ],
    ui: 'list',
  },
  { key: 'tip', text: '走完了', ui: 'say' },
]

/** 每一個記號對著的鍵 */
const KEYS = ['a', 'b', 'c']

/**
 * 說明的列的狀態：選取、淡掉。
 * @param parts 切好的一塊
 * @returns 每一列的鍵、選取與淡掉
 */
function rowsOf(parts: Section[]): Array<[string, boolean, boolean]> {
  return parts.flatMap((s) =>
    s.ui === 'list'
      ? s.rows.map((r): [string, boolean, boolean] => [
          r.key ?? '',
          r.selected ?? false,
          r.away ?? false,
        ])
      : [],
  )
}

describe('book.ts', () => {
  describe('firstStep', () => {
    it('有編號 → 第 1 步；沒有編號 → 0', () => {
      expect([firstStep(3), firstStep(0)]).toEqual([1, 0])
    })
  })

  describe('landStep', () => {
    it('往後翻 → 第一步；往回翻 → 那一頁的最後一步；沒有編號 → 0', () => {
      expect([landStep(3, 'on'), landStep(3, 'back'), landStep(0, 'back')]).toEqual([1, 3, 0])
    })
  })

  describe('stepOn', () => {
    it('還有下一步 → 下一步；最後一步再下一步 → 下一頁；沒有編號 → 下一頁', () => {
      expect([stepOn(1, 3), stepOn(2, 3), stepOn(3, 3), stepOn(0, 0)]).toEqual([
        { kind: 'step', step: 2 },
        { kind: 'step', step: 3 },
        { kind: 'turn', to: 'on' },
        { kind: 'turn', to: 'on' },
      ])
    })
  })

  describe('stepBack', () => {
    it('第一步之後 → 上一步；第一步再上一步 → 上一頁；沒有編號 → 上一頁', () => {
      expect([stepBack(3), stepBack(2), stepBack(1), stepBack(0)]).toEqual([
        { kind: 'step', step: 2 },
        { kind: 'step', step: 1 },
        { kind: 'turn', to: 'back' },
        { kind: 'turn', to: 'back' },
      ])
    })
  })
  describe('splitPage', () => {
    it('走到第二步 → 插圖前是小標，後面是說明與提示；正在走的那一列選取、還沒走到的淡掉；手機最下面只放正在走的那一列', () => {
      const parts = splitPage(BODY, KEYS, 2, undefined)
      expect([
        parts.before.map((s) => s.key),
        parts.after.map((s) => s.key),
        rowsOf(parts.after),
        rowsOf(parts.foot),
        parts.foot.map((s) => s.key),
      ]).toEqual([
        ['title'],
        ['steps', 'tip'],
        [
          ['a', false, false],
          ['b', true, false],
          ['c', false, true],
        ],
        [['b', true, false]],
        ['steps'],
      ])
    })

    it('走完最後一步 → 手機最下面多提示；滑過的那一列選取；沒有插圖 → 整頁在前面', () => {
      const last = splitPage(BODY, KEYS, 3, 'a')
      const bare = splitPage(
        [BODY[0], BODY[3]].flatMap((s) => (s ? [s] : [])),
        [],
        0,
        undefined,
      )
      expect([
        last.foot.map((s) => s.key),
        rowsOf(last.after),
        bare.before.map((s) => s.key),
        bare.after,
      ]).toEqual([
        ['steps', 'tip'],
        [
          ['a', true, false],
          ['b', false, false],
          ['c', true, false],
        ],
        ['title', 'tip'],
        [],
      ])
    })
  })

  describe('pagerOf', () => {
    it('還有下一步與上一步 → 兩邊寫步；第一步與最後一步 → 那一邊寫頁；整本的頭與尾 → 那一邊停用', () => {
      const first = { ...BOOK, prev: undefined }
      const end = { ...BOOK, next: undefined }
      expect([
        pagerOf(BOOK, 2, 3),
        [pagerOf(first, 1, 3).prev, pagerOf(first, 1, 3).prevOff],
        [pagerOf(end, 3, 3).next, pagerOf(end, 3, 3).nextOff],
        [pagerOf(BOOK, 1, 3).prevOff, pagerOf(BOOK, 3, 3).nextOff],
      ]).toEqual([
        { next: '下一步', nextOff: false, prev: '上一步', prevOff: false, step: 2, steps: 3 },
        ['上一頁', true],
        ['下一頁', true],
        [false, false],
      ])
    })
  })
})
