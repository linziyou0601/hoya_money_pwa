/** sheet.ts 的測試：記一筆、帶出單位、問題的位置、算式、分攤與合併、多筆明細、入帳、修改複製刪除、每一個可以按的都帶著事件、下一步，與草稿畫成的每一欄 */

import { describe, expect, it } from 'vitest'

import type { AppEvent, FormResult, SheetDraft, SheetEntry } from '@/types/app'
import type { Ledger, LedgerNode } from '@/types/ledger'
import type { Message } from '@/types/message'
import type { Env } from '@/types/widgets'

import examples from '@/__fixtures__/examples.json'
import { say } from '@/__fixtures__/say'
import { lensLedger, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { NOW, widgetEnv } from '@/__fixtures__/widgetEnv'
import { WRITE_LEDGER, written } from '@/__fixtures__/writeLedger'
import { bookOf } from '@/utils/ledger/book'
import { dayNumber, dayText, instantOf, localOf } from '@/utils/ledger/date'
import { message } from '@/utils/ledger/message'
import { amountBar, dateCells, linesList, problemLines } from '@/utils/widgets/fields'
import { keyed } from '@/utils/widgets/formula'
import { valueOf } from '@/utils/widgets/shared'
import { periodsOf } from '@/utils/write/rule'
import { add, realize, remove, update } from '@/utils/write/write'

import {
  addSheetDraft,
  copySheetDraft,
  editSheetDraft,
  groupsOf,
  modeOf,
  problemPlace,
  realizeSheetDraft,
  recentsOf,
  sheetDraftEvent,
  sheetView,
  templateSheetDraft,
  unitsFor,
} from '../sheet'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 餐飲底下多早餐與晚餐的帳本的環境 */
const MEALS = widgetEnv(
  withNodes(LEDGER, [
    { id: 'breakfast', name: '早餐', up: 'food' },
    { id: 'dinner', name: '晚餐', up: 'food' },
  ]),
)

/** 等於 */
const DONE: AppEvent = { key: '=', type: 'key' }

/** 信用卡付晚餐 320、備註高蛋白餐盒 */
const SPEND = run(
  addSheetDraft(MEALS),
  [
    { node: 'cardX', type: 'from' },
    { node: 'dinner', type: 'to' },
    ...typed('320'),
    DONE,
    { type: 'note', value: '高蛋白餐盒' },
  ],
  MEALS,
).draft

/**
 * 一串事件：每一個交給記帳單，留下最後一個交出的動作。
 * @param draft 草稿
 * @param events 事件
 * @param env 環境
 * @returns 最後的草稿與動作
 */
function run(draft: SheetDraft, events: AppEvent[], env: Env = ENV): FormResult<SheetDraft> {
  return events.reduce<FormResult<SheetDraft>>((s, e) => sheetDraftEvent(s.draft, e, env), {
    draft,
  })
}

/**
 * 一個字一個鍵。
 * @param text 打的字
 * @returns 每一個鍵的事件
 */
function keys(text: string): AppEvent[] {
  return [...text].map((key) => ({ key, type: 'key' }))
}

/**
 * 打數字：按數字那一格，一個字一個鍵。
 * @param text 打的字
 * @returns 每一個事件
 */
function typed(text: string): AppEvent[] {
  return [{ field: 'amount', type: 'edit' }, ...keys(text)]
}

/**
 * 第幾筆明細的一句問題。
 * @param index 第幾筆，由 1 起
 * @param problem 問題
 * @returns 一句問題
 */
function atLine(index: number, problem: Message): Message {
  return message('problems.located', { at: message('problems.atLine', { index }), problem })
}

/**
 * 記帳單交出的新增或修改的內容。
 * @param result 事件的結果
 * @returns 交易的內容，沒有交出新增或修改時是沒有
 */
function bodyOf(result: FormResult<SheetDraft>): SheetEntry | undefined {
  const a = result.action
  return a && 'body' in a && 'lines' in a.body && 'at' in a.body ? a.body : undefined
}

/**
 * 帳本裡多幾個科目。
 * @param ledger 帳本
 * @param nodes 科目
 * @returns 新的帳本
 */
function withNodes(ledger: Ledger, nodes: LedgerNode[]): Ledger {
  return nodes.reduce((l, n) => {
    const r = add(l, 'node', n)
    if (!('ledger' in r)) throw new Error(JSON.stringify(r.problems))
    return r.ledger
  }, ledger)
}

/**
 * 數字那一條看得到的那幾樣：鍵、名稱、單位、字與問題。
 * @param draft 草稿
 * @returns 每一列，沒有問題的那一格是 null
 */
function amounts(draft: SheetDraft): Array<[string, string, string, string, string | null]> {
  return amountBar(MEALS, sheetView(MEALS, draft)).map((r) => [
    r.key,
    r.label,
    r.unit.name,
    r.text,
    r.problem ?? null,
  ])
}

/**
 * 數字那一條第一列的字。
 * @param draft 草稿
 * @returns 字，沒有那一列時是沒有
 */
function firstText(draft: SheetDraft): string | undefined {
  return amounts(draft)[0]?.[3]
}

/**
 * 明細的清單看得到的那幾樣：每一列與動作，停用的寫在名稱後面。
 * @param draft 草稿
 * @returns 每一列與動作，沒有說明、數字與選取的那一格是沒有或 null
 */
function lineList(
  draft: SheetDraft,
): [Array<[string, string | undefined, number | undefined, boolean | null]>, string[]] {
  const x = linesList(MEALS, sheetView(MEALS, draft))
  return [
    x.rows.map((r) => [r.name, r.note, r.amount?.value, r.selected ?? null]),
    x.actions.map((a) => `${a.name}${a.disabled ? '（停用）' : ''}`),
  ]
}

describe('sheet.ts', () => {
  describe('addSheetDraft', () => {
    it('沒有任何交易的帳本 → 帳戶是空的', () => {
      const bare = widgetEnv({ ...LEDGER, entries: [] })
      expect(addSheetDraft(bare).entry.lines[0]?.from ?? null).toBeNull()
    })
  })

  describe('editSheetDraft', () => {
    it('有戳記的交易改備註再儲存 → 交出修改的動作，寫入沒有問題', () => {
      const e = LEDGER.entries.find((x) => x.rule)
      if (!e) throw new Error('沒有帶戳記的交易')
      const d = editSheetDraft(e)
      const s = run(d, [{ type: 'note', value: '改過的備註' }, { type: 'save' }])
      const r = update(LEDGER, 'entry', bodyOf(s))
      expect([
        sheetView(ENV, d).title,
        s.action && 'write' in s.action ? s.action.write : null,
        bodyOf(s)?.id,
        'problems' in r ? r.problems : [],
      ]).toEqual(['修改交易', 'update', e.id, []])
    })
  })

  describe('copySheetDraft', () => {
    it('複製一筆有戳記的 → 沒有識別、沒有戳記，時間是現在，儲存是新增', () => {
      const e = LEDGER.entries.find((x) => x.rule)
      if (!e) throw new Error('沒有帶戳記的交易')
      const c = copySheetDraft(ENV, e)
      const action = sheetDraftEvent(c, { type: 'save' }, ENV).action
      expect([
        c.entry.id ?? null,
        c.entry.rule ?? null,
        c.entry.at,
        action && 'write' in action ? action.write : null,
      ]).toEqual([null, null, NOW, 'add'])
    })
  })

  describe('templateSheetDraft', () => {
    it('範本算出來的內容 → 時間是現在，帶著範本的戳記，單位都當成人選過的', () => {
      const d = templateSheetDraft(ENV, {
        lines: [{ amount: 60, from: 'cardX', to: 'food', unit: 'TWD' }],
        note: '一杯茶',
        rule: 'tea',
      })
      expect([d.entry.at, d.entry.rule, d.entry.note, d.touched]).toEqual([
        NOW,
        'tea',
        '一杯茶',
        [0],
      ])
    })
  })

  describe('realizeSheetDraft', () => {
    // 薪資到期的那一期
    const salary = LEDGER.rules.find((r) => r.id === 'salary')
    const due = salary
      ? periodsOf(bookOf(LEDGER, TZ), salary, dayNumber(TODAY), dayNumber(TODAY))
          .filter((p) => p.state === 'due')
          .map((p) => dayText(p.dayNumber))
      : []

    it('薪資的每一期 → 到期的是 12/05 那一期', () => {
      expect(due).toEqual(['2026-12-05'])
    })

    it('入帳交出的內容 → 標題寫入帳與規則的名稱，帶戳記，時間是那一期那一天的開始', () => {
      const content = realize(LEDGER, TZ, 'salary', '2026-12-05', TODAY)
      if ('problems' in content) throw new Error('入帳交回問題')
      const d0 = realizeSheetDraft(content, '2026-12-05')
      expect([sheetView(ENV, d0).title, d0.entry.rule, localOf(d0.entry.at, TZ)]).toEqual([
        '入帳：薪資',
        'salary',
        { day: '2026-12-05', time: '00:00' },
      ])
    })
  })

  describe('unitsFor', () => {
    const u = (from: string, to: string): unknown => unitsFor(ENV, { from, to })

    it('從美元活存到餐飲 → 流出的單位是從那一端的預設的單位', () => {
      expect(u('bankUSD', 'food')).toEqual({ unit: 'USD' })
    })

    it('從那一端沒有預設的單位 → 是到那一端的', () => {
      expect(u('salary', 'cashJPY')).toEqual({ unit: 'JPY' })
    })

    it('兩端都沒有預設的單位 → 是歸帳的單位', () => {
      expect(u('food', 'fun')).toEqual({ unit: 'TWD' })
    })

    it('兩端都是持有的科目、單位不同 → 流入的單位是到那一端的', () => {
      expect(u('bankUSD', 'bankA')).toEqual({ toUnit: 'TWD', unit: 'USD' })
    })

    it('兩端都是持有的科目、單位相同 → 沒有流入的單位', () => {
      expect(u('bankA', 'cashTWD')).toEqual({ unit: 'TWD' })
    })
  })

  describe('modeOf', () => {
    it('新的草稿 → 種類是支出，帳戶是支出最常用的那一個', () => {
      const d0 = addSheetDraft(ENV)
      expect([modeOf(ENV, d0), d0.entry.lines[0]]).toEqual([
        'outflow',
        { amount: 0, from: 'bankA', unit: 'TWD' },
      ])
    })
  })

  describe('recentsOf', () => {
    it('支出、收入、轉帳 → 各自用得多的帳戶', () => {
      expect(
        (['outflow', 'inflow', 'transfer'] as const).map((m) => recentsOf(ENV, m).map((n) => n.id)),
      ).toEqual([
        ['bankA', 'cardX', 'cashTWD'],
        ['bankA'],
        ['bankA', 'bankUSD', 'broker', 'friend2'],
      ])
    })
  })

  describe('groupsOf', () => {
    it('分攤到 2026-10 起每個月 → 連著的每一筆是一組', () => {
      const s = run(addSheetDraft(ENV), [
        { node: 'bankA', type: 'from' },
        { node: 'housing', type: 'to' },
        { field: 'amount', index: 0, text: '12000', type: 'type' },
        { first: '2026-10', index: 0, n: 12, type: 'spread' },
      ])
      expect(groupsOf(s.draft.entry.lines)).toEqual([[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]])
    })

    it('隔一個月的、不在 1 號的、標籤不同的 → 各自一組', () => {
      const l = { amount: 1, from: 'a', to: 'b', unit: 'T' }
      expect(
        groupsOf([
          { ...l, on: '2026-10-01' },
          { ...l, on: '2026-12-01' },
          { ...l, on: '2027-01-01', tags: ['x'] },
          { ...l, on: '2027-01-15' },
          l,
        ]),
      ).toEqual([[0], [1], [2], [3], [4]])
    })
  })

  describe('problemPlace', () => {
    it('流入的數字與單位要一起填寫 → 在第一筆明細的流入的數字', () => {
      expect(problemPlace(atLine(1, message('problems.toPair')))).toEqual({
        field: 'toAmount',
        line: 0,
      })
    })

    it('兩端交回同一句的問題 → 照那一筆明細分到從、流入的單位、流入的數字與到', () => {
      const line = {
        amount: 20,
        from: 'ghost',
        to: 'food',
        toAmount: 1.234,
        toUnit: 'USD',
        unit: 'TWD',
      }
      const ls = [line]
      const dec = (code: string): number | undefined => ({ TWD: 0, USD: 2 })[code]
      const node = (id: string): Message =>
        atLine(1, message('problems.itemMissing', { id, kind: message('items.names.node') }))
      const problems = [
        node('ghost'),
        atLine(
          1,
          message('problems.itemMissing', { id: 'USD', kind: message('items.names.unit') }),
        ),
        atLine(1, message('problems.decimalsOver', { decimals: 2, unit: 'USD' })),
        atLine(1, message('problems.decimalsOver', { decimals: 0, unit: 'TWD' })),
        node('food'),
      ]
      expect([
        ...problems.map((p) => problemPlace(p, ls, dec).field),
        problemPlace(atLine(1, message('problems.minorTooBig')), [{ ...line, toAmount: 1e16 }], dec)
          .field,
      ]).toEqual(['from', 'toUnit', 'toAmount', 'amount', 'to', 'toAmount'])
    })

    it('寫入的檢查對交易交回的每一個問題 → 只有多的欄位與不在帳本裡的交易放在整筆', () => {
      const all = examples.examples5.checks
        .filter((c) => c.kind === 'entry')
        .flatMap((c) => {
          const r = written(
            WRITE_LEDGER,
            'entry',
            'body' in c ? c.body : undefined,
            'op' in c ? c.op : undefined,
          )
          return 'problems' in r ? r.problems : []
        })
      expect(all.filter((p) => problemPlace(p).field === 'whole').map(say)).toEqual([
        '不能有這個欄位：color',
        '第 1 筆明細：不能有這個欄位：counted',
        '交易不存在：nope',
      ])
    })
  })

  describe('sheetDraftEvent', () => {
    // 選了活存與餐飲、按 120+35＝、備註午餐、儲存
    const LUNCH = run(addSheetDraft(ENV), [
      { node: 'bankA', type: 'from' },
      { node: 'food', type: 'to' },
      { field: 'amount', type: 'edit' },
      ...keys('120+35'),
      DONE,
      { type: 'note', value: '午餐' },
      { type: 'save' },
    ])

    it('選了活存與餐飲、按 120+35＝、儲存 → 交出新增的動作', () => {
      expect(LUNCH.action).toEqual({
        body: {
          at: NOW,
          lines: [{ amount: 155, from: 'bankA', to: 'food', unit: 'TWD' }],
          note: '午餐',
        },
        kind: 'entry',
        write: 'add',
      })
    })

    it('動作交給寫入的新增 → 沒有問題，帳本多一筆', () => {
      const r = add(LEDGER, 'entry', bodyOf(LUNCH))
      expect('ledger' in r ? r.ledger.entries.length - LEDGER.entries.length : r.problems).toBe(1)
    })

    it('人自己選過單位之後再選科目 → 單位不換掉', () => {
      const s = run(addSheetDraft(ENV), [
        { code: 'USD', field: 'unit', type: 'unit' },
        { node: 'bankA', type: 'from' },
        { node: 'food', type: 'to' },
      ])
      expect(s.draft.entry.lines[0]?.unit).toBe('USD')
    })

    it('到那一端由持有的科目換成來去的理由 → 流入的單位移除', () => {
      const t = run(addSheetDraft(ENV), [
        { node: 'bankUSD', type: 'from' },
        { node: 'bankA', type: 'to' },
        { node: 'food', type: 'to' },
      ])
      expect(t.draft.entry.lines[0]).toEqual({
        amount: 0,
        from: 'bankUSD',
        to: 'food',
        unit: 'USD',
      })
    })

    // 美元活存換到台幣活存，只打了流出的數字
    const EXCHANGE = run(addSheetDraft(ENV), [
      { node: 'bankUSD', type: 'from' },
      { node: 'bankA', type: 'to' },
      { field: 'amount', type: 'edit' },
      ...keys('100'),
      DONE,
      { type: 'save' },
    ])

    // 換匯的寫入交回的問題
    const EXCHANGE_ADDED = add(LEDGER, 'entry', bodyOf(EXCHANGE))
    const EXCHANGE_PROBLEMS = 'problems' in EXCHANGE_ADDED ? EXCHANGE_ADDED.problems : []

    it('換匯只填了流出的數字 → 寫入交回流入的數字與單位要一起填寫', () => {
      expect(EXCHANGE_PROBLEMS.map(say)).toEqual(['第 1 筆明細：流入的數字與單位要一起填寫'])
    })

    it('補上流入的數字再儲存 → 寫入沒有問題', () => {
      const d = sheetDraftEvent(
        EXCHANGE.draft,
        { problems: EXCHANGE_PROBLEMS, type: 'written' },
        ENV,
      ).draft
      const s2 = run(d, [{ field: 'toAmount', type: 'edit' }, ...keys('3250'), { type: 'save' }])
      const r = add(LEDGER, 'entry', bodyOf(s2))
      expect([bodyOf(s2)?.lines[0], 'problems' in r ? r.problems : []]).toEqual([
        { amount: 100, from: 'bankUSD', to: 'bankA', toAmount: 3250, toUnit: 'TWD', unit: 'USD' },
        [],
      ])
    })

    it('打 120+35、12*3-1、7+、1.5+2.25 與算不出來的 → 算出的數字，算不出來的沒有', () => {
      expect(['120+35', '12*3-1', '7+', '1.5+2.25', '10/0', '', '3..2'].map(valueOf)).toEqual([
        155,
        35,
        7,
        3.75,
        undefined,
        undefined,
        undefined,
      ])
    })

    it('1、2、退格、5、×、＝ → 15，去掉結尾的符號，鍵盤收起', () => {
      const s = run(addSheetDraft(ENV), [
        { field: 'amount', type: 'edit' },
        ...keys('12'),
        { key: 'back', type: 'key' },
        ...keys('5*'),
        DONE,
      ])
      expect([
        s.draft.entry.lines[0]?.amount,
        s.draft.typing ?? null,
        s.draft.open ?? null,
      ]).toEqual([15, null, null])
    })

    it('打 12 之後點外面、按完成或 Esc → 數字填好，鍵盤收起', () => {
      const s = run(addSheetDraft(ENV), [
        { field: 'amount', type: 'edit' },
        ...keys('12'),
        { type: 'commit' },
      ])
      expect([
        s.draft.entry.lines[0]?.amount,
        s.draft.typing ?? null,
        s.draft.open ?? null,
      ]).toEqual([12, null, null])
    })

    // 打 10÷0、等於
    const ZERO = run(addSheetDraft(ENV), [{ field: 'amount', type: 'edit' }, ...keys('10/0'), DONE])

    it('10÷0 → 沒有值，字留著、多一個問題、鍵盤開著', () => {
      expect([ZERO.draft.typing, ZERO.draft.problems.map(say), ZERO.draft.open]).toEqual([
        { field: 'amount', text: '10/0' },
        ['第 1 筆明細的算式算不出數字：10/0'],
        'keypad',
      ])
    })

    it('沒有值的時候按儲存 → 不交出動作', () => {
      expect(sheetDraftEvent(ZERO.draft, { type: 'save' }, ENV).action).toBeUndefined()
    })

    it('還在打的字，按儲存 → 先算再交出', () => {
      const c = run(addSheetDraft(ENV), [
        { field: 'amount', type: 'edit' },
        ...keys('99'),
        { key: 'clear', type: 'key' },
        ...keys('8'),
        { type: 'save' },
      ])
      expect(bodyOf(c)?.lines[0]?.amount).toBe(8)
    })

    // 居住 12000 分攤到 2026-10 起每個月
    const RENT = run(addSheetDraft(ENV), [
      { node: 'bankA', type: 'from' },
      { node: 'housing', type: 'to' },
      { field: 'amount', index: 0, text: '12000', type: 'type' },
      { first: '2026-10', index: 0, n: 12, type: 'spread' },
    ])

    it('12000 分攤到 2026-10 起每個月 → 每一筆 1000，歸帳在每個月 1 號', () => {
      const l = RENT.draft.entry.lines
      expect([l.length, [...new Set(l.map((x) => x.amount))], l[0]?.on, l[11]?.on]).toEqual([
        12,
        [1000],
        '2026-10-01',
        '2027-09-01',
      ])
    })

    it('分攤的那一組按合併 → 回到一筆 12000，歸帳的日期是第一筆的', () => {
      expect(sheetDraftEvent(RENT.draft, { type: 'merge' }, ENV).draft.entry.lines).toEqual([
        { amount: 12000, from: 'bankA', on: '2026-10-01', to: 'housing', unit: 'TWD' },
      ])
    })

    it('兩端不同的明細選來合併 → 明細不動，多一個問題', () => {
      const two = run(addSheetDraft(ENV), [
        { node: 'bankA', type: 'from' },
        { node: 'food', type: 'to' },
        { type: 'add' },
        { node: 'fun', type: 'to' },
        { index: 0, type: 'pick' },
        { index: 1, type: 'pick' },
        { type: 'merge' },
      ])
      expect([two.draft.entry.lines.length, two.draft.problems.map(say)]).toEqual([
        2,
        ['要合併的幾筆明細，兩端、單位、標籤要相同'],
      ])
    })

    // 信用卡付餐飲，再新增一筆明細
    const CARD = run(addSheetDraft(ENV), [
      { node: 'cardX', type: 'from' },
      { node: 'food', type: 'to' },
      { type: 'add' },
    ])

    it('新增一筆明細 → 沿用持有的那一端與單位，停在新的那一筆', () => {
      expect([CARD.draft.entry.lines[1], CARD.draft.cur]).toEqual([
        { amount: 0, from: 'cardX', unit: 'TWD' },
        1,
      ])
    })

    it('刪除到剩一筆之後再刪除 → 不能刪除，多一個問題', () => {
      const r = run(CARD.draft, [
        { index: 0, type: 'remove' },
        { index: 0, type: 'remove' },
      ])
      expect([r.draft.entry.lines.length, r.draft.problems.map(say)]).toEqual([
        1,
        ['至少要有一筆明細'],
      ])
    })

    it('活存付餐飲再兩端對調 → 收入', () => {
      const w = run(addSheetDraft(ENV), [
        { node: 'bankA', type: 'from' },
        { node: 'food', type: 'to' },
        { type: 'swap' },
      ])
      const l = w.draft.entry.lines[0]
      expect([l?.from, l?.to, sheetView(ENV, w.draft).kind]).toEqual(['food', 'bankA', '收入'])
    })

    // 薪資那一期入帳的內容與草稿
    const PAY = realize(LEDGER, TZ, 'salary', '2026-12-05', TODAY)
    const PAY_DRAFT = 'problems' in PAY ? addSheetDraft(ENV) : realizeSheetDraft(PAY, '2026-12-05')
    const MOVED = sheetDraftEvent(
      PAY_DRAFT,
      { type: 'at', value: instantOf('2026-12-07', '09:30', TZ) },
      ENV,
    ).draft

    it('入帳的草稿把時間修改到 12/07 → 沒有歸帳的日期的明細補上那一期的日', () => {
      expect(MOVED.entry.lines.map((l) => l.on)).toEqual(
        PAY_DRAFT.entry.lines.map(() => '2026-12-05'),
      )
    })

    it('時間修改回那一天 → 補上的歸帳的日期移除', () => {
      const back = sheetDraftEvent(
        MOVED,
        { type: 'at', value: instantOf('2026-12-05', '21:00', TZ) },
        ENV,
      ).draft
      expect(back.entry.lines.map((l) => l.on ?? null)).toEqual(
        PAY_DRAFT.entry.lines.map(() => null),
      )
    })

    it('12/07 才入帳、儲存之後 → 那一期是已實現', () => {
      const r = add(LEDGER, 'entry', bodyOf(sheetDraftEvent(MOVED, { type: 'save' }, ENV)))
      const rule = LEDGER.rules.find((x) => x.id === 'salary')
      const after =
        'ledger' in r && rule
          ? periodsOf(bookOf(r.ledger, TZ), rule, dayNumber(TODAY), dayNumber(TODAY)).find(
              (p) => dayText(p.dayNumber) === '2026-12-05',
            )?.state
          : undefined
      expect(['problems' in r ? r.problems : [], after]).toEqual([[], 'done'])
    })

    // 帶戳記的交易的修改的草稿
    const STAMPED = LEDGER.entries.find((x) => x.rule)

    it('修改的草稿按複製 → 換成沒有識別的複製的草稿', () => {
      if (!STAMPED) throw new Error('沒有帶戳記的交易')
      expect(
        sheetDraftEvent(editSheetDraft(STAMPED), { type: 'copy' }, ENV).draft.entry.id,
      ).toBeUndefined()
    })

    it('修改的草稿按刪除 → 交出刪除的動作，帳本少一筆', () => {
      if (!STAMPED) throw new Error('沒有帶戳記的交易')
      const x = sheetDraftEvent(editSheetDraft(STAMPED), { type: 'delete' }, ENV).action
      const rr = remove(LEDGER, 'entry', STAMPED.id)
      expect([x, 'ledger' in rr ? rr.ledger.entries.length - LEDGER.entries.length : null]).toEqual(
        [{ id: STAMPED.id, kind: 'entry', write: 'remove' }, -1],
      )
    })

    it('每一種事件交給修改的草稿 → 交進來的草稿沒有被修改', () => {
      const e = LEDGER.entries[1]
      if (!e) throw new Error('沒有交易')
      const d = editSheetDraft(e)
      const frozen = JSON.stringify(d)
      const events: AppEvent[] = [
        { type: 'note', value: 'x' },
        { type: 'add' },
        { node: 'bankA', type: 'from' },
        { first: '2026-10', index: 0, n: 3, type: 'spread' },
        { type: 'merge' },
        { type: 'save' },
        { type: 'tags', value: ['a'] },
        { type: 'on', value: '2026-12-01' },
      ]
      for (const x of events) sheetDraftEvent(d, x, ENV)
      expect(JSON.stringify(d)).toBe(frozen)
    })

    // 新的草稿選了到那一端的餐飲
    const FOOD = sheetDraftEvent(addSheetDraft(ENV), { node: 'food', type: 'to' }, ENV).draft

    it('選了到那一端的餐飲 → 兩端都有了、數字是 0，接著開數字鍵盤', () => {
      expect([FOOD.entry.lines[0], FOOD.open, FOOD.typing]).toEqual([
        { amount: 0, from: 'bankA', to: 'food', unit: 'TWD' },
        'keypad',
        { field: 'amount', text: '' },
      ])
    })

    it('接著按 85＝ → 數字填好，沒有下一步要開的', () => {
      const b = run(FOOD, [...keys('85'), DONE]).draft
      expect([b.entry.lines[0]?.amount, b.open ?? null]).toEqual([85, null])
    })

    it('轉到外幣的帳戶、按完流出的數字 → 流入的單位照那個帳戶，接著開流入的數字的鍵盤', () => {
      const ex = run(addSheetDraft(ENV), [
        { node: 'bankUSD', type: 'to' },
        ...keys('3250'),
        DONE,
      ]).draft
      expect([ex.entry.lines[0], ex.open, ex.typing]).toEqual([
        { amount: 3250, from: 'bankA', to: 'bankUSD', toUnit: 'USD', unit: 'TWD' },
        'keypad',
        { field: 'toAmount', text: '' },
      ])
    })

    it('帳戶還沒選擇時選了分類 → 接著開從那一端的挑選', () => {
      const bare = widgetEnv({ ...LEDGER, entries: [] })
      expect(
        sheetDraftEvent(addSheetDraft(bare), { node: 'food', type: 'to' }, bare).draft.open,
      ).toBe('from')
    })

    it('沒有小數的單位打 12.5、150*0.5 與 1000/3 → 打的時候照打的收，打完照單位四捨五入；一個數字裡的小數點只有一個', () => {
      const draft = run(addSheetDraft(MEALS), typed('12.5'), MEALS).draft
      expect([
        draft.typing?.text,
        firstText(run(addSheetDraft(MEALS), [...typed('12.5'), DONE], MEALS).draft),
        firstText(run(addSheetDraft(MEALS), [...typed('150*0.5'), DONE], MEALS).draft),
        firstText(run(addSheetDraft(MEALS), [...typed('1000/3'), DONE], MEALS).draft),
        keyed('3.14', '1'),
        keyed('2+.', '.'),
        keyed('', '.'),
      ]).toEqual(['12.5', '13', '75', '333', '3.141', '2+.', '0.'])
    })

    it('很大的數字與小數的算式 → 算得準', () => {
      expect([valueOf('123456789012'), valueOf('0.1+0.2'), valueOf('99999999999.99')]).toEqual([
        123456789012, 0.3, 99999999999.99,
      ])
    })
  })

  describe('sheetView', () => {
    it('選了活存與餐飲 → 標題是新增交易、種類是支出，明細的列是餐飲', () => {
      const v = sheetView(
        ENV,
        run(addSheetDraft(ENV), [
          { node: 'bankA', type: 'from' },
          { node: 'food', type: 'to' },
        ]).draft,
      )
      expect([v.title, v.kind, v.rows.map((r) => [r.title, r.note, r.selected])]).toEqual([
        '新增交易',
        '支出',
        [['餐飲', '支出', true]],
      ])
    })

    it('餐飲的徽章有輔色 → 到那一端與明細的列的徽章帶著輔色', () => {
      const red = widgetEnv({
        ...LEDGER,
        nodes: LEDGER.nodes.map((n) =>
          n.id === 'food'
            ? { ...n, badge: { hue: 'orange', main: 'ph:fork-knife', secondary: 'red' } }
            : n,
        ),
      })
      const v = sheetView(
        red,
        run(
          addSheetDraft(red),
          [
            { node: 'bankA', type: 'from' },
            { node: 'food', type: 'to' },
          ],
          red,
        ).draft,
      )
      const to = v.form.find((x) => x.ui === 'end' && x.key === 'to')
      expect([
        to && 'badge' in to ? to.badge?.secondary : null,
        v.rows[0]?.badge?.secondary,
      ]).toEqual(['red', 'red'])
    })

    it('換匯只填了流出的數字、寫入交回問題 → 問題在流入的數字那一欄，別的欄位沒有', () => {
      const s = run(addSheetDraft(ENV), [
        { node: 'bankUSD', type: 'from' },
        { node: 'bankA', type: 'to' },
      ])
      const d = sheetDraftEvent(
        s.draft,
        { problems: [atLine(1, message('problems.toPair'))], type: 'written' },
        ENV,
      ).draft
      expect(
        sheetView(ENV, d)
          .form.filter((f) => 'problem' in f && f.problem)
          .map((f) => [f.key, 'problem' in f ? f.problem : null]),
      ).toEqual([['toAmount', '流入的數字與單位要一起填寫']])
    })

    // 居住 12000 分攤到 2026-10 起每個月畫出來的樣子
    const SPREAD = sheetView(
      ENV,
      run(addSheetDraft(ENV), [
        { node: 'bankA', type: 'from' },
        { node: 'housing', type: 'to' },
        { field: 'amount', index: 0, text: '12000', type: 'type' },
        { first: '2026-10', index: 0, n: 12, type: 'spread' },
      ]).draft,
    )

    it('分攤成每個月的那一組 → 畫成一列，寫由哪一個月起幾期與合計', () => {
      expect(SPREAD.rows.map((r) => [r.title, r.note, r.tail.value])).toEqual([
        ['居住', '支出　2026-10 起 12 期', 12000],
      ])
    })

    it('分攤成每個月的那一組 → 這一組的按鈕是合併', () => {
      expect(
        SPREAD.form.filter((f) => f.key === 'merge' || f.key === 'spread').map((f) => f.key),
      ).toEqual(['merge'])
    })

    it('修改的草稿與新的草稿 → 修改時有複製與刪除，新增時沒有', () => {
      const e = LEDGER.entries.find((x) => x.rule)
      if (!e) throw new Error('沒有帶戳記的交易')
      expect([
        sheetView(ENV, editSheetDraft(e)).actions.map((a) => a.key),
        sheetView(ENV, addSheetDraft(ENV)).actions.map((a) => a.key),
      ]).toEqual([['copy', 'delete', 'save'], ['save']])
    })

    it('新的、兌換的與修改的草稿 → 每一個可以按的節點都有事件', () => {
      const e = LEDGER.entries[1]
      if (!e) throw new Error('沒有交易')
      const drafts = [
        addSheetDraft(ENV),
        run(addSheetDraft(ENV), [
          { node: 'bankUSD', type: 'from' },
          { node: 'bankA', type: 'to' },
          { type: 'open', what: 'from' },
        ]).draft,
        editSheetDraft(e),
      ]
      expect(
        drafts.flatMap((d) => {
          const v = sheetView(ENV, d)
          return [...v.actions, ...v.head, ...v.rows, v.add, ...v.form]
            .filter((n) => !Object.keys(n.on).length)
            .map((n) => ('key' in n ? n.key : n.ui))
        }),
      ).toEqual([])
    })

    it('數字那一條 → 存下來的數字加上千分位，按數字開數字鍵盤，按單位開挑選', () => {
      const bar = amountBar(MEALS, sheetView(MEALS, SPEND))
      expect([
        amounts(SPEND),
        bar[0]?.on,
        bar[0]?.unit.on,
        firstText(run(addSheetDraft(MEALS), [...typed('1234567'), DONE], MEALS).draft),
      ]).toEqual([
        [['amount', '數字', 'TWD', '320', null]],
        { press: { field: 'amount', index: 0, type: 'edit' } },
        { press: { type: 'open', what: 'unit' } },
        '1,234,567',
      ])
    })

    it('數字那一條還沒打與還在打 → 0 與畫面上的算式', () => {
      expect([
        firstText(run(addSheetDraft(MEALS), typed(''), MEALS).draft),
        firstText(run(addSheetDraft(MEALS), typed('120+35*2'), MEALS).draft),
      ]).toEqual(['0', '120＋35×2'])
    })

    // 新的草稿轉到美元活存
    const TRANSFER = sheetDraftEvent(
      addSheetDraft(MEALS),
      { node: 'bankUSD', type: 'to' },
      MEALS,
    ).draft

    it('數字那一條兩邊的單位不同 → 流出與流入各一列', () => {
      expect(
        amounts(
          run(TRANSFER, [{ node: 'bankUSD', type: 'to' }, ...typed('32000'), DONE], MEALS).draft,
        ),
      ).toEqual([
        ['amount', '流出的數字', 'TWD', '32,000', null],
        ['toAmount', '流入的數字', 'USD', '0', null],
      ])
    })

    it('數字那一條只有一列與兌換的兩列 → 一列時名稱不寫，兩列各寫名稱', () => {
      expect([
        amountBar(MEALS, sheetView(MEALS, SPEND)).map((r) => r.quiet ?? false),
        amountBar(MEALS, sheetView(MEALS, TRANSFER)).map((r) => r.quiet ?? false),
      ]).toEqual([[true], [false, false]])
    })

    it('寫入交回小數位數的問題 → 寫在數字那一列', () => {
      const d = sheetDraftEvent(
        SPEND,
        {
          problems: [atLine(1, message('problems.decimalsOver', { decimals: 0, unit: 'TWD' }))],
          type: 'written',
        },
        MEALS,
      ).draft
      expect(amounts(d)[0]?.[4]).toBe('數字的小數位數不能超過單位的小數位數：TWD 是 0 位')
    })

    // 日期那幾格看得到的那幾樣：鍵、名稱、值與淡的
    const cells = (draft: SheetDraft): Array<[string, string, string, boolean | null]> =>
      dateCells(MEALS, sheetView(MEALS, draft)).map((c) => [
        c.key,
        c.label,
        c.value,
        c.faint ?? null,
      ])

    it('日期那幾格 → 日期與時間是當地的，沒有填的歸帳的日期與標籤寫和日期相同與沒有，字是淡的', () => {
      expect(cells(SPEND)).toEqual([
        ['day', '日期', '2026/12/07', null],
        ['time', '時間', '12:00', null],
        ['on', '歸帳的日期', '和日期相同', true],
        ['tags', '標籤', '沒有', true],
      ])
    })

    it('填寫了歸帳的日期與標籤 → 那兩格寫填的，每一格按了開那一樣的挑選', () => {
      const d = run(
        SPEND,
        [
          { type: 'on', value: '2026-12-25' },
          { type: 'tags', value: ['家庭', '報帳'] },
        ],
        MEALS,
      ).draft
      expect([
        cells(d).slice(2),
        dateCells(MEALS, sheetView(MEALS, SPEND)).map((c) =>
          'what' in c.on.press ? c.on.press.what : null,
        ),
      ]).toEqual([
        [
          ['on', '歸帳的日期', '2026/12/25', null],
          ['tags', '標籤', '#家庭 #報帳', null],
        ],
        ['day', 'time', 'on', 'tags'],
      ])
    })

    it('明細的清單只有一筆 → 刪除停用，說明寫從哪裡到哪裡', () => {
      expect(lineList(SPEND)).toEqual([
        [['晚餐', '虛構卡 → 晚餐', 320, true]],
        ['新增一筆明細', '分攤到幾個月', '刪除這一筆明細（停用）'],
      ])
    })

    it('新增一筆交通 → 新的一筆沿用帳戶，目前在新的那一筆，按一列換到那一筆', () => {
      const two = run(SPEND, [{ type: 'add' }, { node: 'traffic', type: 'to' }], MEALS).draft
      expect([lineList(two), linesList(MEALS, sheetView(MEALS, two)).rows[0]?.on]).toEqual([
        [
          [
            ['晚餐', '虛構卡 → 晚餐', 320, null],
            ['交通', '虛構卡 → 交通', 0, true],
          ],
          ['新增一筆明細', '分攤到幾個月', '刪除這一筆明細'],
        ],
        { press: { index: 0, type: 'line' } },
      ])
    })

    it('分攤成每個月 → 畫成一列，數字是合計，動作是合併成一筆', () => {
      expect(
        lineList(
          sheetDraftEvent(SPEND, { first: '2026-12', index: 0, n: 6, type: 'spread' }, MEALS).draft,
        ),
      ).toEqual([
        [['晚餐', '虛構卡 → 晚餐・2026/12 起 6 期', 320, true]],
        ['新增一筆明細', '合併成一筆', '刪除這一筆明細'],
      ])
    })

    it('歸帳在別天的那一筆 → 說明寫歸帳的那一天', () => {
      const d = sheetDraftEvent(SPEND, { type: 'on', value: '2026-12-25' }, MEALS).draft
      expect(lineList(d)[0][0]?.[1]).toBe('虛構卡 → 晚餐・歸帳 2026/12/25')
    })

    it('寫入交回放不到格子旁邊的與放得到的 → 整筆的問題只有放不到的，照交回來的順序', () => {
      const d = sheetDraftEvent(
        SPEND,
        {
          problems: [
            message('problems.stampMissing', { id: 'gym' }),
            message('problems.writeInvalid', { items: '1 個鏡頭' }),
            atLine(1, message('problems.tagRepeated', { tag: '家庭' })),
          ],
          type: 'written',
        },
        MEALS,
      ).draft
      expect([problemLines(sheetView(MEALS, d)), problemLines(sheetView(MEALS, SPEND))]).toEqual([
        ['戳記指到的規則不存在：gym', '寫入之後不合格：1 個鏡頭'],
        [],
      ])
    })
  })
})
