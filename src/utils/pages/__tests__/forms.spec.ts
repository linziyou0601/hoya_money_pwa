/** forms.ts 的測試：記帳單排成一頁、科目、規則、鏡頭、單位、資料源、儲存的地方、入帳時填參數與設定的表單與它們的事件 */

import { describe, expect, it, vi } from 'vitest'

import type {
  AppEvent,
  FormResult,
  LensDraft,
  NodeDraft,
  RealizeDraft,
  RuleDraft,
  SheetDraft,
  UnitDraft,
} from '@/types/app'
import type { Lens } from '@/types/lens'
import type { PageView } from '@/types/page'

import { lensLedger, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { callsOf } from '@/__fixtures__/spec'
import { seen, widgetEnv } from '@/__fixtures__/widgetEnv'
import {
  KEEPER_HEADWEAR,
  KEEPER_OUTFITS,
  KEEPER_PROPS,
  KEEPERS,
  SCREEN,
  STYLES,
} from '@/constants/screen'
import { localOf } from '@/utils/ledger/date'
import { message } from '@/utils/ledger/message'
import { pathLines } from '@/utils/widgets/fields'
import { shortDay } from '@/utils/widgets/shared'
import { add } from '@/utils/write/write'

import {
  addLensDraft,
  addRuleDraft,
  addSourceDraft,
  addUnitDraft,
  editLensDraft,
  editRuleDraft,
  editSourceDraft,
  editUnitDraft,
  fillDraft,
  lensFormBlock,
  lensFormEvent,
  nodeFormBlock,
  nodeFormEvent,
  realizeFormBlock,
  realizeFormEvent,
  ruleFormBlock,
  ruleFormEvent,
  settingsBlock,
  sheetFormBlock,
  sheetFormEvent,
  sourceFormBlock,
  sourceFormEvent,
  storageDraft,
  storageFormBlock,
  storageFormEvent,
  unitFormBlock,
  unitFormEvent,
} from '../forms'
import { addNodeDraft, editNodeDraft } from '../nodeForm'
import { addSheetDraft, editSheetDraft, sheetDraftEvent } from '../sheet'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 新的記帳單 */
const FRESH = addSheetDraft(ENV)

/** 薪資 */
const SALARY = LEDGER.rules.find((r) => r.id === 'salary')

/** 兩杯咖啡 */
const COFFEE = LEDGER.rules.find((r) => r.id === 'coffee')

/** 新的規則 */
const NEW_RULE = addRuleDraft(ENV)

/** 新的鏡頭 */
const NEW_LENS = addLensDraft(ENV)

/** 實作的清單：甲，與要網址、驗證是金鑰的乙 */
const PLUGS = [
  { key: 'a', name: '甲' },
  { auth: 'key' as const, key: 'b', name: '乙', url: true },
]

/** 可以選的法定貨幣 */
const MARKETS = [{ hint: '三個大寫的英文字母', key: 'fiat', name: '法定貨幣' }]

/** 可以選的美國股市 */
const US = [{ hint: '代號，像 AAPL', key: 'us', name: '美國股市' }]

/**
 * 一個值裡照路徑取出的那一個。
 * @param value 任何值
 * @param path 每一層的鍵或第幾個
 * @returns 取到的值，路上沒有時是沒有
 */
function at(value: unknown, ...path: Array<number | string>): unknown {
  return path.reduce<unknown>(
    (x, k) => (typeof x === 'object' && x !== null ? Reflect.get(x, k) : undefined),
    value,
  )
}

/**
 * 一個值是清單時的每一個。
 * @param value 任何值
 * @returns 每一個，其餘的值是空的
 */
function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

/**
 * 一頁裡鍵是那一個的一段。
 * @param page 一頁的屬性
 * @param key 鍵
 * @returns 那一段，沒有時是沒有
 */
function piece(page: PageView, key: string): unknown {
  return page.body.find((x) => x.key === key)
}

/**
 * 一頁的每一段的種類。
 * @param page 一頁的屬性
 * @returns 每一段的 ui
 */
function uis(page: PageView): string[] {
  return page.body.map((x) => x.ui)
}

/**
 * 一串事件交給記帳單的頁面。
 * @param draft 草稿
 * @param events 事件
 * @returns 最後的草稿
 */
function go(draft: SheetDraft, ...events: AppEvent[]): SheetDraft {
  return events.reduce((d, e) => sheetFormEvent(d, e, ENV).draft, draft)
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
 * 一串事件交給一張表單。
 * @param event 那一張表單的事件
 * @param draft 草稿
 * @param events 事件
 * @returns 最後的草稿
 */
function play<D>(event: (d: D, e: AppEvent) => FormResult<D>, draft: D, ...events: AppEvent[]): D {
  return events.reduce((d, e) => event(d, e).draft, draft)
}

/**
 * 科目的表單的一串事件。
 * @param draft 草稿
 * @param events 事件
 * @returns 最後的草稿
 */
function nodeGo(draft: NodeDraft, ...events: AppEvent[]): NodeDraft {
  return play((d, e) => nodeFormEvent(d, e, ENV), draft, ...events)
}

/**
 * 規則的表單的一串事件。
 * @param draft 草稿
 * @param events 事件
 * @returns 最後的草稿
 */
function ruleGo(draft: RuleDraft, ...events: AppEvent[]): RuleDraft {
  return play((d, e) => ruleFormEvent(d, e, ENV), draft, ...events)
}

/**
 * 鏡頭的表單的一串事件。
 * @param draft 草稿
 * @param events 事件
 * @returns 最後的草稿
 */
function lensGo(draft: LensDraft, ...events: AppEvent[]): LensDraft {
  return play((d, e) => lensFormEvent(d, e), draft, ...events)
}

/**
 * 單位的表單的一串事件。
 * @param draft 草稿
 * @param events 事件
 * @returns 最後的草稿
 */
function unitGo(draft: UnitDraft, ...events: AppEvent[]): UnitDraft {
  return play((d, e) => unitFormEvent(d, e, ENV), draft, ...events)
}

/**
 * 鏡頭的表單照草稿裡的鏡頭多改幾個欄位畫成一頁。
 * @param body 改的欄位
 * @returns 一頁的屬性
 */
function lensForm(body: Partial<LensDraft['body']>): PageView {
  return lensFormBlock(ENV, { ...NEW_LENS, body: { ...NEW_LENS.body, ...body } })
}

/**
 * 設定的一頁裡鍵是那一個的一列：每一段的卡裡的每一列。
 * @param page 設定的一頁
 * @param key 鍵
 * @returns 那一列，沒有時是沒有
 */
function setting(page: PageView, key: string): unknown {
  return page.body.flatMap((x) => list(at(x, 'settings'))).find((s) => at(s, 'key') === key)
}

/**
 * 選項寫成名稱，選取的後面加一顆星號，停用的後面寫停用。
 * @param options 選項
 * @returns 每一個選項的字
 */
function named(options: unknown): string[] {
  return list(options).map(
    (o) =>
      `${String(at(o, 'name'))}${at(o, 'selected') ? '＊' : ''}${at(o, 'disabled') ? '（停用）' : ''}`,
  )
}

describe('forms.ts', () => {
  describe('sheetFormBlock', () => {
    // 新的記帳單排成的一頁
    const B0 = sheetFormBlock(ENV, FRESH)

    it('新的草稿 → 範本一排、表頭、加入明細、從與到、歸帳的日期與標籤與分攤、關聯的規則，儲存是打勾的圖示', () => {
      const head = at(piece(B0, 'head'), 'head')
      expect([
        B0.name,
        B0.lead,
        B0.actions.map((a) => [a.key, a.icon, a.iconOnly]),
        uis(B0),
        [
          at(head, 'name'),
          list(at(head, 'when')).map((w) => at(w, 'key')),
          at(head, 'note', 'name'),
          at(head, 'on'),
        ],
        list(at(piece(B0, 'add'), 'actions')).map((a) => [at(a, 'name'), at(a, 'icon')]),
        list(at(piece(B0, 'ends'), 'rows')).map((r) => at(r, 'key')),
        list(at(piece(B0, 'more'), 'rows')).map((r) => [
          at(r, 'key'),
          at(r, 'name'),
          at(r, 'value'),
        ]),
        B0.pop ?? null,
      ]).toEqual([
        '新增交易',
        'close',
        [['save', 'ph:check', true]],
        ['chips', 'entry-head', 'buttons', 'end-rows', 'card', 'card'],
        ['總金額', ['day', 'time'], '備註', undefined],
        [['明細', 'ph:plus']],
        ['from', 'to'],
        [
          ['on', '歸帳的日期', '和日期相同'],
          ['tags', '標籤', '沒有'],
          ['spread', '分攤', '不分攤'],
        ],
        null,
      ])
    })

    it('新增交易 → 最上面一排是每一條沒有週期的規則，按了有參數的兩杯咖啡交出套用的動作', () => {
      const items = list(at(piece(B0, 'templates'), 'items'))
      const press = at(items[0], 'on', 'press')
      const e: AppEvent = { id: 'coffee', type: 'template' }
      expect([
        items.map((x) => at(x, 'name')),
        press,
        sheetFormEvent(FRESH, e, ENV).action,
      ]).toEqual([['兩杯咖啡'], e, { day: '2026-12-07', rule: 'coffee', type: 'apply' }])
    })

    it('選從哪裡來 → 整塊換成一棵樹的挑選，帳戶在前、兩邊的科目都列，按一列填進那一端，按返回回到表單', () => {
      const pick = sheetFormBlock(ENV, go(FRESH, { type: 'open', what: 'from' }))
      const items = list(at(piece(pick, 'search'), 'list', 'items'))
      const first = String(at(items[0], 'key'))
      const card = items.find((it) => at(it, 'key') === 'cardX')
      expect([
        pick.name,
        pick.lead,
        uis(pick),
        ENV.book.isHeld(first),
        items.some((it) => !ENV.book.isHeld(String(at(it, 'key')))),
        at(items[0], 'on', 'press'),
        at(card, 'on', 'press'),
        at(card, 'depth'),
        sheetFormBlock(ENV, go(FRESH, { type: 'open', what: 'from' }, { type: 'back' })).name,
      ]).toEqual([
        '錢從哪裡來',
        'back',
        ['search'],
        true,
        true,
        { index: 0, node: first, type: 'from' },
        { index: 0, node: 'cardX', type: 'from' },
        2,
        '新增交易',
      ])
    })

    it('選了餐飲接著打 120+35*2 → 鍵盤彈出對著數字，上面一列是單位，寫畫面上的算式與算出來的數字，點外面把算式算完', () => {
      const p = sheetFormBlock(
        ENV,
        go(FRESH, { index: 0, node: 'food', type: 'to' }, ...keys('120+35*2')),
      ).pop
      const unit = at(p, 'body', 0, 'rows', 0)
      const pad = at(p, 'body', 1)
      expect([
        p?.key,
        p?.name,
        p?.anchor,
        p?.dismiss,
        [at(unit, 'name'), at(unit, 'value'), at(unit, 'on', 'press')],
        at(pad, 'ui'),
        list(at(pad, 'pad', 'view'))
          .filter((v) => at(v, 'k') !== 'caret')
          .map((v) => at(v, 'text'))
          .join(''),
        at(pad, 'pad', 'value'),
        at(pad, 'pad', 'unit'),
      ]).toEqual([
        'keypad',
        '數字',
        'amount',
        { type: 'commit' },
        ['單位', 'TWD', { type: 'open', what: 'unit' }],
        'keypad',
        '120＋35×2',
        '190',
        'TWD',
      ])
    })

    it('月曆選了 12/01 → 時間照原來的，月曆收起；開著時對著日期、點外面返回', () => {
      const moved = go(
        FRESH,
        { type: 'open', what: 'day' },
        { field: 'at', type: 'day', value: '2026-12-01' },
      )
      const p = sheetFormBlock(ENV, go(FRESH, { type: 'open', what: 'day' })).pop
      expect([
        localOf(moved.entry.at, TZ),
        moved.open ?? null,
        [p?.anchor, p?.body.map((x) => x.ui), p?.dismiss],
      ]).toEqual([
        { day: '2026-12-01', time: '12:00' },
        null,
        ['day', ['calendar'], { type: 'back' }],
      ])
    })

    it('時間的選擇器 → 點與分各一個滾輪，中間是冒號，現在的那一格選取，停在一格換成那個時間', () => {
      const clock = sheetFormBlock(ENV, go(FRESH, { type: 'open', what: 'time' })).pop
      const [hour, minute] = list(at(clock, 'body', 0, 'columns'))
      const selected = (c: unknown): unknown =>
        at(
          list(at(c, 'options')).find((o) => at(o, 'selected')),
          'name',
        )
      expect([
        clock?.anchor,
        clock?.body.map((x) => x.ui),
        at(clock, 'body', 0, 'joint'),
        [at(hour, 'name'), at(minute, 'name')],
        list(at(hour, 'options')).length,
        selected(hour),
        at(hour, 'options', 9, 'on', 'press'),
        list(at(minute, 'options')).length,
        selected(minute),
        at(minute, 'options', 32, 'on', 'press'),
      ]).toEqual([
        'time',
        ['wheels'],
        ':',
        ['點', '分'],
        24,
        '12',
        { type: 'time', value: '09:00' },
        60,
        '00',
        { type: 'time', value: '12:32' },
      ])
    })

    // 餐飲 320 之後再加一筆明細
    const TWO = sheetFormBlock(
      ENV,
      go(
        FRESH,
        { index: 0, node: 'food', type: 'to' },
        ...keys('320'),
        { key: '=', type: 'key' },
        { type: 'add' },
      ),
    )

    it('多一筆明細 → 表頭寫幾筆的總金額，明細清單在卡裡，標題寫第幾筆，還沒選的那一端沒有數字，最下面刪除這一筆', () => {
      expect(
        seen([
          uis(TWO),
          at(piece(TWO, 'head'), 'head', 'name'),
          at(piece(TWO, 'lines'), 'card'),
          list(at(piece(TWO, 'lines'), 'rows')).length,
          at(piece(TWO, 'lineHead'), 'name'),
          list(at(piece(TWO, 'ends'), 'rows')).map((r) => [
            at(r, 'key'),
            at(r, 'amount', 'text') ?? null,
            at(r, 'unit', 'name') ?? null,
            at(r, 'amount', 'on', 'press') ?? null,
          ]),
          at(piece(TWO, 'more'), 'rows', 0, 'key'),
          list(at(piece(TWO, 'remove'), 'actions')).map((a) => [
            at(a, 'name'),
            at(a, 'icon'),
            at(a, 'kind'),
          ]),
        ]),
      ).toEqual([
        [
          'chips',
          'entry-head',
          'list',
          'buttons',
          'heading',
          'end-rows',
          'card',
          'buttons',
          'card',
        ],
        '2 筆明細的總金額',
        true,
        2,
        '第 2 筆',
        [
          ['from', '0', 'TWD', { field: 'amount', index: 1, type: 'edit' }],
          ['to', null, null, null],
        ],
        'on',
        [['明細', 'ph:trash', 'danger']],
      ])
    })

    it('美元帳戶付晚餐、餐飲記台幣 → 同一個幣別時連動，換了到那一端的幣別接著開流入的數字，之後兩端各打各的', () => {
      const usd = go(
        FRESH,
        { index: 0, node: 'bankUSD', type: 'from' },
        { index: 0, node: 'food', type: 'to' },
        ...keys('20'),
        { key: '=', type: 'key' },
      )
      const paid = go(usd, { code: 'TWD', field: 'toUnit', index: 0, type: 'unit' })
      const done = go(paid, ...keys('636'), { key: '=', type: 'key' })
      const ends = (d: SheetDraft, more: boolean): unknown[] =>
        list(at(piece(sheetFormBlock(ENV, d), 'ends'), 'rows')).map((r) => [
          at(r, 'key'),
          seen(at(r, 'amount', 'text')),
          at(r, 'unit', 'name'),
          at(r, 'amount', 'on', 'press', 'field'),
          ...(more ? [at(r, 'unit', 'on', 'press')] : []),
        ])
      const l = done.entry.lines[0]
      expect([
        ends(usd, true),
        [paid.open, paid.typing?.field],
        ends(done, false),
        [l?.amount, l?.unit, l?.toAmount, l?.toUnit],
      ]).toEqual([
        [
          ['from', '20.00', 'USD', 'amount', { type: 'open', what: 'unit' }],
          ['to', '20.00', 'USD', 'amount', { type: 'open', what: 'toUnit' }],
        ],
        ['keypad', 'toAmount'],
        [
          ['from', '20.00', 'USD', 'amount'],
          ['to', '636', 'TWD', 'toAmount'],
        ],
        [20, 'USD', 636, 'TWD'],
      ])
    })

    // 美元活存 340 換台幣活存 10540
    const EXCHANGE = sheetFormBlock(
      ENV,
      go(
        FRESH,
        { index: 0, node: 'bankUSD', type: 'from' },
        { index: 0, node: 'bankA', type: 'to' },
        ...keys('340'),
        { key: '=', type: 'key' },
        ...keys('10540'),
        { key: '=', type: 'key' },
      ),
    )

    it('帳戶之間的兌換 → 各寫自己的數字與幣別，表頭的總金額只顯示寫流出的，下面一句寫換成多少', () => {
      const head = at(piece(EXCHANGE, 'head'), 'head')
      expect(
        seen([
          list(at(piece(EXCHANGE, 'ends'), 'rows')).map((r) => [
            at(r, 'key'),
            at(r, 'amount', 'text'),
            at(r, 'unit', 'name'),
            at(r, 'amount', 'on', 'press', 'field'),
          ]),
          [
            at(head, 'total', 'value'),
            at(head, 'total', 'unit'),
            at(head, 'sub') ?? null,
            at(head, 'on') !== undefined,
          ],
        ]),
      ).toEqual([
        [
          ['from', '340.00', 'USD', 'amount'],
          ['to', '10,540', 'TWD', 'toAmount'],
        ],
        [340, 'USD', '換成 10,540 TWD', false],
      ])
    })

    it('兩端都是帳戶 → 沒有歸帳的日期那一列', () => {
      expect(list(at(piece(EXCHANGE, 'more'), 'rows')).map((r) => at(r, 'key'))).toEqual([
        'tags',
        'spread',
      ])
    })

    it('分攤選五期、第一期 2027 年 2 月 → 滑桿、年與月的滾輪，按了換成那幾期', () => {
      const sp = [
        { node: 'bankA', type: 'from' },
        { node: 'housing', type: 'to' },
        { field: 'amount', index: 0, text: '1200', type: 'type' },
        { type: 'open', what: 'spread' },
        { field: 'n', type: 'plan', value: 5 },
        { field: 'first', type: 'plan', value: '2027-02' },
      ] satisfies AppEvent[]
      const d = sp.reduce<SheetDraft>((x, e) => sheetDraftEvent(x, e, ENV).draft, FRESH)
      const pop = sheetFormBlock(ENV, d).pop
      const button = at(
        pop?.body.find((x) => x.key === 'spreadGo'),
        'actions',
        0,
      )
      const press = at(button, 'on', 'press')
      const spread =
        typeof press === 'object' && press !== null && 'type' in press && press.type === 'spread'
          ? sheetDraftEvent(d, { first: '2027-02', index: 0, n: 5, type: 'spread' }, ENV).draft
          : d
      expect([
        pop?.body.map((x) => x.ui),
        at(button, 'name'),
        press,
        [spread.entry.lines.length, spread.entry.lines.map((l) => l.on)],
      ]).toEqual([
        ['slider', 'wheels', 'buttons'],
        '由 2027 年 2 月起分攤成 5 個月',
        { first: '2027-02', index: 0, n: 5, type: 'spread' },
        [5, ['2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01', '2027-06-01']],
      ])
    })

    it('關聯的規則 → 整筆的一列，按了列出每一條規則，選一條是補記那一條的一期，不關聯是斷開', () => {
      const st = go(
        FRESH,
        { node: 'bankA', type: 'from' },
        { node: 'food', type: 'to' },
        { type: 'open', what: 'rule' },
      )
      const pop = sheetFormBlock(ENV, st).pop
      const sub = list(at(pop, 'body', 0, 'list', 'items')).find((x) => at(x, 'key') === 'sub')
      const on = sheetDraftEvent(st, { type: 'stamp', value: 'sub' }, ENV).draft
      const off = sheetDraftEvent(on, { type: 'stamp', value: null }, ENV).draft
      expect([
        at(piece(sheetFormBlock(ENV, st), 'whole'), 'rows', 0, 'value'),
        pop?.name,
        at(sub, 'on', 'press'),
        on.entry.rule,
        at(piece(sheetFormBlock(ENV, on), 'whole'), 'rows', 0, 'value'),
        at(pop, 'body', 1, 'actions', 0, 'on', 'press'),
        'rule' in off.entry,
      ]).toEqual([
        '沒有',
        '關聯的規則',
        { type: 'stamp', value: 'sub' },
        'sub',
        '串流訂閱',
        { type: 'stamp', value: null },
        false,
      ])
    })

    it('從與到的兩行 → 只有最上層時寫名稱，層少時上一行是最上層，層多時上一行多中間的層', () => {
      const lunch = add(LEDGER, 'node', { id: 'lunch', name: '午餐', up: 'food' })
      const deep = add('ledger' in lunch ? lunch.ledger : LEDGER, 'node', {
        id: 'bento',
        name: '便當',
        up: 'lunch',
      })
      const book = widgetEnv('ledger' in deep ? deep.ledger : LEDGER).book
      expect([
        list(
          at(
            piece(sheetFormBlock(ENV, go(FRESH, { index: 0, node: 'food', type: 'to' })), 'ends'),
            'rows',
          ),
        ).map((r) => [at(r, 'top'), at(r, 'main')]),
        pathLines(ENV.book, 'food'),
        pathLines(ENV.book, 'cardX'),
        pathLines(book, 'bento'),
        pathLines(ENV.book, 'expense'),
      ]).toEqual([
        [
          ['從・資產', '銀行 - 虛構銀行活存'],
          ['到・支出', '餐飲'],
        ],
        ['支出', '餐飲'],
        ['負債', '信用卡 - 虛構卡'],
        ['支出 › 餐飲', '午餐 - 便當'],
        [null, '支出'],
      ])
    })

    it('修改既有的交易與寫入交回戳記的問題 → 多複製與刪除，放不到格子旁邊的問題在最上面', () => {
      const e5 = LEDGER.entries.find((e) => e.id === 'e5')
      if (!e5) throw new Error('沒有 e5')
      const b = sheetFormBlock(
        ENV,
        go(FRESH, { problems: [message('problems.stampMissing', { id: 'gym' })], type: 'written' }),
      )
      expect([
        sheetFormBlock(ENV, editSheetDraft(e5)).actions.map((a) => a.key),
        [uis(b)[0], at(piece(b, 'problems'), 'lines')],
      ]).toEqual([
        ['copy', 'delete', 'save'],
        ['problems', ['戳記指到的規則不存在：gym']],
      ])
    })
  })

  describe('sheetFormEvent', () => {
    it('打 09:30 與打 9、歸帳的日期 → 寫法對的才換，歸帳的日期填進目前這一筆', () => {
      expect([
        localOf(go(FRESH, { type: 'time', value: '09:30' }).entry.at, TZ).time,
        localOf(go(FRESH, { type: 'time', value: '9' }).entry.at, TZ).time,
        go(FRESH, { field: 'on', type: 'day', value: '2026-12-25' }).entry.lines[0]?.on,
      ]).toEqual(['09:30', '12:00', '2026-12-25'])
    })

    it('按了沒有參數的一杯茶 → 照核心的範本填好這一筆，帶範本的戳記，備註是範本的名稱，時間是現在', () => {
      const plain = widgetEnv({
        ...LEDGER,
        rules: [
          ...LEDGER.rules,
          {
            id: 'tea',
            name: '一杯茶',
            phases: [
              {
                lines: [{ amount: 60, from: 'cardX', to: 'food', unit: 'TWD' }],
                since: '2026-01-01',
              },
            ],
          },
        ],
      })
      const filled = sheetFormEvent(
        addSheetDraft(plain),
        { id: 'tea', type: 'template' },
        plain,
      ).draft
      expect([
        filled.entry.note,
        filled.entry.rule,
        filled.entry.lines,
        filled.entry.at === plain.now,
      ]).toEqual(['一杯茶', 'tea', [{ amount: 60, from: 'cardX', to: 'food', unit: 'TWD' }], true])
    })
  })

  describe('nodeFormBlock', () => {
    // 在銀行底下新增的科目
    const NB = nodeFormBlock(ENV, addNodeDraft('bankG'))

    it('在銀行底下新增 → 由上到下的每一段，新增的是帳戶、分類停用，計入比例的滑桿寫上層的比例', () => {
      const worth = piece(NB, 'worth')
      expect([
        NB.name,
        NB.body.map((x) => x.key),
        at(piece(NB, 'face'), 'rows', 0, 'value'),
        named(at(piece(NB, 'kind'), 'options')),
        ['ui', 'value', 'min', 'max', 'step', 'note'].map((k) => at(worth, k)),
      ]).toEqual([
        '新增科目',
        ['face', 'name', 'up', 'kind', 'worth', 'badge', 'advanced'],
        '帳戶',
        ['帳戶＊', '分類（停用）'],
        ['slider', 1, 0, 1, 0.1, '沿用上層：1，改了之後是自己的'],
      ])
    })

    it('最上層新增與改過比例 → 最上層是分類沒有滑桿，按帳戶變成比例 1，改過的多一顆改回沿用上層', () => {
      const top = nodeFormBlock(ENV, addNodeDraft(null))
      const press = at(piece(top, 'kind'), 'options', 0, 'on', 'press')
      const held =
        typeof press === 'object' && press !== null
          ? nodeGo(addNodeDraft(null), { field: 'worth', type: 'set', value: 1 })
          : addNodeDraft(null)
      const half = nodeGo(addNodeDraft('bankG'), { field: 'worth', type: 'set', value: 0.5 })
      const hb = nodeFormBlock(ENV, half)
      expect([
        named(at(piece(top, 'kind'), 'options')),
        top.body.some((x) => x.key === 'worth'),
        press,
        held.body.worth,
        at(piece(hb, 'worth'), 'value'),
        list(at(piece(hb, 'worthBack'), 'actions')).map((a) => [
          at(a, 'name'),
          at(a, 'on', 'press'),
        ]),
        'worth' in nodeGo(half, { field: 'worth', type: 'inherit' }).body,
      ]).toEqual([
        ['帳戶', '分類＊'],
        false,
        { field: 'worth', type: 'set', value: 1 },
        1,
        0.5,
        [['改回沿用上層：1', { field: 'worth', type: 'inherit' }]],
        false,
      ])
    })

    it('少了名稱與選上層 → 問題寫在名稱那一格寫這一欄必須填寫，選上層那一頁沒有自己', () => {
      const food = LEDGER.nodes.find((n) => n.id === 'food')
      if (!food) throw new Error('沒有餐飲')
      const missing = nodeGo(addNodeDraft('bankG'), {
        problems: [message('problems.fieldMissing', { key: 'name' })],
        type: 'written',
      })
      const up = nodeFormBlock(ENV, nodeGo(editNodeDraft(food), { type: 'open', what: 'up' }))
      expect([
        at(piece(nodeFormBlock(ENV, missing), 'name'), 'problem'),
        list(at(piece(up, 'search'), 'list', 'items')).some((it) => at(it, 'key') === 'food'),
      ]).toEqual(['這一欄必須填寫', false])
    })

    it('徽章 → 一欄寫沿用上層或預設，按了開選擇徽章，往下開選圖示，選了圖示或返回回到選擇徽章，再返回回到表單', () => {
      const d1 = nodeGo(addNodeDraft('bankG'), { type: 'open', what: 'badge' })
      const d2 = nodeGo(d1, { type: 'open', what: 'icon' })
      const d3 = nodeGo(d2, { part: 'main', type: 'badge', value: 'ph:bank' })
      const be = widgetEnv({
        ...LEDGER,
        nodes: LEDGER.nodes.map((n) =>
          n.id === 'bankG' ? { ...n, badge: { hue: 'sky', main: 'ph:bank' } } : n,
        ),
      })
      const x = piece(NB, 'badge')
      const value = (d: NodeDraft, env = be): string =>
        String(at(piece(nodeFormBlock(env, d), 'badge'), 'value'))
      expect([
        [
          at(x, 'ui'),
          at(x, 'name'),
          value(addNodeDraft('bankG')).startsWith('沿用上層：'),
          String(at(x, 'value')).startsWith('預設：'),
          String(at(piece(ruleFormBlock(ENV, NEW_RULE), 'badge'), 'value')).startsWith('預設：'),
          at(x, 'face') !== undefined,
          at(x, 'on', 'press'),
        ],
        [nodeFormBlock(ENV, d1).name, nodeFormBlock(ENV, d1).body[0]?.ui],
        nodeFormBlock(ENV, d2).name,
        [d3.open, d3.body.badge?.main],
        nodeGo(d2, { type: 'back' }).open,
        nodeGo(d3, { type: 'back' }).open,
        value(nodeGo(d3, { type: 'back' }), ENV).startsWith('沿用上層：'),
        nodeGo(d1, { field: 'badge', type: 'inherit' }).open,
      ]).toEqual([
        ['press', '徽章', true, true, true, true, { type: 'open', what: 'badge' }],
        ['選擇徽章', 'badge'],
        '選擇圖示',
        ['badge', 'ph:bank'],
        'badge',
        undefined,
        false,
        'badge',
      ])
    })
  })

  describe('nodeFormEvent', () => {
    it('進階 → 預設的單位、封存、備註收在進階，一開始收起，按了展開，填了幾個寫在旁邊，備註有問題時一定展開', () => {
      const adv = (d: NodeDraft): unknown => piece(nodeFormBlock(ENV, d), 'advanced')
      const opened = nodeGo(addNodeDraft('bankG'), { id: 'advanced', type: 'fold' })
      const food = LEDGER.nodes.find((n) => n.id === 'food')
      if (!food) throw new Error('沒有餐飲')
      const g = adv(addNodeDraft('bankG'))
      expect([
        [
          at(g, 'ui'),
          at(g, 'name'),
          at(g, 'open'),
          at(g, 'count'),
          at(g, 'fields') !== undefined,
          at(g, 'on', 'press'),
        ],
        list(at(adv(opened), 'fields')).map((f) => at(f, 'key')),
        at(adv(nodeGo(opened, { id: 'advanced', type: 'fold' })), 'open'),
        [
          at(adv(editNodeDraft({ ...food, hidden: true, note: '外食' })), 'open'),
          at(adv(editNodeDraft({ ...food, hidden: true, note: '外食' })), 'count'),
        ],
        at(
          adv(
            nodeGo(addNodeDraft('bankG'), {
              problems: [message('problems.noteText')],
              type: 'written',
            }),
          ),
          'open',
        ),
      ]).toEqual([
        ['group', '進階', false, undefined, false, { id: 'advanced', type: 'fold' }],
        ['unit', 'hidden', 'note'],
        false,
        [false, 2],
        true,
      ])
    })
  })

  describe('addRuleDraft', () => {
    it('31 號建立的新規則 → 每個月 31 號，沒有那一天的月份取月底', () => {
      expect(addRuleDraft({ ...ENV, today: '2026-12-31' }).body.phases[0]?.rrule).toBe(
        'FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1',
      )
    })

    it('新的規則 → 每個月今天這一號，數字打數字存數字、打別的存算式，儲存交出新增規則', () => {
      const action = ruleFormEvent(NEW_RULE, { type: 'save' }, ENV).action
      expect([
        NEW_RULE.body.phases[0]?.rrule,
        ruleGo(NEW_RULE, { type: 'amount', value: '1200' }).body.phases[0]?.lines[0]?.amount,
        ruleGo(NEW_RULE, { type: 'amount', value: 'base * 0.3' }).body.phases[0]?.lines[0]?.amount,
        action && 'kind' in action && 'write' in action ? [action.write, action.kind] : null,
      ]).toEqual(['FREQ=MONTHLY;BYMONTHDAY=7', 1200, 'base * 0.3', ['add', 'rule']])
    })
  })

  describe('editRuleDraft', () => {
    it('薪資 → 修改的草稿記著一開始有幾個階段', () => {
      if (!SALARY) throw new Error('沒有薪資')
      expect([editRuleDraft(SALARY).existing, editRuleDraft(SALARY).phasesAt]).toEqual([
        true,
        SALARY.phases.length,
      ])
    })
  })

  describe('ruleFormEvent', () => {
    // 加一個單價的參數、打開數字的新規則
    const typing = (...events: AppEvent[]): RuleDraft =>
      ruleGo(
        NEW_RULE,
        { type: 'addVar', value: '單價' },
        { type: 'open', what: 'amount' },
        ...events,
      )

    it('新增參數、選較大的、放進參數乘以 2、下一格打 30、按等於 → 存成算式、鍵盤收起，刪除參數之後沒有參數', () => {
      const typed = typing(
        { key: 'fn', type: 'key' },
        { name: 'max', type: 'fn' },
        { text: '單價', type: 'token' },
        ...keys('*2'),
        { key: 'next', type: 'key' },
        ...keys('30='),
      )
      expect([
        typed.body.phases[0]?.vars,
        typed.body.phases[0]?.lines[0]?.amount,
        typed.open ?? null,
        ruleGo(typed, { name: '單價', type: 'removeVar' }).body.phases[0]?.vars ?? null,
      ]).toEqual([['單價'], 'max(單價*2,30)', null, null])
    })

    it('打 150.5 按等於 → 存成照單位四捨五入的數字；打 150*0.5 → 倍數的小數照打的收，存成算式', () => {
      const amount = (text: string): unknown =>
        ruleGo(NEW_RULE, { type: 'open', what: 'amount' }, ...keys(`${text}=`)).body.phases[0]
          ?.lines[0]?.amount
      expect([amount('150.5'), amount('150*0.5')]).toEqual([151, '150*0.5'])
    })

    it('選了分期每期 → 每一個參數一格寫要填什麼，游標在第一格，下一格到第二格，第一格的開頭按刪除時整個函式刪除', () => {
      const slots = (d: RuleDraft): unknown => {
        const call = list(at(ruleFormBlock(ENV, d).pop, 'body', 1, 'pad', 'view')).find(
          (p) => at(p, 'k') === 'call',
        )
        return list(at(call, 'args')).map((a) => [
          at(a, 'hint'),
          at(a, 'active') ?? false,
          list(at(a, 'parts')).filter((p) => at(p, 'k') !== 'caret').length,
        ])
      }
      expect([
        slots(typing({ name: 'pmt', type: 'fn' })),
        slots(typing({ name: 'pmt', type: 'fn' }, { key: 'next', type: 'key' })),
        typing({ name: 'pmt', type: 'fn' }, { key: 'back', type: 'key' }).typing,
      ]).toEqual([
        [
          ['本金', true, 0],
          ['每一期的利率', false, 0],
          ['期數', false, 0],
        ],
        [
          ['本金', false, 0],
          ['每一期的利率', true, 0],
          ['期數', false, 0],
        ],
        { cursor: 0, text: '' },
      ])
    })

    it('薪資的每一個階段 → 一個選項，一開始修改最後一個，選第一個改的是第一個，新的階段由今天起可以刪除，原本的不能刪', () => {
      if (!SALARY) throw new Error('沒有薪資')
      const sal0 = editRuleDraft(SALARY)
      const opts = (d: RuleDraft): unknown => piece(ruleFormBlock(ENV, d), 'phase')
      const added = ruleGo(sal0, { type: 'newPhase' })
      const first = ruleGo(
        sal0,
        { index: 0, type: 'pickPhase' },
        { type: 'amount', value: '50000' },
      )
      expect([
        named(at(opts(sal0), 'options')),
        first.body.phases.map((p) => p.lines[0]?.amount),
        [named(at(opts(added), 'options')).at(-1), at(opts(added), 'note')],
        added.body.phases.at(-1)?.since,
        ruleGo(added, { type: 'removePhase' }).body.phases.length,
        ruleGo(sal0, { type: 'removePhase' }).body.phases.length,
        ruleFormBlock(ENV, NEW_RULE).body.some((x) => x.key === 'phase'),
      ]).toEqual([
        SALARY.phases.map(
          (p, i, all) =>
            `${shortDay(p.since, TODAY)} 起${p.rrule ? '' : '・暫停'}${i === all.length - 1 ? '＊' : ''}`,
        ),
        [50000, ...SALARY.phases.slice(1).map((p) => p.lines[0]?.amount)],
        [`${shortDay(TODAY, TODAY)} 起＊`, '新的階段：起日以前的每一期照原本的階段'],
        TODAY,
        SALARY.phases.length,
        SALARY.phases.length,
        false,
      ])
    })

    it('薪資加新的階段打 65000 → 過去的階段留著，修改的是選取的新的那一個', () => {
      if (!SALARY) throw new Error('沒有薪資')
      const phased = ruleGo(
        editRuleDraft(SALARY),
        { type: 'newPhase' },
        { type: 'amount', value: '65000' },
      )
      expect([
        phased.body.phases.map((p) => [p.since, p.lines[0]?.amount]),
        list(at(piece(ruleFormBlock(ENV, phased), 'phase'), 'options')).findIndex((o) =>
          at(o, 'selected'),
        ),
      ]).toEqual([
        [
          ['2026-10-05', 60000],
          [TODAY, 65000],
        ],
        1,
      ])
    })
  })

  describe('ruleFormBlock', () => {
    // 修改兩杯咖啡、打開數字的鍵盤
    const COF = COFFEE ? ruleGo(editRuleDraft(COFFEE), { type: 'open', what: 'amount' }) : NEW_RULE

    it('兩杯咖啡打算式 → 參數是參數的籤、游標在最後面，上面一排參數的籤，多的一列是函式、括號、下一格與全部參數，寫入帳時填哪幾個', () => {
      const pad = at(ruleFormBlock(ENV, COF).pop, 'body', 1, 'pad')
      expect([
        list(at(pad, 'view')).map((p) =>
          at(p, 'k') === 'var'
            ? `<${String(at(p, 'name'))}>`
            : at(p, 'k') === 'caret'
              ? '|'
              : at(p, 'text'),
        ),
        list(at(pad, 'vars')).map((v) => at(v, 'name')),
        list(at(pad, 'extra')).map((x) => at(x, 'key')),
        at(pad, 'trial'),
      ]).toEqual([
        ['<price>', '×', '<qty>', '|'],
        ['price', 'qty'],
        ['fn', '(', ')', 'next', 'vars'],
        '入帳時填 price、qty 之後算',
      ])
    })

    it('函式的清單與全部參數 → 短名稱與核心的說明；參數與這一期的天數', () => {
      const fns = ruleFormBlock(ENV, ruleGo(COF, { key: 'fn', type: 'key' })).pop
      expect([
        [
          fns?.name,
          list(at(fns, 'body', 0, 'list', 'items'))
            .slice(0, 2)
            .map((x) => [at(x, 'name'), at(x, 'note') ?? null]),
        ],
        list(
          at(
            ruleFormBlock(ENV, ruleGo(COF, { key: 'vars', type: 'key' })).pop,
            'body',
            0,
            'list',
            'items',
          ),
        ).map((x) => at(x, 'name')),
      ]).toEqual([
        [
          '選一個函式',
          [
            ['絕對值', null],
            ['四捨五入', '四捨五入到整數'],
          ],
        ],
        ['price', 'qty', '這一期的天數'],
      ])
    })

    it('只有一筆明細與多加一筆 → 一筆時不列出、沒有刪除，加了之後列出每一筆、在新的那一筆、刪除和加入明細同一種', () => {
      const b = ruleFormBlock(ENV, NEW_RULE)
      const two = ruleGo(NEW_RULE, { type: 'addLine' })
      const b2 = ruleFormBlock(ENV, two)
      expect([
        [
          b.body.some((x) => x.key === 'lines'),
          list(at(piece(b, 'add'), 'actions')).map((a) => [
            at(a, 'key'),
            at(a, 'name'),
            at(a, 'icon'),
          ]),
          b.body.some((x) => x.key === 'remove'),
        ],
        [
          two.cur,
          list(at(piece(b2, 'lines'), 'rows')).length,
          list(at(piece(b2, 'remove'), 'actions')).map((a) => [
            at(a, 'key'),
            at(a, 'name'),
            at(a, 'icon'),
            at(a, 'kind'),
          ]),
        ],
      ]).toEqual([
        [false, [['addLine', '明細', 'ph:plus']], false],
        [1, 2, [['removeLine', '明細', 'ph:trash', 'danger']]],
      ])
    })

    // 修改薪資
    const SAL = SALARY ? editRuleDraft(SALARY) : NEW_RULE

    it('修改薪資 → 和記帳單同一個骨架：名稱、階段、表頭三顆小籤與備註、加入明細、從與到帶數字與幣別、名字與標籤、參數、徽章', () => {
      const rb = ruleFormBlock(ENV, SAL)
      const head = at(piece(rb, 'head'), 'head')
      expect([
        uis(rb),
        [
          at(head, 'name'),
          list(at(head, 'when')).map((w) => [at(w, 'key'), at(w, 'on', 'press', 'what')]),
          at(head, 'note', 'name'),
        ],
        list(at(piece(rb, 'ends'), 'rows')).map((r) => [
          at(r, 'key'),
          at(r, 'amount', 'on', 'press', 'what') ?? null,
          at(r, 'unit', 'name') ?? null,
        ]),
        list(at(piece(rb, 'more'), 'rows')).map((r) => at(r, 'key')),
      ]).toEqual([
        [
          'input',
          'choice',
          'buttons',
          'entry-head',
          'buttons',
          'end-rows',
          'card',
          'heading',
          'buttons',
          'press',
        ],
        [
          '每一期',
          [
            ['cycle', 'cycle'],
            ['since', 'since'],
            ['until', 'until'],
          ],
          '入帳時帶進交易的備註',
        ],
        [
          ['from', 'amount', 'TWD'],
          ['to', 'amount', 'TWD'],
        ],
        ['lineName', 'tags'],
      ])
    })

    it('彈出的週期、結束的那一天與數字 → 週期的挑選、月曆加沒有結束、單位一列加鍵盤，算式裡的名字存在範本的明細', () => {
      const pop = (what: string): PageView['pop'] =>
        ruleFormBlock(ENV, ruleGo(SAL, { type: 'open', what })).pop
      expect([
        pop('cycle')?.body.map((x) => x.ui),
        pop('until')?.body.map((x) => x.ui),
        pop('amount')?.body.map((x) => x.ui),
        pop('amount')?.anchor,
        ruleGo(SAL, { type: 'lineName', value: '底薪' }).body.phases.at(-1)?.lines[0]?.name,
      ]).toEqual([['cycle'], ['calendar', 'buttons'], ['card', 'keypad'], 'amount', '底薪'])
    })
  })

  describe('addLensDraft', () => {
    it('新的鏡頭 → 最上面是照現在填寫的算出來的數字卡，不能按', () => {
      const lb = lensFormBlock(ENV, NEW_LENS)
      expect([
        lb.body[0]?.ui,
        at(lb.body[0], 'cards', 0, 'amount', 'value'),
        at(lb.body[0], 'cards', 0, 'on'),
      ]).toEqual(['figures', 3300, undefined])
    })
  })

  describe('editLensDraft', () => {
    it('一個鏡頭 → 修改的草稿整個帶進來', () => {
      const lens = { id: 'x', in: 'TWD', name: 'x', take: 'sum(amount)' }
      expect(editLensDraft(lens)).toEqual({ body: lens, existing: true, problems: [] })
    })
  })

  describe('lensFormEvent', () => {
    it('種類、哪一邊與分段分組 → 種類可以複選，條件都清掉時沒有篩選，分段與分組寫進分組的鍵', () => {
      expect([
        lensGo(NEW_LENS, { type: 'kind', value: 'outflow' }).body.where,
        lensGo(NEW_LENS, { type: 'kind', value: 'outflow' }, { type: 'held' }).body.where ?? null,
        lensGo(NEW_LENS, { type: 'kind', value: 'inflow' }).body.where?.kinds,
        lensGo(NEW_LENS, { part: 'group', type: 'by', value: 'level' }).body.by,
        lensGo(NEW_LENS, { part: 'cut', type: 'by', value: '' }).body.by ?? null,
      ]).toEqual([{ held: false }, null, ['outflow', 'inflow'], ['level', 'month'], null])
    })

    it('分組是指定層數的類別時換分段 → 指定的層原樣留著，按同一個分組也留著，換別的分組才換掉', () => {
      const lv = { ...NEW_LENS, body: { ...NEW_LENS.body, by: [{ level: 1 }, 'month' as const] } }
      expect([
        lensGo(lv, { part: 'cut', type: 'by', value: 'week' }).body.by,
        lensGo(lv, { part: 'group', type: 'by', value: 'level' }).body.by,
        lensGo(lv, { part: 'group', type: 'by', value: 'node' }).body.by,
      ]).toEqual([
        [{ level: 1 }, 'week'],
        [{ level: 1 }, 'month'],
        ['node', 'month'],
      ])
    })

    it('每年一段選起算日五月一日 → 照週期從那一天算起；換成每月時起算日留著，換成每天、清掉起算日時照日曆', () => {
      const since = (value?: string): AppEvent => ({ field: 'cutSince', type: 'day', value })
      const cut = (value: string): AppEvent => ({ part: 'cut', type: 'by', value })
      const yearly = lensGo(NEW_LENS, cut('year'), since('2023-05-01'))
      const cycle = (rrule: string): unknown => [{ every: { rrule, since: '2023-05-01' } }]
      expect([
        yearly.body.by,
        yearly.open ?? null,
        lensGo(yearly, cut('year')).body.by,
        lensGo(yearly, { part: 'group', type: 'by', value: 'level' }).body.by?.[0],
        lensGo(yearly, cut('month')).body.by,
        lensGo(yearly, cut('day')).body.by,
        lensGo(yearly, since()).body.by,
      ]).toEqual([
        cycle('FREQ=YEARLY;BYMONTH=5;BYMONTHDAY=1'),
        null,
        cycle('FREQ=YEARLY;BYMONTH=5;BYMONTHDAY=1'),
        'level',
        cycle('FREQ=MONTHLY;BYMONTHDAY=1'),
        ['day'],
        ['year'],
      ])
    })

    it('期間選自訂再選由與到 → 存成那一段起訖，挑選收起；選回最近一年 → 換掉；沒有選自訂時選一天 → 不變', () => {
      const day = (field: 'since' | 'until', value: string): AppEvent => ({
        field,
        type: 'day',
        value,
      })
      const month = { since: '2026-12-01', until: '2026-12-31' }
      const custom = lensGo(NEW_LENS, { custom: true, type: 'span', value: month })
      const college = lensGo(
        custom,
        { type: 'open', what: 'since' },
        day('since', '2018-08-01'),
        day('until', '2022-01-21'),
      )
      const year = { last: { n: 1, unit: 'year' as const } }
      expect([
        custom.body.range,
        college.body.range,
        college.open ?? null,
        lensGo(college, { field: 'range', type: 'set', value: year }).body.range,
        lensGo(NEW_LENS, day('since', '2018-08-01')).body.range ?? null,
      ]).toEqual([
        { span: month },
        { span: { since: '2018-08-01', until: '2022-01-21' } },
        null,
        year,
        null,
      ])
    })

    it('目標值打 800、清空與表單上沒有選項的期間 → 打數字存數字、清空就沒有，沒有選項的期間寫成一行字', () => {
      expect([
        lensGo(NEW_LENS, { type: 'aim', value: '800' }).body.aim,
        lensGo(NEW_LENS, { type: 'aim', value: '800' }, { type: 'aim', value: '' }).body.aim ??
          null,
        at(piece(lensForm({ range: { next: { n: 2, unit: 'month' } } }), 'range'), 'ui'),
      ]).toEqual([800, null, 'say'])
    })

    it('目標值打 1000÷8 按等於 → 目標值是算出來的 125', () => {
      const aimed = lensGo(NEW_LENS, { type: 'open', what: 'aim' }, ...keys('1000/8='))
      expect(aimed.body.aim).toBe(125)
    })
  })

  describe('lensFormBlock', () => {
    it('預計的、指定一個鏡頭、一筆一段、照週期分段、接著計算與日期對數字的目標值 → 選取對的選項，沒有選項的寫成一行字', () => {
      const text = (b: PageView, key: string): unknown => at(piece(b, key), 'text') ?? null
      const selected = (b: PageView, key: string): unknown =>
        at(
          list(at(piece(b, key), 'options')).find((o) => at(o, 'selected')),
          'key',
        )
      const every = lensForm({
        by: [{ every: { rrule: 'FREQ=WEEKLY;INTERVAL=2', since: '2026-01-05' } }, 'node'],
      })
      expect(
        seen([
          selected(lensForm({ from: 'dues' }), 'from'),
          text(lensForm({ from: '@netWorth' }), 'from'),
          selected(lensForm({ by: ['entry'] }), 'cut'),
          text(every, 'otherCut'),
          selected(every, 'group'),
          text(lensForm({ then: [{ value: 'value / 2' }] }), 'then'),
          text(lensForm({ aim: { '2026-12-31': 50000 } }), 'aim'),
        ]),
      ).toEqual([
        'dues',
        '來源：淨值',
        'entry',
        '分段：照週期 每 2 週',
        'node',
        '接著計算：value = value / 2',
        '目標值：2026/12/31 是 50,000',
      ])
    })

    it('照週期分段的週期和從起算日算起的相同 → 選取每週、每月或每年並寫出起算日，可以清掉；照日曆時是淡的，每天、一筆一段與不分段沒有這一欄', () => {
      const every = (rrule: string, since: string): PageView =>
        lensForm({ by: [{ every: { rrule, since } }] })
      const cut = (page: PageView): unknown => [
        at(
          list(at(piece(page, 'cut'), 'options')).find((o) => at(o, 'selected')),
          'key',
        ),
        at(piece(page, 'cutSince'), 'value') ?? null,
        at(piece(page, 'cutSince'), 'faint') ?? null,
        at(piece(page, 'cutSince'), 'on', 'clear') ?? null,
      ]
      const clear = { field: 'cutSince', type: 'day' }
      expect(
        seen([
          cut(every('FREQ=YEARLY', '2023-05-01')),
          cut(every('FREQ=MONTHLY;BYMONTHDAY=1', '2021-06-01')),
          cut(every('FREQ=MONTHLY', '2026-01-31')),
          cut(lensForm({ by: ['week'] })),
          cut(lensForm({ by: ['day'] })),
          cut(lensForm({ by: [] })),
        ]),
      ).toEqual([
        ['year', '2023/05/01', null, clear],
        ['month', '2021/06/01', null, clear],
        ['none', null, null, null],
        ['week', '照日曆', true, null],
        ['day', null, null, null],
        ['none', null, null, null],
      ])
    })

    it('自訂的期間 → 選取自訂，多由與到兩列，按了打開月曆、翻到那一天的月份；其他的期間沒有這兩列', () => {
      const span = { since: '2018-08-01', until: '2022-01-21' }
      const page = lensForm({ range: { span } })
      const open = lensFormBlock(ENV, {
        ...NEW_LENS,
        body: { ...NEW_LENS.body, range: { span } },
        open: 'since',
      })
      const calendar = at(open.pop, 'body', 0, 'calendar')
      expect(
        seen([
          at(
            list(at(piece(page, 'range'), 'options')).find((o) => at(o, 'selected')),
            'name',
          ),
          at(piece(page, 'since'), 'value'),
          at(piece(page, 'until'), 'value'),
          at(open.pop, 'anchor'),
          at(open.pop, 'name'),
          [at(calendar, 'year'), at(calendar, 'month'), at(calendar, 'picked')],
          at(calendar, 'on', 'pick'),
          piece(lensForm({}), 'since') ?? null,
        ]),
      ).toEqual([
        '自訂',
        '2018/08/01',
        '2022/01/21',
        'since',
        '第一天',
        [2018, 8, '2018-08-01'],
        { field: 'since', type: 'day' },
        null,
      ])
    })

    it('分組之後的目標值是每一列對比例 → 每一列一列，寫目標佔比或沒有目標值，已經有、算出來的列裡沒有的列也列出；讀別的鏡頭的算式寫成它的名稱', () => {
      const rows = (page: PageView): unknown[] =>
        list(at(piece(page, 'aimRows'), 'rows')).map((r) => [at(r, 'name'), at(r, 'value')])
      expect(
        seen([
          rows(lensForm({ aim: { food: 0.6, traffic: 0.4 }, by: ['node'] })),
          rows(lensForm({ aim: { ghost: 0.5 }, by: ['node'] })).slice(-1),
          piece(lensForm({ aim: { food: 0.6 }, by: ['node'] }), 'aim') ?? null,
          at(piece(lensForm({ take: 'worth() / result("@outAvg")' }), 'take'), 'value'),
        ]),
      ).toEqual([
        [
          ['居住', '沒有目標值'],
          ['餐飲', '60.0%'],
          ['交通', '40.0%'],
          ['娛樂', '沒有目標值'],
          ['稅與手續費', '沒有目標值'],
        ],
        [['ghost', '50.0%']],
        null,
        '現值 ÷ 「平均一個月的支出」',
      ])
    })

    it('算式讀別的鏡頭的目標值 → 放進函式之後全部名稱列出別的鏡頭，自己的在前，不列這一個與帶參數的；選了的寫成名稱，再選一個時換掉它；游標在外面時列出欄位', () => {
      const own = (id: string, more: Partial<Lens> = {}): Lens => ({
        id,
        in: 'TWD',
        name: id,
        take: 'sum(amount)',
        ...more,
      })
      const env = widgetEnv({
        ...LEDGER,
        lenses: [own('甲'), own('乙'), own('丙', { where: { units: ['$unit'] } })],
      })
      const keysOf = (draft: LensDraft): unknown[] =>
        list(at(lensFormBlock(env, draft).pop, 'body', 0, 'list', 'items')).map((x) => at(x, 'key'))
      const slot = lensGo(
        { ...NEW_LENS, body: { ...own('甲'), take: 'sum(amount) / ' }, existing: true },
        { type: 'open', what: 'take' },
        { name: 'aim', type: 'fn' },
        { key: 'vars', type: 'key' },
      )
      const picked = lensGo(slot, { text: '"乙"', type: 'token' })
      const again = lensGo(picked, { text: '"@netWorth"', type: 'token' })
      const outside = lensGo(NEW_LENS, { type: 'open', what: 'take' }, { key: 'vars', type: 'key' })
      const listed = keysOf(slot)
      expect([
        listed[0],
        listed.includes('@netWorth'),
        listed.includes('甲'),
        listed.includes('丙'),
        keysOf(outside).includes('@netWorth'),
        lensGo(picked, { type: 'commit' }).body.take,
        lensGo(again, { type: 'commit' }).body.take,
        JSON.stringify(at(lensFormBlock(env, again).pop, 'body', 0, 'pad', 'view')).includes(
          '"k":"lens","name":"淨值"',
        ),
      ]).toEqual([
        '乙',
        true,
        false,
        false,
        false,
        'sum(amount) / aim("乙")',
        'sum(amount) / aim("@netWorth")',
        true,
      ])
    })

    it('目標值沒有寫、是數字、是日期對數字、沒有分組 → 沒有目標值時分組的鏡頭多每一列的目標，其餘沒有；分組的鏡頭的數字目標值可以清掉', () => {
      const keysOf = (body: Partial<LensDraft['body']>): string[] =>
        lensForm(body).body.map((x) => x.key)
      expect([
        keysOf({ by: ['node'] }).filter((k) => k.startsWith('aim')),
        keysOf({ aim: 5, by: ['node'] }).filter((k) => k.startsWith('aim')),
        keysOf({ aim: { '2026-12-31': 5 }, by: ['node'] }).filter((k) => k.startsWith('aim')),
        keysOf({}).filter((k) => k.startsWith('aim')),
        at(piece(lensForm({ aim: 5, by: ['node'] }), 'aim'), 'on', 'clear'),
        at(piece(lensForm({ aim: 5 }), 'aim'), 'on', 'clear') ?? null,
      ]).toEqual([
        ['aimHead', 'aim', 'aimRowsHead', 'aimRows'],
        ['aimHead', 'aim'],
        ['aimHead', 'aim'],
        ['aimHead', 'aim'],
        { type: 'aim', value: '' },
        null,
      ])
    })

    it('一列的目標值打 12.5 按等於、清空、打 150 → 存成比例 0.125、清空那一列沒有目標、超過 100 時鍵盤寫問題而且不存；數字的目標值換成每一列對比例', () => {
      const grouped = { ...NEW_LENS, body: { ...NEW_LENS.body, by: ['node' as const] } }
      const open = (row: string): AppEvent => ({ row, type: 'open', what: 'aimRow' })
      const typed = lensGo(grouped, open('food'), ...keys('12.5='))
      const both = lensGo(typed, open('traffic'), ...keys('7+3='))
      const kept = lensGo(
        both,
        open('food'),
        { key: 'clear', type: 'key' },
        { key: '=', type: 'key' },
      )
      const over = lensGo(grouped, open('food'), ...keys('150'))
      const dismissed = lensGo(over, { type: 'commit' })
      const replaced = lensGo(
        { ...grouped, body: { ...grouped.body, aim: 5 } },
        open('food'),
        ...keys('20='),
      )
      expect([
        typed.body.aim,
        both.body.aim,
        kept.body.aim,
        lensGo(kept, open('traffic'), { key: 'clear', type: 'key' }, { type: 'commit' }).body.aim ??
          null,
        at(lensFormBlock(ENV, over).pop, 'body', 0, 'pad', 'problem'),
        at(lensFormBlock(ENV, over).pop, 'name'),
        dismissed.body.aim ?? null,
        [typed.open ?? null, typed.row ?? null, over.open, over.row],
        replaced.body.aim,
      ]).toEqual([
        { food: 0.125 },
        { food: 0.125, traffic: 0.1 },
        { traffic: 0.1 },
        null,
        '目標佔比要在 0 到 100 之間',
        '餐飲 的目標佔比',
        null,
        [null, null, 'aimRow', 'food'],
        { food: 0.2 },
      ])
    })

    it('自己寫的算式與選項以外的判定 → 算什麼選「自己寫」，按它打開算式；判定寫成一行字，條件和 是 之間沒有多的空格', () => {
      const chosen = (body: Partial<LensDraft['body']>): unknown =>
        at(
          list(at(piece(lensForm(body), 'takes'), 'options')).find((o) => at(o, 'selected')),
          'key',
        )
      const custom = list(at(piece(lensForm({}), 'takes'), 'options')).find(
        (o) => at(o, 'key') === 'custom',
      )
      expect(
        seen([
          chosen({ take: 'worth()' }),
          chosen({ take: 'worth() / result("@outAvg")' }),
          at(custom, 'on', 'press'),
          at(
            piece(
              lensForm({
                test: [
                  ['value > aim', 'serious'],
                  ['abs(value - aim) > 5', 'warning'],
                  ['1', 'good'],
                ],
              }),
              'test',
            ),
            'text',
          ),
        ]),
      ).toEqual([
        'worth()',
        'custom',
        { type: 'open', what: 'take' },
        '判定：值 > 目標值是嚴重，絕對值（值 － 目標值）> 5是注意，其餘是良好',
      ])
    })

    it('每一種用途 → 最需要的那一欄緊接在用途下面，其餘照計算的順序，目標值與判定在最後、徽章之前，每一欄只出現一次', () => {
      const keysOf = (show: string | undefined): string[] =>
        lensForm({ show }).body.map((x) => x.key)
      const after = (show: string | undefined): string | undefined => {
        const k = keysOf(show)
        return k[k.indexOf('show') + 1]
      }
      expect([
        ['budget', 'goal', 'task', 'signal', undefined, 'card'].map(after),
        keysOf(undefined).slice(-3),
        keysOf('budget').slice(-3),
        lensForm({ show: 'signal' }).body.filter((x) => x.key === 'test').length,
      ]).toEqual([
        ['aim', 'aim', 'test', 'test', 'from', 'from'],
        ['aim', 'test', 'badge'],
        ['take', 'test', 'badge'],
        1,
      ])
    })

    it('算式、函式的清單與目標值 → 合計是一個函式的框、數字是名稱的籤，列上寫成一句，清單多了合計，選計數存成算式，目標值打完存成數字', () => {
      const open = lensGo(
        NEW_LENS,
        { field: 'take', type: 'set', value: 'sum(amount)' },
        { type: 'open', what: 'take' },
      )
      const call = list(at(lensFormBlock(ENV, open).pop, 'body', 0, 'pad', 'view')).find(
        (p) => at(p, 'k') === 'call',
      )
      const typed = lensGo(
        open,
        { key: 'clear', type: 'key' },
        { key: 'fn', type: 'key' },
        { name: 'count', type: 'fn' },
        { key: '=', type: 'key' },
      )
      const aimed = lensGo(NEW_LENS, { type: 'open', what: 'aim' }, ...keys('800'), {
        type: 'commit',
      })
      expect([
        at(call, 'name'),
        list(at(call, 'args', 0, 'parts')).map((p) => at(p, 'name') ?? at(p, 'text')),
        at(piece(lensForm({ take: 'sum(amount)' }), 'take'), 'value'),
        at(
          lensFormBlock(ENV, lensGo(open, { key: 'fn', type: 'key' })).pop,
          'body',
          0,
          'list',
          'items',
          0,
          'name',
        ),
        typed.body.take,
        aimed.body.aim,
        typed.open ?? null,
      ]).toEqual(['合計', ['數字'], '合計（數字）', '合計', 'count()', 800, null])
    })

    it('用途的選項與目標 → 純計算與可以選的用途，打開目標時目標是選取的', () => {
      expect([
        list(at(piece(lensForm({}), 'show'), 'options')).map((o) => at(o, 'name')),
        at(
          list(at(piece(lensForm({ show: 'goal' }), 'show'), 'options')).find((o) =>
            at(o, 'selected'),
          ),
          'key',
        ),
      ]).toEqual([['純計算', '目標', '燈號', '預算', '對帳點'], 'goal'])
    })
  })

  describe('addUnitDraft', () => {
    it('新的單位加一筆定價 0.5 → 由今天起、以歸帳的單位計價；換成市場移除定價，換回來移除市場', () => {
      const priced = unitGo(
        addUnitDraft(),
        { field: 'code', type: 'set', value: 'PT' },
        { type: 'addPrice' },
        { type: 'value', value: '0.5' },
      )
      expect([
        priced.body.pricing,
        Object.keys(unitGo(priced, { market: 'fiat', type: 'kind', value: 'market' }).body),
        Object.keys(
          unitGo(
            priced,
            { market: 'fiat', type: 'kind', value: 'market' },
            { type: 'kind', value: 'own' },
          ).body,
        ),
      ]).toEqual([
        [{ quote: 'TWD', since: TODAY, value: 0.5 }],
        ['code', 'name', 'decimals', 'market', 'symbol'],
        ['code', 'name', 'decimals'],
      ])
    })
  })

  describe('editUnitDraft', () => {
    it('美元 → 修改的草稿，代號不能改', () => {
      const usd = LEDGER.units.find((u) => u.code === 'USD')
      if (!usd) throw new Error('沒有美元')
      expect(at(piece(unitFormBlock(ENV, editUnitDraft(usd), MARKETS), 'code'), 'disabled')).toBe(
        true,
      )
    })
  })

  describe('unitFormEvent', () => {
    it('多加一筆定價再刪除選取的那一筆 → 剩下一筆，選回第一筆', () => {
      const two = unitGo(addUnitDraft(), { type: 'addPrice' }, { type: 'addPrice' })
      const one = unitGo(two, { type: 'removePrice' })
      expect([two.price, one.body.pricing?.length, one.price]).toEqual([1, 1, 0])
    })

    it('一個單位值多少打 25 加 3 按等於 → 定價是算出來的 28', () => {
      const priced = unitGo(
        addUnitDraft(),
        { type: 'addPrice' },
        { type: 'open', what: 'value' },
        { key: 'clear', type: 'key' },
        ...keys('25+3='),
      )
      expect(priced.body.pricing?.[0]?.value).toBe(28)
    })
  })

  describe('unitFormBlock', () => {
    it('指到美國股市打 APP → 代號下面列草稿裡的候選，相同的選取，按了填好代號，名稱空著時一起填', () => {
      const d0 = unitGo(
        addUnitDraft(),
        { market: 'us', type: 'kind', value: 'market' },
        { field: 'symbol', type: 'set', value: 'APP' },
      )
      const found = [
        { market: 'us', name: 'Apple Inc.', symbol: 'AAPL' },
        { market: 'us', name: 'AppLovin', symbol: 'APP' },
      ]
      const rows = list(at(piece(unitFormBlock(ENV, { ...d0, found }, US), 'found'), 'rows'))
      const press = at(rows[0], 'on', 'press')
      const picked = unitGo(d0, { name: 'Apple Inc.', symbol: 'AAPL', type: 'pick' }).body
      expect([
        rows.map((r) => [at(r, 'name'), at(r, 'note'), at(r, 'selected') ?? false]),
        press,
        [picked.symbol, picked.name],
      ]).toEqual([
        [
          ['AAPL', 'Apple Inc.', false],
          ['APP', 'AppLovin', true],
        ],
        { name: 'Apple Inc.', symbol: 'AAPL', type: 'pick' },
        ['AAPL', 'Apple Inc.'],
      ])
    })

    it('代號留空、指到市場的代號清空時按儲存 → 寫入交回問題，代號與市場上的代號那一格各寫必須填寫，市場那一格沒有問題', () => {
      const saved = (d: UnitDraft): string[] => {
        const act = unitFormEvent(d, { type: 'save' }, ENV).action
        const r = act && 'body' in act ? add(LEDGER, 'unit', act.body) : undefined
        const page = unitFormBlock(
          ENV,
          unitGo(d, { problems: r && 'problems' in r ? r.problems : [], type: 'written' }),
          US,
        )
        return ['code', 'market', 'symbol'].map((k) => String(at(piece(page, k), 'problem')))
      }
      const market = unitGo(
        addUnitDraft(),
        { field: 'code', type: 'set', value: 'APP' },
        { market: 'us', type: 'kind', value: 'market' },
      )
      expect([
        saved(unitGo(market, { field: 'code', type: 'set', value: ' ' })),
        saved(unitGo(market, { field: 'symbol', type: 'set', value: '' })),
      ]).toEqual([
        ['代號必須填寫', 'undefined', 'undefined'],
        ['undefined', 'undefined', '市場上的代號必須填寫'],
      ])
    })

    it('指到市場 → 代號是打完才送的一格，打字當中不送事件，沒有候選時不列候選', () => {
      const d0 = unitGo(addUnitDraft(), { market: 'us', type: 'kind', value: 'market' })
      const page = unitFormBlock(ENV, d0, US)
      expect([
        at(piece(page, 'symbol'), 'commit'),
        page.body.some((x) => x.key === 'found'),
      ]).toEqual([true, false])
    })

    it('小數位數與定價 → 小數位數不小於 0，一筆定價時沒有選哪一筆，多一筆時選取新加的，值按了彈出數字鍵盤、打完存成數字，加一筆和加明細同一種按鈕', () => {
      const priced = unitGo(addUnitDraft(), { type: 'addPrice' })
      expect([
        unitGo(addUnitDraft(), { by: -1, type: 'decimals' }).body.decimals,
        unitFormBlock(ENV, priced, MARKETS).body.some((x) => x.key === 'pricePick'),
        list(
          at(
            piece(unitFormBlock(ENV, unitGo(priced, { type: 'addPrice' }), MARKETS), 'pricePick'),
            'options',
          ),
        ).map((o) => at(o, 'selected') ?? false),
        unitFormBlock(ENV, unitGo(priced, { type: 'open', what: 'value' }), MARKETS).pop?.body[0]
          ?.ui,
        unitGo(
          priced,
          { type: 'open', what: 'value' },
          { key: 'clear', type: 'key' },
          { key: '2', type: 'key' },
          { type: 'commit' },
        ).body.pricing?.[0]?.value,
        list(at(piece(unitFormBlock(ENV, priced, MARKETS), 'priceActions'), 'actions')).map((a) => [
          at(a, 'name'),
          at(a, 'icon'),
        ]),
      ]).toEqual([0, false, [false, true], 'keypad', 2, [['定價', 'ph:plus']]])
    })
  })

  describe('addSourceDraft', () => {
    it('已經用了甲 → 新的是乙、排在最後，要網址與金鑰的多那兩格，金鑰儲存時另外交出', () => {
      const src = addSourceDraft(PLUGS, [{ key: 'a', on: true, rank: 3 }])
      const saved = sourceFormEvent(sourceFormEvent(src, { type: 'secret', value: 'k' }).draft, {
        type: 'save',
      }).action
      expect([
        src.body,
        sourceFormBlock(ENV, src, PLUGS).body.map((x) => x.key),
        saved && 'body' in saved ? [saved.body, saved.secret] : null,
      ]).toEqual([
        { key: 'b', on: true, rank: 4 },
        ['key', 'on', 'url', 'secret'],
        [{ key: 'b', on: true, rank: 4 }, 'k'],
      ])
    })
  })

  describe('editSourceDraft', () => {
    it('一個資料源 → 修改的草稿，按刪除交出刪除那一個', () => {
      expect(
        sourceFormEvent(editSourceDraft({ key: 'a', on: true, rank: 1 }), { type: 'delete' })
          .action,
      ).toEqual({
        id: 'a',
        kind: 'source',
        write: 'remove',
      })
    })
  })

  describe('sourceFormEvent', () => {
    it('自訂填了網址、還沒檢查就儲存 → 鍵是 hoya 加主機名稱，不交出動作、多一個問題', () => {
      const custom = play(
        (d, e) => sourceFormEvent(d, e),
        addSourceDraft(PLUGS),
        { field: 'key', type: 'set', value: 'hoya:' },
        { field: 'url', type: 'set', value: 'https://prices.example' },
      )
      const saved = sourceFormEvent(custom, { type: 'save' })
      expect([custom.body.key, saved.action, saved.draft.problems.length]).toEqual([
        'hoya:prices.example',
        undefined,
        1,
      ])
    })

    it('自訂讀到宣告了市場的規格再儲存 → 交出的資料源帶著宣告的市場；換成內建的實作再儲存 → 沒有宣告的市場', () => {
      const jp = { key: 'jp', name: '東京證券交易所', symbol: '[0-9]{4}' }
      const read = play(
        (d, e) => sourceFormEvent(d, e),
        addSourceDraft(PLUGS),
        { field: 'key', type: 'set', value: 'hoya:' },
        { field: 'url', type: 'set', value: 'https://prices.example' },
        { doc: { capabilities: callsOf('price'), hoya: 1, markets: [jp] }, type: 'spec' },
      )
      const custom = sourceFormEvent(read, { type: 'save' }).action
      const builtin = sourceFormEvent(
        play((d, e) => sourceFormEvent(d, e), read, { field: 'key', type: 'set', value: 'twse' }),
        { type: 'save' },
      ).action
      expect([
        custom && 'body' in custom ? custom.body : undefined,
        builtin && 'body' in builtin ? builtin.body : undefined,
      ]).toEqual([
        {
          key: 'hoya:prices.example',
          markets: [jp],
          on: true,
          rank: 1,
          url: 'https://prices.example',
        },
        { key: 'twse', on: true, rank: 1, url: 'https://prices.example' },
      ])
    })
  })

  describe('sourceFormBlock', () => {
    it('自訂讀到規格 → 寫名稱、驗證與能做的事', () => {
      const read = sourceFormEvent(
        {
          ...addSourceDraft(PLUGS),
          body: { key: 'hoya:prices.example', on: true, rank: 1, url: 'https://prices.example' },
        },
        {
          doc: {
            auth: { type: 'key' },
            capabilities: callsOf('bars', 'price'),
            hoya: 1,
            name: '例子',
          },
          type: 'spec',
        },
      ).draft
      expect(
        sourceFormBlock(ENV, read, PLUGS)
          .body.filter((x) => x.ui === 'say')
          .map((x) => at(x, 'text')),
      ).toEqual(['名稱：例子', '驗證：金鑰', '能做的事：價格、K 線'])
    })
  })

  describe('storageDraft', () => {
    it('現在的地方 → 草稿帶進來', () => {
      expect(storageDraft({ key: 'github' })).toEqual({ body: { key: 'github' }, problems: [] })
    })
  })

  describe('storageFormBlock', () => {
    it('OAuth2 的地方還沒登入 → 一張狀態的卡，下面一顆整排寬的登入；宣告了登入的按鈕的字 → 按鈕寫那幾個字', () => {
      const stores = [
        { auth: 'oauth2' as const, key: 'github', name: 'GitHub', note: '' },
        {
          auth: 'oauth2' as const,
          key: 'drive',
          login: '連結 Google 雲端硬碟',
          name: 'Google 雲端硬碟',
          note: '',
        },
      ]
      const form = (key: string): PageView => storageFormBlock(ENV, storageDraft({ key }), stores)
      expect([
        at(piece(form('github'), 'login'), 'rows', 0, 'name'),
        at(piece(form('github'), 'login'), 'rows', 0, 'act'),
        at(piece(form('github'), 'signIn'), 'actions', 0, 'name'),
        at(piece(form('drive'), 'signIn'), 'actions', 0, 'name'),
      ]).toEqual(['還沒登入', undefined, '登入', '連結 Google 雲端硬碟'])
    })

    it('內建的地方有要填的一欄 → 畫那一欄，值是填的、提示照清單；沒有的地方 → 不畫', () => {
      const stores = [
        { field: { hint: 'owner/name', name: 'repo' }, key: 'github', name: 'GitHub', note: '' },
        { key: 'browser', name: '這個瀏覽器', note: '' },
      ]
      const field = piece(
        storageFormBlock(ENV, storageDraft({ key: 'github', url: 'me/data' }), stores),
        'url',
      )
      const none = piece(storageFormBlock(ENV, storageDraft({ key: 'browser' }), stores), 'url')
      expect([at(field, 'name'), at(field, 'value'), at(field, 'hint'), none]).toEqual([
        'repo',
        'me/data',
        'owner/name',
        undefined,
      ])
    })
  })

  describe('storageFormEvent', () => {
    it('換成 GitHub 再儲存 → 交出換地方的動作，不寫進帳本', () => {
      const d = storageFormEvent(storageDraft({ key: 'sim' }), {
        field: 'key',
        type: 'set',
        value: 'github',
      }).draft
      expect(storageFormEvent(d, { type: 'save' }).action).toEqual({
        body: { key: 'github' },
        type: 'target',
      })
    })

    it('內建的地方填了那一欄 → 留著，儲存時帶著；換到另一個內建的地方 → 那一欄清空', () => {
      const d = storageFormEvent(storageDraft({ key: 'github' }), {
        field: 'url',
        type: 'set',
        value: 'me/data',
      }).draft
      const moved = storageFormEvent(d, { field: 'key', type: 'set', value: 'drive' }).draft
      expect([storageFormEvent(d, { type: 'save' }).action, moved.body]).toEqual([
        { body: { key: 'github', url: 'me/data' }, type: 'target' },
        { key: 'drive' },
      ])
    })
  })

  describe('fillDraft', () => {
    it('兩杯咖啡今天那一期 → 還沒填的參數沒有值', () => {
      expect(fillDraft('coffee', TODAY)).toEqual({
        day: TODAY,
        problems: [],
        rule: 'coffee',
        values: {},
      })
    })
  })

  describe('realizeFormBlock', () => {
    it('兩杯咖啡沒填與填好 → 一個參數一列，沒填完時入帳停用寫還差哪幾個，填好時是核心算出來的數字與代入數字的算式', () => {
      const filled = play(
        (d: RealizeDraft, e) => realizeFormEvent(d, e),
        fillDraft('coffee', TODAY),
        { type: 'open', what: 'price' },
        ...keys('65='),
        { type: 'open', what: 'qty' },
        { key: '2', type: 'key' },
        { type: 'commit' },
      )
      const view = (b: PageView): unknown => {
        const result = piece(b, 'result')
        return [
          b.name,
          b.actions[0]?.disabled ?? false,
          at(piece(b, 'varsHead'), 'name'),
          list(at(piece(b, 'vars'), 'rows')).map((r) => [at(r, 'name'), at(r, 'value')]),
          [
            at(result, 'amount', 'value') ?? at(result, 'value'),
            at(result, 'note') ?? null,
            list(at(result, 'parts')).map((p) => at(p, 'text') ?? at(p, 'name')),
          ],
          b.actions[0]?.on.press,
        ]
      }
      expect(
        seen([
          view(realizeFormBlock(ENV, fillDraft('coffee', TODAY))),
          view(realizeFormBlock(ENV, filled)),
        ]),
      ).toEqual([
        [
          '入帳：兩杯咖啡',
          true,
          '這一筆要填的',
          [
            ['price', '要填寫'],
            ['qty', '要填寫'],
          ],
          ['-', '還差 price、qty', []],
          { day: TODAY, params: {}, rule: 'coffee', type: 'apply' },
        ],
        [
          '入帳：兩杯咖啡',
          false,
          '這一筆要填的',
          [
            ['price', '65'],
            ['qty', '2'],
          ],
          [130, null, ['65', '×', '2']],
          { day: TODAY, params: { price: 65, qty: 2 }, rule: 'coffee', type: 'apply' },
        ],
      ])
    })
  })

  describe('realizeFormEvent', () => {
    it('打開 price → 鍵盤從那個參數現在的值開始打', () => {
      const d = realizeFormEvent(
        { ...fillDraft('coffee', TODAY), values: { price: 65 } },
        { type: 'open', what: 'price' },
      ).draft
      expect([d.open, d.typing]).toEqual(['price', { text: '65' }])
    })

    it('單價打 12.5 加 3 按等於 → 存下算出來的 15.5，鍵盤收起', () => {
      const d = play(
        (x: RealizeDraft, e) => realizeFormEvent(x, e),
        fillDraft('coffee', TODAY),
        { type: 'open', what: 'price' },
        ...keys('12.5+3='),
      )
      expect([d.values.price, d.open ?? null]).toEqual([15.5, null])
    })
  })

  describe('settingsBlock', () => {
    // 收起這一本帳的那一段再按一下的設定
    const ALL = settingsBlock(ENV, { closed: ['ledger'] })

    it('設定的每一段 → 畫面、島嶼與這一本帳，每一段是收合列與一張設定的卡，這一本帳一開始收起，按了收合那一段', () => {
      const plain = settingsBlock(ENV)
      expect([
        plain.body.map((x) => [
          x.key,
          at(x, 'name'),
          at(x, 'open'),
          list(at(x, 'settings')).map((s) => at(s, 'key')),
        ]),
        at(plain.body[2], 'on', 'press'),
        at(ALL.body[2], 'open'),
      ]).toEqual([
        [
          [
            'screen',
            '畫面',
            true,
            [
              'surface',
              'rise',
              'trade',
              'flow',
              'style',
              'keeper',
              'outfit',
              'headwear',
              'prop',
              'sky',
              'locale',
            ],
          ],
          ['island', '島嶼', true, ['freedom', 'buffer', 'fogDays']],
          ['ledger', '這一本帳', false, []],
        ],
        { id: 'ledger', type: 'fold' },
        true,
      ])
    })

    it('畫面的選擇 → 有預覽的選項，表面是淨值的卡、收支是收入與支出，按了發出改畫面的選擇，預設紅漲綠跌', () => {
      const st = settingsBlock(ENV, { closed: ['ledger'], state: { screen: { surface: 'paper' } } })
      expect([
        named(at(setting(st, 'surface'), 'options')),
        at(setting(st, 'surface'), 'options', 0, 'on', 'press'),
        ['kind', 'value', 'name'].map((k) => at(setting(st, 'surface'), 'options', 1, 'art', k)),
        named(at(setting(ALL, 'rise'), 'options')),
        at(
          list(
            at(
              setting(settingsBlock(ENV, { state: { screen: { rise: 'green' } } }), 'rise'),
              'options',
            ),
          ).find((o) => at(o, 'selected')),
          'key',
        ),
        list(at(setting(ALL, 'flow'), 'options', 0, 'art', 'amounts')).map((a) => {
          const v = Number(at(a, 'value'))
          return [at(a, 'kind'), at(a, 'kind') === 'inflow' ? v >= 0 : v <= 0]
        }),
      ]).toEqual([
        ['玻璃', '海圖紙＊'],
        { key: 'surface', type: 'screen', value: 'glass' },
        ['surface', 'paper', '淨值'],
        ['紅漲綠跌＊', '綠漲紅跌'],
        'green',
        [
          ['inflow', true],
          ['outflow', true],
        ],
      ])
    })

    it('語言 → 每一種可以選的語系一個選項，畫面用的語系選取，樣子是一週的每一天照那一種語言寫，按了發出改畫面的選擇', () => {
      const locales = [
        { key: 'zh-TW' as const, name: '正體中文' },
        { key: 'en' as const, name: 'English' },
      ]
      const lg = setting(settingsBlock(ENV, { locales }), 'locale')
      expect([
        at(lg, 'name'),
        named(at(lg, 'options')),
        list(at(lg, 'options')).map((o) => list(at(o, 'art', 'names')).slice(0, 2)),
        at(lg, 'options', 1, 'on', 'press'),
      ]).toEqual([
        '語言',
        ['正體中文＊', 'English'],
        [
          ['週一', '週二'],
          ['Mon', 'Tue'],
        ],
        { key: 'locale', type: 'screen', value: 'en' },
      ])
    })

    it('這一本帳 → 一週由哪一天開始是一排七格，按了寫入帳本，類別的樣子是那一層的科目，歸帳的單位寫成它的淨值、下面一列打開挑選', () => {
      const wk = setting(ALL, 'week')
      const lv = setting(ALL, 'level')
      const un = setting(ALL, 'unit')
      expect([
        at(wk, 'ui'),
        list(at(wk, 'options')).map((o) => at(o, 'name')),
        at(wk, 'columns'),
        at(
          list(at(wk, 'options')).find((o) => at(o, 'selected')),
          'name',
        ),
        at(wk, 'options', 2, 'on', 'press'),
        list(at(lv, 'options', 0, 'art', 'names')).length > 0,
        at(lv, 'options', 0, 'on', 'press', 'action', 'body', 'level'),
        at(un, 'hero', 'art', 'amount', 'unit'),
        at(un, 'open', 'on', 'press'),
        settingsBlock(ENV, { open: 'unit' }).name,
      ]).toEqual([
        'choice',
        ['一', '二', '三', '四', '五', '六', '日'],
        7,
        '一',
        {
          action: { body: { level: 2, unit: 'TWD', week: 'WE' }, kind: 'ledger', write: 'update' },
          type: 'write',
        },
        true,
        1,
        'TWD',
        { type: 'open', what: 'unit' },
        '選擇歸帳的單位',
      ])
    })

    it('標籤那一頁 → 用過的標籤一個一列寫用過幾次，右邊是改名與危險的垃圾桶，改名彈出一格輸入', () => {
      const tg = settingsBlock(ENV, { open: 'tags' })
      const row = at(tg.body[0], 'rows', 0)
      const tag = String(at(row, 'key'))
      const rn = settingsBlock(ENV, { open: 'tags', renaming: tag })
      expect([
        tg.name,
        list(at(tg.body[0], 'rows')).length > 0,
        list(at(row, 'act')).map((a) => at(a, 'on', 'press', 'type')),
        at(row, 'act', 1, 'kind'),
        at(row, 'act', 1, 'on', 'press'),
        rn.pop?.name?.startsWith('把 '),
        rn.pop?.body[0]?.ui,
        at(rn.pop?.body[0], 'on', 'change'),
      ]).toEqual([
        '標籤',
        true,
        ['renaming', 'open'],
        'danger',
        { tag, type: 'open', what: 'dropTag' },
        true,
        'input',
        { from: tag, type: 'renameTag' },
      ])
    })

    it('島嶼的配置 → 沒有調過時是預設，每一個是滑桿，改了發出改配置的事件，調過的讀狀態，目標的月數愈少走得愈多', () => {
      const freedom = (n: number): unknown =>
        setting(settingsBlock(ENV, { state: { config: { freedom: n } } }), 'freedom')
      expect([
        ['freedom', 'buffer', 'fogDays'].map((k) =>
          ['ui', 'value', 'min', 'max']
            .map((f) => at(setting(ALL, k), f))
            .concat([at(setting(ALL, k), 'preview', 'kind')]),
        ),
        at(setting(ALL, 'freedom'), 'on', 'change'),
        at(freedom(100), 'value'),
        Number(at(freedom(1), 'preview', 'value')) >=
          Number(at(setting(ALL, 'freedom'), 'preview', 'value')),
      ]).toEqual([
        [
          ['slider', 300, 1, 1200, 'progress'],
          ['slider', 0.8, 0, 1, 'meter'],
          ['slider', 35, 1, 365, 'chips'],
        ],
        { key: 'freedom', type: 'config' },
        100,
        true,
      ])
    })

    it('島主選熊貓戴皇冠 → 物種、衣服、頭飾與道具各一排，每一個是換上那一樣之後的島主，換穿戴的拍全身，按了改畫面的選擇', () => {
      const st = settingsBlock(ENV, { state: { screen: { headwear: 'crown', keeper: 'panda' } } })
      const look = {
        headwear: 'crown',
        keeper: 'panda',
        outfit: SCREEN.outfit,
        prop: SCREEN.prop,
      }
      const rows = ['keeper', 'outfit', 'headwear', 'prop'].map((k) => setting(st, k))
      expect([
        rows.map((r) => list(at(r, 'options')).length),
        rows.map((r) =>
          at(
            list(at(r, 'options')).find((o) => at(o, 'selected')),
            'name',
          ),
        ),
        rows.map((r) => at(r, 'options', 1, 'art')),
        at(rows[3], 'options', 9, 'on', 'press'),
      ]).toEqual([
        [KEEPERS.length, KEEPER_OUTFITS.length, KEEPER_HEADWEAR.length, KEEPER_PROPS.length],
        ['熊貓', '日常', '皇冠', '不拿'],
        [
          { kind: 'keeper', name: '熊', value: { ...look, keeper: 'bear' } },
          { kind: 'keeper', name: '日常', value: { ...look, outfit: 'daily' }, whole: true },
          { kind: 'keeper', name: '兜帽', value: { ...look, headwear: 'hood' }, whole: true },
          { kind: 'keeper', name: '望遠鏡', value: { ...look, prop: 'telescope' }, whole: true },
        ],
        { key: 'prop', type: 'screen', value: 'key' },
      ])
    })

    it('建築風格選泰式 → 有預覽的選項，選取現在的那一種，每一種寫它的建築、橋與船，按了改畫面的選擇', () => {
      const s = setting(settingsBlock(ENV, { state: { screen: { style: 'thai' } } }), 'style')
      expect([
        at(s, 'ui'),
        list(at(s, 'options')).length,
        at(
          list(at(s, 'options')).find((o) => at(o, 'selected')),
          'name',
        ),
        at(s, 'options', 0, 'on', 'press'),
        at(s, 'options', 0, 'note'),
      ]).toEqual([
        'looks',
        STYLES.length,
        '泰式',
        { key: 'style', type: 'screen', value: 'neoclassical' },
        '列柱與三角楣・欄杆石橋・三桅帆船',
      ])
    })

    it('沒有存過成就卡的鍵 → 梯子上的風格與島主、任務給的道具鎖住，說明寫解鎖的條件，原有的可以選', () => {
      const st = settingsBlock(ENV, { state: {} })
      const option = (row: string, key: string): unknown =>
        list(at(setting(st, row), 'options')).find((o) => at(o, 'key') === key)
      expect([
        ['locked', 'note'].map((k) => at(option('style', 'futurist'), k)),
        ['locked', 'note'].map((k) => at(option('keeper', 'cat'), k)),
        ['locked', 'note'].map((k) => at(option('prop', 'pouch'), k)),
        at(option('style', 'neoclassical'), 'locked'),
        at(option('prop', 'telescope'), 'locked'),
      ]).toEqual([
        [true, '再到過 275 個成就卡的門檻'],
        [true, '再到過 10 個成就卡的門檻'],
        [true, '完成一次任務「往來兩清」'],
        undefined,
        undefined,
      ])
    })

    it('關於 → 開頭寫 Hoya 與應用程式的版本號，有 commit 時接著寫在括號裡，沒有 commit 時只寫版本號', async () => {
      const aboutWith = async (commit: string): Promise<string> => {
        vi.resetModules()
        vi.doMock('@/constants/site', async (importOriginal) =>
          Object.assign({}, await importOriginal(), { APP_COMMIT: commit, APP_VERSION: '3.0.0' }),
        )
        const page = (await import('../forms')).settingsBlock(ENV, { closed: ['ledger'] })
        return String(at(setting(page, 'about'), 'text')).split('・')[0] ?? ''
      }
      const texts = [await aboutWith('a1b2c3d'), await aboutWith('')]
      vi.doUnmock('@/constants/site')
      vi.resetModules()
      expect(texts).toEqual(['關於：Hoya v3.0.0 (a1b2c3d)', '關於：Hoya v3.0.0'])
    })
  })
})
