/** market.ts 的測試：資料源的清單與接上、依照順序詢問、不合格的回答、問題寫錯、候選、記下來的市場、實作交出的回答怎麼組，例子與隨機的資料源 */

import { describe, expect, it, vi } from 'vitest'

import type { Bar } from '@/types/fact'
import type { Ledger, Source } from '@/types/ledger'
import type {
  ConnectedSource,
  KeptMarket,
  Market,
  MarketReader,
  Plug,
  PlugAnswers,
  PricePoint,
} from '@/types/market'

import examples from '@/__fixtures__/examples.json'
import { examplePlugs } from '@/__fixtures__/plugs'
import { intBetween, pick, type Random, randomOf } from '@/__fixtures__/random'
import { randomDay } from '@/__fixtures__/randomLedger'
import { say } from '@/__fixtures__/say'
import { BAR_SPANS, BUILTIN_MARKETS } from '@/constants/markets'

import { bookOf } from '../book'
import { dayNumber } from '../date'
import {
  asksOf,
  barsAnswerOf,
  barTimeOf,
  closesOf,
  connect,
  declaredOf,
  isIndexSymbol,
  isMarketKey,
  keptOf,
  keptWith,
  listOf,
  marketOf,
  marketsOf,
  priceAnswerOf,
  pricesOf,
  reachOf,
  readMarkets,
} from '../market'
import { message, MessageError } from '../message'

/** 一個問題：問哪一種、市場、代號、期間或那一天、長度與關鍵字 */
interface Ask {
  /** 問哪一種 */
  fn: string
  /** 市場 */
  market: string
  /** 代號 */
  symbol?: string
  /** 期間的第一天 */
  since?: string
  /** 期間的最後一天 */
  until?: string
  /** 只問那一天 */
  day?: string
  /** K 棒一根多長 */
  span?: string
  /** 關鍵字 */
  keyword?: string
}

/** 走一次：帳本裡的資料源、登記的實作、金鑰與問題 */
interface Walk {
  /** 帳本裡的資料源 */
  stored: Source[]
  /** 登記的實作 */
  plugs: Plug[]
  /** 這一台裝置的金鑰 */
  secrets?: Record<string, string>
  /** 問題 */
  ask: Ask
}

/** 走一次的結果：照清單的順序每一份資料源的結果與答案 */
interface Walked {
  /** 每一份資料源的鍵與結果 */
  steps: Array<[string, string]> | string
  /** 答案，K 棒寫成以什麼計價、幾根與最後一根 */
  answer: unknown
}

/** 一份隨機的回答：會交出什麼與合不合格 */
interface Answer {
  /** 哪一種 */
  kind: string
  /** 合格時的每一天的值 */
  rows: PricePoint[]
  /** 交出，或拋出錯誤 */
  give: () => unknown
}

/** 由接上的資料源建市場的做法 */
type Make = (sources: ConnectedSource[]) => Market

/** 由帳本裡的資料源、實作與金鑰建市場的做法 */
type MarketFrom = (stored: Source[], plugs: Plug[], secrets: Record<string, string>) => Market

/** 科目與單位的例子 */
const X = examples.examples2

/** 資料源的例子 */
const SRC = X.sources

/** 例子登記的實作 */
const { plugsOf } = examplePlugs()

/** 正體中文的執行環境：貨幣的名稱是正體中文 */
const TAIWAN: typeof Intl = Object.create(Intl, {
  DisplayNames: {
    value: class extends Intl.DisplayNames {
      /**
       * 不管要求的語系，一律用正體中文。
       * @param _locales 要求的語系
       * @param options 要寫出的名稱的種類
       */
      constructor(_locales: unknown, options: Intl.DisplayNamesOptions) {
        super('zh-TW', options)
      }
    },
  },
})

/** 只有例子的單位的帳本 */
const LEDGER: Ledger = {
  entries: [],
  lenses: [],
  level: 2,
  nodes: [],
  rules: [],
  sources: [],
  unit: 'TWD',
  units: X.units,
  week: 'MO',
}

/** 記下來的美元與以歐元計價的虛構公司 */
const KEPT: KeptMarket[] = [
  {
    market: 'fiat',
    quote: { market: 'fiat', symbol: 'TWD' },
    symbol: 'USD',
    values: [
      ['2026-12-01', 32],
      ['2026-12-05', 31],
    ],
  },
  {
    market: 'us',
    quote: { market: 'fiat', symbol: 'EUR' },
    symbol: 'EX',
    values: [['2026-12-01', 50]],
  },
]

/**
 * 在正體中文的執行環境裡做一件事。
 * @param run 要做的事
 * @returns 那件事的結果
 */
async function inTaiwan<T>(run: () => Promise<T>): Promise<T> {
  vi.stubGlobal('Intl', TAIWAN)
  try {
    return await run()
  } finally {
    vi.unstubAllGlobals()
  }
}

/**
 * 問一個問題，沒有寫的期間與長度照例子的預設。
 * @param market 市場
 * @param ask 問題
 * @returns 答案
 */
async function asked(market: Market, ask: Ask): Promise<unknown> {
  const symbol = ask.symbol ?? ''
  if (ask.fn === 'candidates') return market.candidates(ask.market, ask.keyword ?? '')
  if (ask.fn === 'price')
    return market.price(
      ask.market,
      symbol,
      ask.since ?? ask.day ?? X.today,
      ask.until ?? ask.day ?? X.today,
    )
  const span = BAR_SPANS.find((s) => s === (ask.span ?? SRC.bars.span)) ?? 'day'
  return market.bars(
    ask.market,
    symbol,
    ask.since ?? SRC.bars.since,
    ask.until ?? SRC.bars.until,
    span,
  )
}

/**
 * 走一次：照清單的順序列出每一份資料源，接不上的寫原因，被問到的寫有或沒有，問到答得出來的那一份為止。
 * @param w 走一次的資料
 * @param make 建市場的做法
 * @returns 每一份的結果與答案
 */
async function walk(w: Walk, make: Make = marketOf): Promise<Walked> {
  const calls: string[] = []
  const conn = connect(listOf(w.stored, w.plugs), w.plugs, w.secrets)

  // 每一份接上的資料源包一層，記下被問到的，答不出這個問題的也算
  const tracked = conn.map((c): ConnectedSource => {
    if ('why' in c) return c
    const answers: PlugAnswers = {
      bars: async (...q) => {
        calls.push(c.key)
        return c.bars?.(...q)
      },
      candidates: async (...q) => {
        calls.push(c.key)
        return (await c.candidates?.(...q)) ?? []
      },
      price: async (...q) => {
        calls.push(c.key)
        return c.price?.(...q)
      },
    }
    return { key: c.key, ...answers }
  })
  const a = await asked(make(tracked), w.ask)

  // 照清單的順序列出每一份
  const steps: Array<[string, string]> = []
  for (const c of conn) {
    if ('why' in c) {
      steps.push([c.key, say(message(`problems.${c.why}`))])
      continue
    }
    if (!calls.includes(c.key)) break
    const hit = (Array.isArray(a) ? a.length > 0 : a !== undefined) && calls.at(-1) === c.key
    steps.push([c.key, hit ? '有' : '沒有'])
    if (hit) break
  }
  const bars =
    typeof a === 'object' && a !== null && 'bars' in a && Array.isArray(a.bars) ? a.bars : undefined
  const quote = typeof a === 'object' && a !== null && 'quote' in a ? a.quote : undefined
  return { answer: bars ? { last: bars.at(-1), n: bars.length, quote } : (a ?? null), steps }
}

/**
 * 一份壞掉的實作：每一個問題都交出同一樣東西，或拋出錯誤。
 * @param gives 交出的東西，寫成 throw 時拋出錯誤
 * @returns 實作
 */
function brokenPlug(gives: unknown): Plug {
  const give = async () => {
    if (gives === 'throw') throw new Error('壞了')
    return JSON.parse(JSON.stringify(gives))
  }
  return {
    connect: () => ({ bars: give, candidates: give, price: give }),
    fields: { secret: false, url: false },
    key: 'broken',
    markets: [],
    on: true,
  }
}

/**
 * 走一次不合格的例子：壞掉的實作排在第一，接著是例子裡答得出來的那一份。
 * @param next 接著的實作的鍵
 * @param ask 問題
 * @param gives 壞掉的實作交出的
 * @param make 建市場的做法
 * @returns 每一份的結果與答案，拋出錯誤時寫拋出的字
 */
async function walkBroken(
  next: string,
  ask: Ask,
  gives: unknown,
  make: Make = marketOf,
): Promise<Walked> {
  try {
    return await walk({ ask, plugs: [brokenPlug(gives), ...plugsOf([next])], stored: [] }, make)
  } catch (e) {
    return { answer: null, steps: `拋出：${e instanceof Error ? e.message : String(e)}` }
  }
}

/**
 * 問一個問題時拋出的字。
 * @param run 問一個問題
 * @returns 拋出的那一句字，沒有拋出時寫沒有拋出
 */
async function rejectedText(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
    return '沒有拋出'
  } catch (e) {
    return e instanceof MessageError ? say(e.detail) : String(e)
  }
}

/**
 * 遇到錯誤就停的市場：照順序問，第一個有回答的是答案，不接住錯誤。
 * @param sources 接上的資料源
 * @returns 市場
 */
function noCatch(sources: ConnectedSource[]): Market {
  const open = sources.flatMap((s) => ('why' in s ? [] : [s]))
  return {
    ...marketOf(sources),
    bars: async (...q) => {
      for (const s of open) {
        const a = await s.bars?.(...q)
        if (a) return a
      }
      return undefined
    },
    price: async (...q) => {
      for (const s of open) {
        const a = await s.price?.(...q)
        if (a) return a
      }
      return undefined
    },
  }
}

/**
 * 不檢查回答的市場：接住錯誤，第一個有回答的是答案，不濾期間。
 * @param sources 接上的資料源
 * @returns 市場
 */
function noCheck(sources: ConnectedSource[]): Market {
  const open = sources.flatMap((s) => ('why' in s ? [] : [s]))
  const tryOr = async <T>(run: () => Promise<T> | undefined): Promise<T | undefined> => {
    try {
      return await run()
    } catch {
      return undefined
    }
  }
  return {
    ...marketOf(sources),
    bars: async (...q) => {
      for (const s of open) {
        const a = await tryOr(() => s.bars?.(...q))
        if (a?.bars?.length) return a
      }
      return undefined
    },
    price: async (...q) => {
      for (const s of open) {
        const a = await tryOr(() => s.price?.(...q))
        if (a) return a
      }
      return undefined
    },
  }
}

/**
 * 一份隨機的回答：合格的是由早到晚、日不重複、值大於 0 的幾筆，其餘是各種不合格的。
 * @param random 亂數的來源
 * @returns 回答
 */
function randomAnswer(random: Random): Answer {
  const days = [
    ...new Set(Array.from({ length: intBetween(random, 1, 8) }, () => randomDay(random))),
  ].sort()
  const rows = days.map((d): PricePoint => [d, Number((10 ** (random() * 6 - 3)).toPrecision(4))])
  const quote = { market: 'fiat', symbol: 'TWD' }
  const kinds = [
    'good',
    'good',
    'good',
    'none',
    'throw',
    'string',
    'noQuote',
    'unsorted',
    'zero',
    'negative',
    'text',
    'twice',
    'empty',
  ]
  const kind = pick(random, kinds)
  const bad: Record<string, unknown> = {
    empty: { quote, values: [] },
    negative: { quote, values: rows.map(([d]) => [d, -1]) },
    none: null,
    noQuote: { values: rows },
    string: '沒有資料',
    text: { quote, values: rows.map(([d]) => [d, '31']) },
    twice: { quote, values: [rows[0], rows[0]] },
    unsorted: { quote, values: [...rows, rows[0]] },
    zero: { quote, values: rows.map(([d], i) => [d, i ? 1 : 0]) },
  }
  const give = (): unknown => {
    if (kind === 'throw') throw new Error('連不上')
    return kind === 'good' ? { quote, values: rows } : bad[kind]
  }
  return { give, kind, rows }
}

/**
 * 期間裡的每一筆加上期間開始以前最近的一筆，手寫的定義。
 * @param rows 每一天的值
 * @param since 期間的第一天
 * @param until 期間的最後一天
 * @returns 留下的值
 */
function inPeriod(rows: PricePoint[], since: string, until: string): PricePoint[] {
  return [
    ...rows.filter(([d]) => d < since).slice(-1),
    ...rows.filter(([d]) => d >= since && d <= until),
  ]
}

/**
 * 市場：實作交出什麼都接得住，依照順序詢問接上的資料源，交出第一個合格的回答裡期間的每一筆加上期間開始以前最近的一筆。
 * @param impl 要檢查的市場的做法
 * @returns 第一個反例，每一組都成立時是沒有
 */
async function marketCounterexample(impl: MarketFrom): Promise<string | undefined> {
  for (let seed = 1; seed <= 20_000; seed++) {
    const random = randomOf(seed)
    const made = Array.from({ length: intBetween(random, 1, 5) }, (_, i) => {
      const answer = randomAnswer(random)
      const fields = { secret: random() < 0.2, url: random() < 0.2 }
      const plug: Plug = {
        connect: () => ({ price: async () => JSON.parse(JSON.stringify(answer.give() ?? null)) }),
        fields,
        key: `k${i}`,
        markets: [BUILTIN_MARKETS.fiat],
        on: random() < 0.8,
      }
      return { answer, plug }
    })
    const plugs = made.map((m) => m.plug)
    const stored: Source[] = plugs
      .filter(() => random() < 0.6)
      .map((p) => ({
        key: p.key,
        on: random() < 0.8,
        rank: intBetween(random, 1, 4),
        ...(random() < 0.7 ? { url: 'https://example.invalid' } : {}),
      }))
      .concat(random() < 0.2 ? [{ key: 'gone', on: true, rank: 0 }] : [])
    const secrets = Object.fromEntries(plugs.filter(() => random() < 0.7).map((p) => [p.key, 'x']))
    const [since = '', until = ''] = [randomDay(random), randomDay(random)].sort()

    // 手寫的順序：帳本裡的依照 rank 與鍵，帳本裡沒有的排在後面、使用預設的開關
    const order = [
      ...[...stored].sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : 1)),
      ...plugs
        .filter((p) => !stored.some((s) => s.key === p.key))
        .map((p) => ({ key: p.key, on: p.on, url: undefined })),
    ]
    let want: PricePoint[] | undefined
    for (const s of order) {
      const m = made.find((x) => x.plug.key === s.key)
      if (
        !m ||
        !s.on ||
        (m.plug.fields.url && !s.url) ||
        (m.plug.fields.secret && !secrets[s.key]) ||
        m.answer.kind !== 'good'
      )
        continue
      const rows = inPeriod(m.answer.rows, since, until)
      if (rows.length) {
        want = rows
        break
      }
    }

    // 問一次
    let got: PricePoint[] | undefined
    try {
      got = (await impl(stored, plugs, secrets).price('fiat', 'USD', since, until))?.values
    } catch {
      return `實作 ${JSON.stringify(made.map((m) => m.answer.kind))} 時拋出錯誤`
    }
    if (JSON.stringify(got) !== JSON.stringify(want))
      return `種子 ${seed}：應該是 ${JSON.stringify(want)}，交出 ${JSON.stringify(got)}`
  }
  return undefined
}

/**
 * 記下來的市場：讀出記進去的那一個東西在期間裡的每一筆，加上期間開始以前最近的一筆，不合格的那一筆當成沒有記過，同一個東西採用合格的最後一筆。
 * @param impl 要檢查的記下來的市場的做法
 * @returns 第一個反例，每一份都成立時是沒有
 */
function keptMarketCounterexample(
  impl: (kept: readonly unknown[]) => MarketReader,
): string | undefined {
  const symbols = ['AAB', 'AAC', 'AAD']
  for (let seed = 1; seed <= 20_000; seed++) {
    const random = randomOf(seed)
    const made = Array.from({ length: intBetween(random, 0, 5) }, () => {
      const answer = randomAnswer(random)
      const symbol = pick(random, symbols)
      let r: unknown
      try {
        r = answer.give()
      } catch {
        r = null
      }
      return {
        answer,
        record: typeof r === 'object' && r !== null ? { market: 'fiat', symbol, ...r } : r,
        symbol,
      }
    })
    const [since = '', until = ''] = [randomDay(random), randomDay(random)].sort()
    const kept = impl(made.map((m) => m.record))
    for (const symbol of symbols) {
      const last = made.filter((m) => m.symbol === symbol && m.answer.kind === 'good').at(-1)
      const rows = last ? inPeriod(last.answer.rows, since, until) : []
      const want = rows.length ? rows : undefined
      const got = kept.price('fiat', symbol, since, until)?.values
      if (JSON.stringify(got) !== JSON.stringify(want))
        return `種子 ${seed} 讀 ${symbol}：應該是 ${JSON.stringify(want)}，交出 ${JSON.stringify(got)}`
    }
  }
  return undefined
}

/**
 * 一筆只有一條明細的交易。
 * @param id 識別
 * @param at 發生的那一刻
 * @param unit 單位
 * @param on 歸帳的日期
 * @returns 交易
 */
function entryOf(id: string, at: string, unit: string, on?: string): Ledger['entries'][number] {
  return {
    at,
    id,
    lines: [{ amount: 1, from: 'a', to: 'b', unit, ...(on ? { on } : {}) }],
    note: '',
  }
}

describe('market.ts', () => {
  describe('isMarketKey', () => {
    it('小寫的識別、大寫、數字開頭與空的 → 只有前者是市場的鍵', () => {
      expect(['jp', 'lse2', 'JP', '2x', ''].map(isMarketKey)).toEqual([
        true,
        true,
        false,
        false,
        false,
      ])
    })
  })

  describe('readMarkets', () => {
    it('沒有宣告與合格的一串 → 每一個市場；鍵重複、和內建的重複、少了名稱或寫法讀不懂 → 寫是第幾個', () => {
      const jp = { key: 'jp', name: '東京', symbol: '[0-9]{4}' }
      const problemOf = (value: unknown): unknown => {
        const r = readMarkets(value)
        return 'problem' in r ? say(r.problem) : r.markets
      }
      expect([
        problemOf(undefined),
        problemOf([jp, { ...jp, key: 'hk', extra: 1 }]),
        problemOf([jp, jp]),
        problemOf([{ ...jp, key: 'fiat' }]),
        problemOf([{ ...jp, name: ' ' }]),
        problemOf([{ ...jp, symbol: '(' }]),
        problemOf({}),
      ]).toEqual([
        [],
        [jp, { ...jp, key: 'hk' }],
        '宣告的第 2 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複',
        '宣告的第 1 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複',
        '宣告的第 1 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複',
        '宣告的第 1 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複',
        '宣告的市場必須是一串市場',
      ])
    })
  })

  describe('declaredOf', () => {
    it('宣告的市場 → 名稱原樣，代號要整個符合寫法，說明寫出寫法', () => {
      const [jp] = declaredOf({
        key: 'hoya:a.example',
        markets: [{ key: 'jp', name: '東京', symbol: '[0-9]{4}' }],
        on: true,
        rank: 1,
      })
      expect([
        jp && say(jp.name),
        jp && say(jp.hint),
        ['7203', '72031', 'A720'].map((x) => jp?.symbol.test(x)),
      ]).toEqual(['東京', '符合 [0-9]{4} 的寫法', [true, false, false]])
    })
  })

  describe('marketsOf', () => {
    it('啟用與停用的資料源都宣告了市場 → 內建的加上啟用的宣告的，照順序，同一個鍵留第一個', () => {
      const source = (key: string, rank: number, on: boolean, name: string): Source => ({
        key,
        markets: [{ key: 'jp', name, symbol: '[0-9]{4}' }],
        on,
        rank,
      })
      const markets = marketsOf([
        source('hoya:b.example', 2, true, '乙'),
        source('hoya:a.example', 1, true, '甲'),
        { ...source('hoya:c.example', 0, false, '丙'), markets: [{ key: 'hk', name: '丙', symbol: '.' }] },
      ])
      expect([markets.map((m) => m.key), say(markets.at(-1)?.name ?? { key: 'common.text' })]).toEqual([
        [...Object.keys(BUILTIN_MARKETS), 'jp'],
        '甲',
      ])
    })
  })

  describe('listOf', () => {
    for (const c of SRC.lists)
      it(`${c.say} → 和例子畫的相同`, () => {
        expect(listOf(c.stored, plugsOf())).toEqual(c.drawn)
      })

    it('清單不看 rank → 清單的例子測得出來', () => {
      const noRank = (stored: Source[], plugs: Plug[]): Array<Omit<Source, 'rank'>> => [
        ...stored.map(({ key, on, url }) => (url === undefined ? { key, on } : { key, on, url })),
        ...plugs
          .filter((p) => !stored.some((x) => x.key === p.key))
          .map((p) => ({ key: p.key, on: p.on })),
      ]
      expect(
        SRC.lists.filter(
          (c) => JSON.stringify(noRank(c.stored, plugsOf())) !== JSON.stringify(c.drawn),
        ).length,
      ).toBeGreaterThan(0)
    })
  })

  describe('connect', () => {
    it('每一種接不上的 → 原因照順序：沒有這一份實作、停用、缺少網址、缺少金鑰', () => {
      const list = [
        { key: 'elsewhere', on: true },
        { key: 'rates', on: false },
        { key: 'self', on: true },
        { key: 'keyed', on: true },
      ]
      const why = connect(list, plugsOf(['rates', 'self', 'keyed'])).map((c) =>
        'why' in c ? c.why : 'connected',
      )
      expect(why).toEqual(['unknownPlug', 'disabled', 'missingUrl', 'missingSecret'])
    })

    it('必填的都有 → 交出那一份實作答得出來的問法', () => {
      const [c] = connect([{ key: 'keyed', on: true }], plugsOf(['keyed']), { keyed: 'k-123' })
      expect(c && 'price' in c && typeof c.price).toBe('function')
    })
  })

  describe('marketOf', () => {
    for (const w of SRC.walks)
      it(`${w.id} ${w.say} → 每一份資料源的結果與答案和例子畫的相同`, async () => {
        const plugs = 'registered' in w && w.registered ? plugsOf(w.registered) : plugsOf()
        expect(
          await walk({
            ask: w.ask,
            plugs,
            secrets: 'secrets' in w ? w.secrets : undefined,
            stored: w.stored,
          }),
        ).toEqual(w.drawn)
      })

    // 候選的每一個例子
    for (const w of SRC.finds)
      it(`${w.id} ${w.say} → 候選和例子畫的相同`, async () => {
        expect(
          await inTaiwan(() => walk({ ask: w.ask, plugs: plugsOf(), stored: w.stored })),
        ).toEqual(w.drawn)
      })

    // 例子的市場的清單的每一列：候選由誰回答
    for (const row of SRC.markets)
      it(`${row.key} → 候選${row.candidates === '內建' ? '由執行環境列出' : '向資料源詢問'}`, async () => {
        let calls = 0
        const counting: ConnectedSource = {
          candidates: async () => {
            calls++
            return []
          },
          key: 'counting',
        }
        await inTaiwan(() => marketOf([counting]).candidates(row.key, 'x'))
        expect(calls).toBe(row.candidates === '內建' ? 0 : 1)
      })

    // 不合格的候選的每一個例子
    for (const c of SRC.brokenFinds.cases)
      it(`詢問候選，實作${c.say} → 當成沒有，詢問下一個`, async () => {
        expect(await walkBroken(SRC.brokenFinds.next, SRC.brokenFinds.ask, c.gives)).toEqual(
          SRC.brokenFinds.drawn,
        )
      })

    it('候選不檢查回答 → 不合格的候選的例子測得出來', async () => {
      const loose: Make = (sources) => ({
        ...marketOf(sources),
        candidates: async (market, query) => {
          for (const s of sources) {
            if ('why' in s) continue
            const a = await s.candidates?.(market, query).catch(() => undefined)
            if (Array.isArray(a) && a.length)
              return a.map((x) => ({ market, name: x.name, symbol: x.symbol }))
          }
          return []
        },
      })
      const results = await Promise.all(
        SRC.brokenFinds.cases.map((c) =>
          walkBroken(SRC.brokenFinds.next, SRC.brokenFinds.ask, c.gives, loose),
        ),
      )
      expect(
        results.filter((r) => JSON.stringify(r) !== JSON.stringify(SRC.brokenFinds.drawn)).length,
      ).toBeGreaterThan(0)
    })

    it('法幣的候選向資料源詢問 → 候選的例子測得出來', async () => {
      const asking: Make = (sources) => {
        const real = marketOf(sources)
        return {
          ...real,
          candidates: async (market, query) => {
            if (market !== 'fiat') return real.candidates(market, query)
            for (const s of sources) {
              if ('why' in s) continue
              const a = await s.candidates?.(market, query).catch(() => undefined)
              if (a?.length) return a
            }
            return []
          },
        }
      }
      const results = await inTaiwan(() =>
        Promise.all(
          SRC.finds.map((w) => walk({ ask: w.ask, plugs: plugsOf(), stored: w.stored }, asking)),
        ),
      )
      expect(
        results.filter((r, i) => JSON.stringify(r) !== JSON.stringify(SRC.finds[i]?.drawn)).length,
      ).toBeGreaterThan(0)
    })

    // 不合格的價格與 K 棒的每一個例子
    for (const [fn, group] of Object.entries(SRC.broken))
      for (const c of group.cases)
        it(`詢問 ${fn}，實作${c.say} → 當成沒有，詢問下一個`, async () => {
          expect(await walkBroken(group.next, group.ask, c.gives)).toEqual(group.drawn)
        })

    it('K 棒的期間的寫法和一根多長對不上 → 拋出錯誤', async () => {
      const m = marketOf([])
      expect(
        await rejectedText(() => m.bars('tw', '^TWII', '2026-12-01', '2026-12-07', 'hour')),
      ).toBe('期間的寫法和一根多長對不上：2026-12-01、2026-12-07')
    })

    it('沒有填寫代號 → 拋出錯誤', async () => {
      const m = marketOf([])
      expect(await rejectedText(() => m.bars('tw', '', '2026-12-01', '2026-12-07', 'day'))).toBe(
        '市場與代號都要填寫：tw、沒有',
      )
    })

    it('價格的期間寫成月與日 → 拋出錯誤', async () => {
      const m = marketOf([])
      expect(await rejectedText(() => m.price('fiat', 'USD', '12/07', '12/07'))).toBe(
        '期間必須是日期的寫法：12/07、12/07',
      )
    })

    it('市場遇到錯誤就停 → 不合格的答案的例子測得出來', async () => {
      const all = Object.values(SRC.broken).flatMap((group) =>
        group.cases.map((c) => ({ group, c })),
      )
      const results = await Promise.all(
        all.map(({ group, c }) => walkBroken(group.next, group.ask, c.gives, noCatch)),
      )
      expect(
        results.filter((r, i) => JSON.stringify(r) !== JSON.stringify(all[i]?.group.drawn)).length,
      ).toBeGreaterThan(0)
    })

    it('市場不檢查答案 → 不合格的答案的例子測得出來', async () => {
      const all = Object.values(SRC.broken).flatMap((group) =>
        group.cases.map((c) => ({ group, c })),
      )
      const results = await Promise.all(
        all.map(({ group, c }) => walkBroken(group.next, group.ask, c.gives, noCheck)),
      )
      expect(
        results.filter((r, i) => JSON.stringify(r) !== JSON.stringify(all[i]?.group.drawn)).length,
      ).toBeGreaterThan(0)
    })

    it('市場不濾期間 → 依照順序詢問的例子測得出來', async () => {
      const results = await Promise.all(
        SRC.walks.map((w) =>
          walk(
            {
              ask: w.ask,
              plugs: plugsOf('registered' in w && w.registered ? w.registered : undefined),
              secrets: 'secrets' in w ? w.secrets : undefined,
              stored: w.stored,
            },
            noCheck,
          ),
        ),
      )
      expect(
        results.filter((r, i) => JSON.stringify(r) !== JSON.stringify(SRC.walks[i]?.drawn)).length,
      ).toBeGreaterThan(0)
    })

    it('市場只問第一個接上的 → 依照順序詢問的例子測得出來', async () => {
      const firstOnly: Make = (sources) => {
        const one = marketOf(sources.filter((s) => !('why' in s)).slice(0, 1))
        return { ...marketOf(sources), bars: one.bars, price: one.price }
      }
      const results = await Promise.all(
        SRC.walks.map((w) =>
          walk(
            {
              ask: w.ask,
              plugs: plugsOf('registered' in w && w.registered ? w.registered : undefined),
              secrets: 'secrets' in w ? w.secrets : undefined,
              stored: w.stored,
            },
            firstOnly,
          ),
        ),
      )
      expect(
        results.filter((r, i) => JSON.stringify(r) !== JSON.stringify(SRC.walks[i]?.drawn)).length,
      ).toBeGreaterThan(0)
    })

    it('隨機的資料源與實作 → 不拋出錯誤，交出照順序第一個合格的回答裡期間的值', async () => {
      expect(
        await marketCounterexample((stored, plugs, secrets) =>
          marketOf(connect(listOf(stored, plugs), plugs, secrets)),
        ),
      ).toBeUndefined()
    })

    it('不檢查回答，也不接住錯誤 → 找得到反例', async () => {
      expect(
        await marketCounterexample((stored, plugs, secrets) =>
          noCatch(connect(listOf(stored, plugs), plugs, secrets)),
        ),
      ).toBeDefined()
    })

    it('資料源不看 rank → 找得到反例', async () => {
      const noRank: MarketFrom = (stored, plugs, secrets) =>
        marketOf(
          connect(
            [
              ...stored.map(({ key, on, url }) => ({ key, on, url })),
              ...plugs
                .filter((p) => !stored.some((s) => s.key === p.key))
                .map((p) => ({ key: p.key, on: p.on })),
            ],
            plugs,
            secrets,
          ),
        )
      expect(await marketCounterexample(noRank)).toBeDefined()
    })

    it('停用的也詢問 → 找得到反例', async () => {
      const always: MarketFrom = (stored, plugs, secrets) =>
        marketOf(
          connect(
            listOf(stored, plugs).map((s) => ({ ...s, on: true })),
            plugs,
            secrets,
          ),
        )
      expect(await marketCounterexample(always)).toBeDefined()
    })
  })

  describe('keptOf', () => {
    for (const c of X.keptAsks)
      it(`${c.ask.symbol} 由 ${c.ask.since} 到 ${c.ask.until}，${c.say} → 和例子畫的相同`, () => {
        expect(
          keptOf(X.market).price(c.ask.market, c.ask.symbol, c.ask.since, c.ask.until) ?? null,
        ).toEqual(c.drawn)
      })

    it('記下來的市場是空的 → 資料源回答得出的東西換算也走不到', () => {
      const book = bookOf(LEDGER, X.tz, keptOf([]))
      expect(
        ['USD', '0050', 'ACME'].map((c) => book.priceOf(c, 'TWD', dayNumber(X.today))),
      ).toEqual([0, 0, 0])
    })

    // 不合格的記下來的美元的每一個例子
    for (const c of SRC.broken.price.cases.filter((x) => typeof x.gives === 'object'))
      it(`記下來的美元${c.say} → 當成沒有記過，別的東西讀得到`, () => {
        const kept = [
          ...X.market.filter((m) => m.symbol !== 'USD'),
          typeof c.gives === 'object' ? { market: 'fiat', symbol: 'USD', ...c.gives } : undefined,
        ]
        const book = bookOf(LEDGER, X.tz, keptOf(kept))
        expect(
          ['USD', '0050', 'ACME'].map(
            (u) => Math.round(book.priceOf(u, 'TWD', dayNumber(X.today)) * 1e6) / 1e6,
          ),
        ).toEqual([0, 152, 0])
      })

    it('記下來的市場 → 只回答價格，沒有 K 棒；建出來的書裡指到市場的單位沒有 K 棒', () => {
      const kept = [
        {
          market: 'fiat',
          quote: { market: 'fiat', symbol: 'TWD' },
          symbol: 'USD',
          values: [
            ['2026-12-04', 31.5],
            ['2026-12-05', 31],
          ],
        },
      ]
      const market = keptOf(kept)
      expect([
        'bars' in market,
        market.price('fiat', 'USD', '2026-12-05', '2026-12-05')?.values,
        bookOf(LEDGER, X.tz, market).bars.size,
      ]).toEqual([
        false,
        [
          ['2026-12-04', 31.5],
          ['2026-12-05', 31],
        ],
        0,
      ])
    })

    it('隨機的記下來的市場 → 讀出期間裡的每一筆加上期間開始以前最近的一筆，不合格的當成沒有記過', () => {
      expect(keptMarketCounterexample(keptOf)).toBeUndefined()
    })

    it('不檢查記下來的 → 找得到反例', () => {
      const unchecked = (list: readonly unknown[]): MarketReader => {
        const by = new Map<string, PricePoint[]>()
        for (const r of list)
          if (
            typeof r === 'object' &&
            r !== null &&
            'symbol' in r &&
            typeof r.symbol === 'string' &&
            'values' in r &&
            Array.isArray(r.values)
          )
            by.set(r.symbol, r.values)
        return {
          bars: () => [],
          price: (_m, s, since, until) => {
            const values = inPeriod(by.get(s) ?? [], since, until)
            return by.has(s) && values.length
              ? { quote: { market: 'fiat', symbol: 'TWD' }, values }
              : undefined
          },
        }
      }
      expect(keptMarketCounterexample(unchecked)).toBeDefined()
    })

    it('不加上期間開始以前最近的一筆 → 找得到反例', () => {
      const late = (list: readonly unknown[]): MarketReader => {
        const real = keptOf(list)
        return {
          bars: () => [],
          price: (m, s, since, until) => {
            const r = real.price(m, s, since, until)
            const values = r?.values.filter(([d]) => d >= since) ?? []
            return r && values.length ? { ...r, values } : undefined
          },
        }
      }
      expect(keptMarketCounterexample(late)).toBeDefined()
    })
  })

  describe('reachOf', () => {
    it('問價格 → 由第一天往回多問幾天，問到最後一天結束', () => {
      expect(reachOf('2026-12-15', '2026-12-16')).toEqual([
        Date.parse('2026-12-01T00:00:00Z'),
        Date.parse('2026-12-17T00:00:00Z') - 1,
      ])
    })

    it('日 K → 由第一根那一天開始；分 K → 由第一根到最後一根開始的那一刻', () => {
      expect([
        reachOf('2026-12-15', '2026-12-16', 'day'),
        reachOf('2026-12-15T01:00:00.000Z', '2026-12-15T02:00:00.000Z', 'minute'),
      ]).toEqual([
        [Date.parse('2026-12-15T00:00:00Z'), Date.parse('2026-12-17T00:00:00Z') - 1],
        [Date.parse('2026-12-15T01:00:00Z'), Date.parse('2026-12-15T02:00:00Z')],
      ])
    })
  })

  describe('barTimeOf', () => {
    it('每一種長度 → 日 K、週 K、月 K 寫世界時間的日期，分 K、時 K 寫世界時間', () => {
      const at = Date.parse('2026-12-07T16:30:00Z')
      expect(BAR_SPANS.map((span) => barTimeOf(at, span))).toEqual([
        '2026-12-07T16:30:00.000Z',
        '2026-12-07T16:30:00.000Z',
        '2026-12-07',
        '2026-12-07',
        '2026-12-07',
      ])
    })
  })

  describe('pricesOf', () => {
    it('沒有排序、有不大於 0 的值 → 照日期排序、去掉不大於 0 的，留下期間裡的與開始以前最近的一筆', () => {
      const points: PricePoint[] = [
        ['2026-12-08', 3],
        ['2026-12-01', 1],
        ['2026-12-03', 0],
        ['2026-12-05', 2],
        ['2026-12-10', 4],
      ]
      expect(pricesOf(points, '2026-12-04', '2026-12-08')).toEqual([
        ['2026-12-01', 1],
        ['2026-12-05', 2],
        ['2026-12-08', 3],
      ])
    })

    it('期間開始以前沒有值 → 期間裡的每一天', () => {
      expect(pricesOf([['2026-12-05', 2]], '2026-12-01', '2026-12-08')).toEqual([['2026-12-05', 2]])
    })
  })

  describe('isIndexSymbol', () => {
    it('以 ^ 開頭的代號 → 指數；個股的代號 → 個股', () => {
      expect(['^TWII', '2330', 'AAPL'].map(isIndexSymbol)).toEqual([true, false, false])
    })
  })

  describe('closesOf', () => {
    it('每一根 K 棒 → 那一根的 t 與收盤；沒有 K 棒 → 空的', () => {
      const bars: Bar[] = [
        { close: 11, high: 12, low: 9, open: 10, t: '2026-12-01' },
        { close: 13, high: 14, low: 10, open: 11, t: '2026-12-02' },
      ]
      expect([closesOf(bars), closesOf(undefined)]).toEqual([
        [
          ['2026-12-01', 11],
          ['2026-12-02', 13],
        ],
        [],
      ])
    })
  })

  describe('priceAnswerOf', () => {
    it('期間裡有值 → 計價與留下的每一天；留下的一筆都沒有或沒有計價 → 沒有', () => {
      const quote = { market: 'fiat', symbol: 'USD' }
      const points: PricePoint[] = [
        ['2026-12-01', 1],
        ['2026-12-05', 2],
      ]
      expect([
        priceAnswerOf(points, quote, '2026-12-04', '2026-12-08'),
        priceAnswerOf([], quote, '2026-12-04', '2026-12-08'),
        priceAnswerOf(points, undefined, '2026-12-04', '2026-12-08'),
      ]).toEqual([
        {
          quote,
          values: [
            ['2026-12-01', 1],
            ['2026-12-05', 2],
          ],
        },
        undefined,
        undefined,
      ])
    })
  })

  describe('barsAnswerOf', () => {
    it('期間裡有 K 棒 → 計價與留下的每一根；留下的一根都沒有、讀不到或沒有計價 → 沒有', () => {
      const quote = { market: 'fiat', symbol: 'USD' }
      const bars: Bar[] = [
        { close: 11, high: 12, low: 9, open: 10, t: '2026-12-01' },
        { close: 13, high: 14, low: 10, open: 11, t: '2026-12-05' },
      ]
      expect([
        barsAnswerOf(bars, quote, '2026-12-04', '2026-12-08'),
        barsAnswerOf(bars, quote, '2026-12-06', '2026-12-08'),
        barsAnswerOf(undefined, quote, '2026-12-04', '2026-12-08'),
        barsAnswerOf(bars, undefined, '2026-12-01', '2026-12-08'),
      ]).toEqual([{ bars: [bars[1]], quote }, undefined, undefined, undefined])
    })
  })

  describe('asksOf', () => {
    it('用到的單位 → 起點是那一筆明細的日，沒有記過的整段問，記過的補起點到第一筆之前、由最晚的一筆往回兩天問到今天；沒有用到的 → 由今天起，記過的由最晚的一筆往回兩天問', () => {
      const ledger: Ledger = {
        ...LEDGER,
        entries: [
          entryOf('e1', '2026-09-15T02:00:00.000Z', 'USD', '2026-09-10'),
          entryOf('e2', '2026-11-01T02:00:00.000Z', 'ACME'),
        ],
      }
      expect(asksOf(ledger, X.market, [], X.tz, X.today)).toEqual([
        { market: 'fiat', since: '2026-09-10', start: '2026-09-10', symbol: 'TWD', until: X.today },
        {
          market: 'fiat',
          since: '2026-09-10',
          start: '2026-09-10',
          symbol: 'USD',
          until: '2026-09-29',
        },
        { market: 'fiat', since: '2026-12-03', start: '2026-09-10', symbol: 'USD', until: X.today },
        { market: 'fiat', since: '2026-11-26', start: '2026-12-07', symbol: 'JPY', until: X.today },
        { market: 'us', since: '2026-12-02', start: '2026-11-01', symbol: 'ACME', until: X.today },
        { market: 'tw', since: '2026-12-02', start: '2026-12-07', symbol: '0050', until: X.today },
        { market: 'us', since: '2026-11-29', start: '2026-12-07', symbol: 'EX', until: X.today },
        { market: 'fiat', since: '2026-11-29', start: '2026-12-07', symbol: 'EUR', until: X.today },
      ])
    })

    it('另外要看成的日圓 → 起點是整本帳的第一天，計價的美元的起點照日圓', () => {
      const ledger = {
        ...LEDGER,
        entries: [entryOf('e1', '2026-09-15T02:00:00.000Z', 'TWD', '2026-09-10')],
      }
      expect(asksOf(ledger, X.market, [], X.tz, X.today, ['JPY'])).toEqual([
        { market: 'fiat', since: '2026-09-10', start: '2026-09-10', symbol: 'TWD', until: X.today },
        {
          market: 'fiat',
          since: '2026-09-10',
          start: '2026-09-10',
          symbol: 'USD',
          until: '2026-09-29',
        },
        { market: 'fiat', since: '2026-12-03', start: '2026-09-10', symbol: 'USD', until: X.today },
        {
          market: 'fiat',
          since: '2026-09-10',
          start: '2026-09-10',
          symbol: 'JPY',
          until: '2026-09-29',
        },
        { market: 'fiat', since: '2026-11-26', start: '2026-09-10', symbol: 'JPY', until: X.today },
        { market: 'us', since: '2026-12-02', start: '2026-12-07', symbol: 'ACME', until: X.today },
        { market: 'tw', since: '2026-12-02', start: '2026-12-07', symbol: '0050', until: X.today },
        { market: 'us', since: '2026-11-29', start: '2026-12-07', symbol: 'EX', until: X.today },
        { market: 'fiat', since: '2026-11-29', start: '2026-12-07', symbol: 'EUR', until: X.today },
      ])
    })

    it('定價以美元計價的禮券 → 美元的起點接著禮券的起點', () => {
      const ledger = { ...LEDGER, entries: [entryOf('e1', '2026-11-01T02:00:00.000Z', 'GIFT')] }
      expect(asksOf(ledger, X.market, [], X.tz, X.today)).toEqual([
        { market: 'fiat', since: '2026-11-01', start: '2026-11-01', symbol: 'TWD', until: X.today },
        { market: 'fiat', since: '2026-12-03', start: '2026-11-01', symbol: 'USD', until: X.today },
        { market: 'fiat', since: '2026-11-26', start: '2026-12-07', symbol: 'JPY', until: X.today },
        { market: 'us', since: '2026-12-02', start: '2026-12-07', symbol: 'ACME', until: X.today },
        { market: 'tw', since: '2026-12-02', start: '2026-12-07', symbol: '0050', until: X.today },
        { market: 'us', since: '2026-11-29', start: '2026-12-07', symbol: 'EX', until: X.today },
        { market: 'fiat', since: '2026-11-29', start: '2026-12-07', symbol: 'EUR', until: X.today },
      ])
    })

    it('這一次由同一個起點或更早問過的 → 不再問；起點比問過的早 → 再問', () => {
      const ledger = { ...LEDGER, entries: [entryOf('e1', '2026-09-15T02:00:00.000Z', 'USD')] }
      const asked = asksOf(ledger, X.market, [], X.tz, X.today)
      const later = { market: 'fiat', start: '2026-10-01', symbol: 'USD' }
      expect([
        asksOf(ledger, X.market, asked, X.tz, X.today),
        asksOf(ledger, X.market, [later], X.tz, X.today).map((a) => [a.symbol, a.since]),
      ]).toEqual([
        [],
        [
          ['TWD', '2026-09-15'],
          ['USD', '2026-09-15'],
          ['USD', '2026-12-03'],
          ['JPY', '2026-11-26'],
          ['ACME', '2026-12-02'],
          ['0050', '2026-12-02'],
          ['EX', '2026-11-29'],
          ['EUR', '2026-11-29'],
        ],
      ])
    })

    it('沒有交易 → 指到市場的每一個單位由今天起問，計價的單位接在後面；只有歸帳的單位 → 不問', () => {
      const own = { ...LEDGER, units: X.units.filter((u) => u.code === LEDGER.unit) }
      expect([
        asksOf(LEDGER, X.market, [], X.tz, X.today, ['TWD']),
        asksOf(own, X.market, [], X.tz, X.today, ['TWD']),
      ]).toEqual([
        [
          {
            market: 'fiat',
            since: '2026-12-07',
            start: '2026-12-07',
            symbol: 'TWD',
            until: X.today,
          },
          {
            market: 'fiat',
            since: '2026-12-03',
            start: '2026-12-07',
            symbol: 'USD',
            until: X.today,
          },
          {
            market: 'fiat',
            since: '2026-11-26',
            start: '2026-12-07',
            symbol: 'JPY',
            until: X.today,
          },
          {
            market: 'us',
            since: '2026-12-02',
            start: '2026-12-07',
            symbol: 'ACME',
            until: X.today,
          },
          {
            market: 'tw',
            since: '2026-12-02',
            start: '2026-12-07',
            symbol: '0050',
            until: X.today,
          },
          { market: 'us', since: '2026-11-29', start: '2026-12-07', symbol: 'EX', until: X.today },
          {
            market: 'fiat',
            since: '2026-11-29',
            start: '2026-12-07',
            symbol: 'EUR',
            until: X.today,
          },
        ],
        [],
      ])
    })

    it('計價的單位一路接下去 → 接到上限為止', () => {
      const chain = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
      const kept = chain.slice(0, -1).map((symbol, i) => ({
        market: 'us',
        quote: { market: 'us', symbol: chain[i + 1] },
        symbol,
        values: [['2026-12-01', 1]],
      }))
      const ledger = {
        ...LEDGER,
        entries: [entryOf('e1', '2026-12-01T02:00:00.000Z', 'A')],
        unit: 'A',
        units: [{ code: 'A', decimals: 0, market: 'us', name: 'A', symbol: 'A' }],
      }
      expect(asksOf(ledger, kept, [], X.tz, X.today).map((a) => a.symbol)).toEqual([
        'A',
        'B',
        'C',
        'D',
        'E',
      ])
    })

    it('記下來的不合格 → 當成沒有記過，由起點整段問', () => {
      const kept = [
        {
          market: 'fiat',
          quote: { market: 'fiat', symbol: 'TWD' },
          symbol: 'USD',
          values: [['12/05', 31]],
        },
      ]
      const ledger = {
        ...LEDGER,
        entries: [entryOf('e1', '2026-12-07T02:00:00.000Z', 'USD')],
        unit: 'USD',
        units: X.units.filter((u) => u.code === 'USD'),
      }
      expect(asksOf(ledger, kept, [], X.tz, X.today)).toEqual([
        { market: 'fiat', since: X.today, start: X.today, symbol: 'USD', until: X.today },
      ])
    })
  })

  describe('keptWith', () => {
    it('記過的美元 → 同一天以回答的為準、照日期排序，別的東西照舊', () => {
      const next = keptWith(
        KEPT,
        { market: 'fiat', symbol: 'USD' },
        {
          quote: { market: 'fiat', symbol: 'TWD' },
          values: [
            ['2026-12-05', 31.5],
            ['2026-12-07', 31.2],
          ],
        },
      )
      expect([next[0]?.values, next[1] === KEPT[1], next === KEPT]).toEqual([
        [
          ['2026-12-01', 32],
          ['2026-12-05', 31.5],
          ['2026-12-07', 31.2],
        ],
        true,
        false,
      ])
    })

    it('還沒記過的新台幣 → 接在最後', () => {
      const answer = {
        quote: { market: 'fiat', symbol: 'USD' },
        values: [['2026-12-07', 0.032]] satisfies PricePoint[],
      }
      expect(keptWith(KEPT, { market: 'fiat', symbol: 'TWD' }, answer).at(-1)).toEqual({
        market: 'fiat',
        symbol: 'TWD',
        ...answer,
      })
    })

    it('以什麼計價和記下來的不同 → 整筆換成回答的', () => {
      const answer = {
        quote: { market: 'fiat', symbol: 'USD' },
        values: [['2026-12-07', 55]] satisfies PricePoint[],
      }
      expect(keptWith(KEPT, { market: 'us', symbol: 'EX' }, answer)[1]).toEqual({
        market: 'us',
        symbol: 'EX',
        ...answer,
      })
    })
  })
})
