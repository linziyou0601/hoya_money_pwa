/** webmcp.ts 的測試：工具接上頁面的狀態機與虛構的帳本，每一個工具照參數做，寫入之後讀回來；參數不合格、寫入的檢查不通過與沒有寫上時照語系交回問題；模擬的 document.modelContext 收下登記的工具，沒有時不登記 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AppConfig, AppEvent, AppState, From, ScreenView } from '@/types/app'
import type { AgentTool, ToolApp } from '@/types/tool'

import { say } from '@/__fixtures__/say'
import { lensLedger, lensMarket, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { spaceOf } from '@/__fixtures__/space'
import { NOW } from '@/__fixtures__/widgetEnv'
import { WEBMCP_TOOLS } from '@/constants/webmcp'
import { run, screenOf, start } from '@/utils/pages/app'

import { registerTools, toolsOf } from '../webmcp'

/** 登記的每一個工具與它的取消信號 */
const registered: Array<{ tool: unknown; signal: unknown }> = []

/** 一筆合格的明細 */
const LINE = { amount: 100, from: 'opening', to: 'bankA', unit: 'TWD' }

/** 設定：台北的今天與虛構的市場，字照正體中文；儲存空間每一個應用程式各開一個 */
const CONFIG: Omit<AppConfig, 'space'> = {
  locale: 'zh-TW',
  locales: [],
  market: lensMarket(),
  now: NOW,
  plugs: [],
  say,
  today: TODAY,
  tz: TZ,
}

/** 模擬的瀏覽器：document.modelContext 收下每一個登記的工具 */
function stubContext(): void {
  vi.stubGlobal('document', {
    modelContext: {
      registerTool: async (tool: unknown, options: { signal: unknown }) => {
        registered.push({ signal: options.signal, tool })
      },
    },
  })
}

/**
 * 接上頁面的狀態機的應用程式：送出的事件照狀態機做，畫面照狀態算，同一個狀態算一次，儲存空間是空的。
 * @param reject 送出的事件不做
 * @returns 應用程式、送出的每一個事件和它從哪一塊來，與現在的狀態
 */
function appOf(reject = false): {
  app: ToolApp
  sent: Array<[AppEvent, From]>
  state: () => AppState
} {
  let state = start(lensLedger(), { ...CONFIG, space: spaceOf({}, () => 0.5) })
  let shown: { state: AppState; view: ScreenView } | undefined
  const sent: Array<[AppEvent, From]> = []
  const view = (): ScreenView => {
    if (shown?.state !== state) shown = { state, view: screenOf(state) }
    return shown.view
  }
  const send = async (e: AppEvent, where: From): Promise<void> => {
    sent.push([e, where])
    if (!reject) state = await run(state, e, where)
  }
  return { app: { send, view }, sent, state: () => state }
}

/**
 * 叫一個工具。
 * @param tools 每一個工具
 * @param name 工具的名稱
 * @param input 參數
 * @returns 工具交回的值
 */
async function call(tools: AgentTool[], name: string, input: unknown = {}): Promise<unknown> {
  return tools.find((t) => t.name === name)?.execute(input)
}

/**
 * 交回的值裡的一個欄位。
 * @param value 交回的值
 * @param key 欄位
 * @returns 那一個欄位的值
 */
function field(value: unknown, key: string): unknown {
  return Reflect.get(Object(value), key)
}

describe('webmcp.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    registered.length = 0
  })

  describe('toolsOf', () => {
    it('每一個工具 → 定義照常數，讀的在前、寫的在後；還沒打開、參數寫成一筆資料以外的值時交回問題', async () => {
      const tools = toolsOf(appOf().app)
      const closed = toolsOf({ send: async () => undefined, view: () => undefined })
      expect([
        tools.map((t) => t.name),
        tools.every((t) => typeof t.execute === 'function'),
        await call(closed, WEBMCP_TOOLS.summary.name),
        await call(closed, WEBMCP_TOOLS.sync.name),
        await call(tools, WEBMCP_TOOLS.item.name, null),
      ]).toEqual([
        Object.values(WEBMCP_TOOLS).map((t) => t.name),
        true,
        { problems: ['應用程式還沒打開'] },
        { problems: ['應用程式還沒打開'] },
        { problems: ['參數 input 不合格'] },
      ])
    })

    it('讀帳本的摘要 → 歸帳的單位、科目與它持有與否、單位、交易的數量與內建的鏡頭的名稱照語系', async () => {
      const summary = await call(toolsOf(appOf().app), WEBMCP_TOOLS.summary.name)
      expect(summary).toMatchObject({
        entries: { count: 32 },
        lenses: expect.arrayContaining([{ id: '@netWorth', name: '淨值' }]),
        nodes: expect.arrayContaining([
          expect.objectContaining({ held: true, id: 'bankA' }),
          expect.objectContaining({ held: false, id: 'income', up: null }),
        ]),
        today: '2026-12-07',
        unit: 'TWD',
        units: expect.arrayContaining([expect.objectContaining({ code: 'USD' })]),
      })
    })

    it('讀寫法 → 每一種東西的欄位與識別、鏡頭的參數的種類、算式的函式照語系與讀得到的名稱、可以填的值', async () => {
      const formats = await call(toolsOf(appOf().app), WEBMCP_TOOLS.formats.name)
      const functions = field(field(formats, 'formula'), 'functions')
      expect([
        field(field(formats, 'fields'), 'line'),
        field(formats, 'ids'),
        field(field(field(formats, 'lens'), 'where'), 'under'),
        field(field(field(formats, 'lens'), 'paramKinds'), 'node'),
        Array.isArray(functions) && functions.find((f) => field(f, 'name') === 'sum'),
        field(field(field(formats, 'formula'), 'names'), 'amount'),
        field(field(formats, 'values'), 'week'),
      ]).toEqual([
        ['from', 'to', 'amount', 'unit', 'toAmount?', 'toUnit?', 'on?', 'tags?'],
        { entry: 'id', lens: 'id', node: 'id', rule: 'id', source: 'key', unit: 'code' },
        ['node'],
        expect.stringContaining('lower nodes'),
        expect.objectContaining({ name: 'sum', signature: expect.any(String) }),
        expect.any(String),
        ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'],
      ])
    })

    it('讀一樣東西 → 交易、單位、內建的鏡頭與設定的全部內容；不在帳本裡與種類不合格時交回問題', async () => {
      const tools = toolsOf(appOf().app)
      const read = (input: unknown): Promise<unknown> => call(tools, WEBMCP_TOOLS.item.name, input)
      const ledger = lensLedger()
      expect([
        await read({ id: 'e5', kind: 'entry' }),
        await read({ id: 'USD', kind: 'unit' }),
        field(field(await read({ id: '@netWorth', kind: 'lens' }), 'item'), 'name'),
        await read({ kind: 'ledger' }),
        await read({ id: 'nowhere', kind: 'node' }),
        await read({ id: 'e5', kind: 'note' }),
      ]).toEqual([
        { item: ledger.entries.find((e) => e.id === 'e5'), kind: 'entry' },
        { item: ledger.units.find((u) => u.code === 'USD'), kind: 'unit' },
        '淨值',
        { item: { level: ledger.level, unit: 'TWD', week: 'MO' }, kind: 'ledger' },
        { problems: [expect.stringContaining('nowhere')] },
        { problems: ['參數 kind 不合格'] },
      ])
    })

    it('找交易 → 備註的字、科目、標籤與期間照篩選，新的在前，一次一頁；沒有期間時含今天以後的交易', async () => {
      const tools = toolsOf(appOf().app)
      const find = async (input: unknown): Promise<unknown> => {
        const found = await call(tools, WEBMCP_TOOLS.search.name, input)
        const entries = field(found, 'entries')
        return [
          field(found, 'total'),
          Array.isArray(entries) ? entries.map((e) => field(e, 'id')) : entries,
        ]
      }
      expect([
        await find({ text: '咖啡' }),
        await find({ tags: ['旅行'] }),
        await find({ nodes: ['friend2'] }),
        await find({ since: '2026-12-01', until: '2026-12-31' }),
        await find({ limit: 2, offset: 1 }),
        await find({ limit: 0 }),
      ]).toEqual([
        [4, ['e25', 'e21', 'e17', 'e5']],
        [2, ['e20', 'e9']],
        [2, ['e24', 'e19']],
        [4, ['e32', 'e31', 'e30', 'e2']],
        [32, ['e31', 'e30']],
        [undefined, undefined],
      ])
    })

    it('列出規則 → 到期與預計的每一期與入帳時的明細，要填參數的範本沒有期；不在帳本裡的規則交回問題', async () => {
      const tools = toolsOf(appOf().app)
      const listed = await call(tools, WEBMCP_TOOLS.rules.name, { days: 20 })
      const rules = field(listed, 'rules')
      expect([
        field(listed, 'until'),
        Array.isArray(rules) && rules.map((r) => [field(r, 'id'), field(r, 'periods')]),
        await call(tools, WEBMCP_TOOLS.rules.name, { rule: 'nothing' }),
      ]).toEqual([
        '2026-12-27',
        [
          [
            'salary',
            [
              {
                day: '2026-12-05',
                lines: [{ amount: 60000, from: 'salary', to: 'bankA', unit: 'TWD' }],
                note: '薪資',
                state: 'due',
              },
            ],
          ],
          [
            'sub',
            [
              {
                day: '2026-12-20',
                lines: [{ amount: 390, from: 'cardX', to: 'fun', unit: 'TWD' }],
                note: '串流訂閱',
                state: 'planned',
              },
            ],
          ],
          ['loan', [expect.objectContaining({ day: '2026-12-10', state: 'planned' })]],
          ['coffee', []],
        ],
        { problems: [expect.stringContaining('nothing')] },
      ])
    })

    it('讀一個鏡頭的結果 → 今天所在的那一段的值與每一列；不在帳本裡的鏡頭與單位交回問題', async () => {
      const tools = toolsOf(appOf().app)
      const read = (input: unknown): Promise<unknown> => call(tools, WEBMCP_TOOLS.lens.name, input)
      expect([
        await read({ lens: '@netWorth' }),
        field(await read({ lens: '@netWorth', unit: 'USD' }), 'unit'),
        await read({ lens: '@nothing' }),
        await read({ lens: '@netWorth', unit: 'XYZ' }),
      ]).toEqual([
        expect.objectContaining({
          id: '@netWorth',
          name: '淨值',
          rows: expect.any(Array),
          unit: 'TWD',
          value: expect.any(Number),
        }),
        'USD',
        { problems: [expect.stringContaining('@nothing')] },
        { problems: ['參數 unit 不合格'] },
      ])
    })

    it('不存檔的鏡頭 → 照參數求值，交回和讀鏡頭相同的結果；寫法不合時交回檢查的問題', async () => {
      const tools = toolsOf(appOf().app)
      const food = {
        in: 'TWD',
        range: { span: { since: '2026-10-01', until: '$until' } },
        take: 'sum(amount)',
        where: { under: ['food'] },
      }
      const evaluated = await call(tools, WEBMCP_TOOLS.evaluate.name, {
        lens: food,
        params: { until: '2026-10-31' },
      })
      const refused = await call(tools, WEBMCP_TOOLS.evaluate.name, {
        lens: { ...food, take: 'sum(amount' },
      })
      expect([
        field(evaluated, 'value'),
        field(evaluated, 'unit'),
        Array.isArray(field(refused, 'problems')),
      ]).toEqual([950, 'TWD', true])
    })

    it('讀價格 → 期間的每一天的價格、計價的單位與換成的值；不在帳本裡的單位與倒過來的期間交回問題', async () => {
      const tools = toolsOf(appOf().app)
      const read = (input: unknown): Promise<unknown> =>
        call(tools, WEBMCP_TOOLS.prices.name, input)
      const usd = await read({ since: '2026-12-01', unit: 'USD' })
      const days = field(usd, 'days')
      expect([
        field(usd, 'in'),
        Array.isArray(days) && days.map((d) => field(d, 'day')),
        Array.isArray(days) && typeof field(days[0], 'value'),
        await read({ unit: 'XYZ' }),
        await read({ since: '2026-12-07', unit: 'USD', until: '2026-12-01' }),
      ]).toEqual([
        'TWD',
        [
          '2026-12-01',
          '2026-12-02',
          '2026-12-03',
          '2026-12-04',
          '2026-12-05',
          '2026-12-06',
          '2026-12-07',
        ],
        'number',
        { problems: ['參數 unit 不合格'] },
        { problems: ['參數 since 不合格'] },
      ])
    })

    it('記一筆 → 參數不合格、寫入的檢查不通過時交回問題，不送出；合格時以 AI 代理的身分送出，讀回來是同一筆；送出之後帳本沒有它時交回沒有寫上', async () => {
      const { app, sent } = appOf()
      const tools = toolsOf(app)
      const record = (input: unknown): Promise<unknown> =>
        call(tools, WEBMCP_TOOLS.entry.name, input)
      const missing = await record({ lines: [] })
      const badAmount = await record({ lines: [{ ...LINE, amount: '100' }] })
      const unknown = await record({ lines: [{ ...LINE, to: 'nowhere' }] })
      const before = sent.length
      const done = await record({ at: '2026-12-07T01:00:00Z', lines: [LINE], note: '代記' })
      const id = field(done, 'id')
      const back = await call(tools, WEBMCP_TOOLS.item.name, { id, kind: 'entry' })
      expect([
        missing,
        badAmount,
        Array.isArray(field(unknown, 'problems')),
        before,
        sent.at(-1)?.[1],
        field(done, 'sync'),
        field(back, 'item'),
        await call(toolsOf(appOf(true).app), WEBMCP_TOOLS.entry.name, { lines: [LINE] }),
      ]).toEqual([
        { problems: ['參數 lines 不合格'] },
        { problems: ['參數 lines[0].amount 不合格'] },
        true,
        0,
        'agent',
        expect.any(String),
        { at: '2026-12-07T01:00:00.000Z', id, lines: [LINE], note: '代記' },
        expect.objectContaining({ problems: ['沒有寫進帳本，請在應用程式裡確認'] }),
      ])
    })

    it('寫入 → 新增、修改、刪除科目，併入科目、標籤改名與刪除標籤，修改設定，刪除規則時交易留著，寫入之後讀回來', async () => {
      const tools = toolsOf(appOf().app)
      const write = (input: unknown): Promise<unknown> =>
        call(tools, WEBMCP_TOOLS.write.name, input)
      const read = (input: unknown): Promise<unknown> =>
        call(tools, WEBMCP_TOOLS.item.name, input).then((r) => field(r, 'item') ?? r)
      const tagged = async (tag: string): Promise<unknown> =>
        field(await call(tools, WEBMCP_TOOLS.search.name, { tags: [tag] }), 'total')
      const pets = { id: 'pets', name: '寵物', up: 'expense' }
      const added = await write({ body: pets, kind: 'node', op: 'add' })
      await write({ body: { ...pets, name: '毛孩' }, kind: 'node', op: 'update' })
      const renamed = await read({ id: 'pets', kind: 'node' })
      await write({ id: 'pets', kind: 'node', op: 'remove' })
      const gone = await read({ id: 'pets', kind: 'node' })
      await write({ from: 'friend2', op: 'merge', to: 'friend' })
      const merged = field(
        await call(tools, WEBMCP_TOOLS.search.name, { nodes: ['friend'] }),
        'total',
      )
      await write({ from: '旅行', op: 'renameTag', to: 'trip' })
      const trips = [await tagged('旅行'), await tagged('trip')]
      await write({ op: 'removeTag', tag: 'trip' })
      await write({ body: { level: 2, unit: 'TWD', week: 'SU' }, kind: 'ledger', op: 'update' })
      await write({ id: 'sub', kind: 'rule', op: 'remove' })
      expect([
        field(added, 'id'),
        field(renamed, 'name'),
        gone,
        merged,
        trips,
        await tagged('trip'),
        await read({ kind: 'ledger' }),
        field(await read({ id: 'e10', kind: 'entry' }), 'rule'),
        await write({ op: 'move' }),
      ]).toEqual([
        'pets',
        '毛孩',
        { problems: [expect.stringContaining('pets')] },
        3,
        [0, 2],
        0,
        { level: 2, unit: 'TWD', week: 'SU' },
        undefined,
        { problems: ['參數 op 不合格'] },
      ])
    })

    it('寫入的檢查不通過 → 交回帶位置的問題，不送出，帳本不動', async () => {
      const { app, sent, state } = appOf()
      const before = state().dev.file.ledger
      const refused = await call(toolsOf(app), WEBMCP_TOOLS.write.name, {
        body: { id: 'pets', name: '寵物', up: 'nowhere' },
        kind: 'node',
        op: 'add',
      })
      expect([Array.isArray(field(refused, 'problems')), sent, state().dev.file.ledger]).toEqual([
        true,
        [],
        before,
      ])
    })

    it('入帳 → 規則到期的那一期照範本記成一筆，帶著規則的戳記；沒有那一期時交回問題', async () => {
      const tools = toolsOf(appOf().app)
      const done = await call(tools, WEBMCP_TOOLS.realize.name, {
        day: '2026-12-05',
        rule: 'salary',
      })
      const back = await call(tools, WEBMCP_TOOLS.item.name, {
        id: field(done, 'id'),
        kind: 'entry',
      })
      expect([
        field(back, 'item'),
        await call(tools, WEBMCP_TOOLS.realize.name, { day: '2026-12-06', rule: 'salary' }),
      ]).toEqual([
        expect.objectContaining({
          lines: [{ amount: 60000, from: 'salary', to: 'bankA', unit: 'TWD' }],
          rule: 'salary',
        }),
        { problems: [expect.stringContaining('2026-12-06')] },
      ])
    })

    it('同步與備份 → 和按下那一顆相同，交回應用程式說的話與同步的狀態', async () => {
      const tools = toolsOf(appOf().app)
      const synced = await call(tools, WEBMCP_TOOLS.sync.name)
      const kept = await call(tools, WEBMCP_TOOLS.backup.name)
      expect([synced, field(kept, 'said')]).toEqual([
        { level: 'good', said: '上傳到儲存的地方了', sync: expect.any(String) },
        '備份了一份',
      ])
    })
  })

  describe('registerTools', () => {
    it('瀏覽器沒有 document.modelContext、信號已經取消 → 不登記', async () => {
      registerTools(appOf().app, new AbortController().signal)
      stubContext()
      const aborted = new AbortController()
      aborted.abort()
      registerTools(appOf().app, aborted.signal)
      await Promise.resolve()
      expect(registered).toEqual([])
    })

    it('有 document.modelContext → 照常數的名稱登記每一個工具，帶著取消的信號', async () => {
      stubContext()
      const signal = new AbortController().signal
      registerTools(appOf().app, signal)
      const names = Object.values(WEBMCP_TOOLS).map((t) => t.name)
      await vi.waitFor(() => expect(registered).toHaveLength(names.length))
      expect([
        registered.map((r) => Reflect.get(Object(r.tool), 'name')),
        registered.every((r) => r.signal === signal),
      ]).toEqual([names, true])
    })
  })
})
