/** parts.ts 的測試：地與島嶼的格數、每一個元件讀出的量、恢復與儲存，與依比例分、地的格數、時代、成就卡的鍵的性質 */

import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { ResultRow } from '@/types/result'
import type { CardPart, EraPart, WorldState } from '@/types/world'

import examples from '@/__fixtures__/examples.json'
import { below, intBetween, pick, randomOf } from '@/__fixtures__/random'
import { ADDED_LENSES, exampleLedger, worldInput } from '@/__fixtures__/smallWorld'
import { list, r4, yes } from '@/__fixtures__/tableText'
import { BUILTIN } from '@/constants/builtinLenses'
import { CONFIG, LADDER } from '@/constants/world'

import { eraOf, passed, rungs } from '../ladder'
import { apportion, landOf, readParts, restoreParts, storeParts, thresholdKey } from '../parts'

/** 要檢查的實作：依比例分、恢復與儲存 */
interface PartsImpl {
  /** 依比例分 */
  apportion: typeof apportion
  /** 恢復 */
  restoreParts: typeof restoreParts
  /** 儲存 */
  storeParts: typeof storeParts
}

/** 真的實作 */
const REAL: PartsImpl = { apportion, restoreParts, storeParts }

/** 這一層畫上的例子與表 */
const X7 = examples.examples7

/** 例子的帳本：小帳本存了人新增的鏡頭 */
const LEDGER = exampleLedger()

/** 例子的帳本讀出的每一個元件，配置是預設的、沒有狀態 */
const PARTS = readParts({ ...worldInput(LEDGER), config: CONFIG, state: {} })

/** 還沒有到過任何門檻的時代 */
const NO_ERA: EraPart = { era: 0, from: 0, reached: [], to: LADDER.base, xp: 0 }

/** 任務在表上的欄 */
const TASK_FIELDS = [
  'id',
  'open',
  'done',
  'value',
  'left',
  'progress',
  'times',
  'streak',
  'periods',
  'skill',
]

/**
 * 一個物件留下幾個有值的欄，數字取到小數第四位。
 * @param value 物件
 * @param keys 要留下的欄
 * @returns 留下的欄與值
 */
function roundedFieldsOf(value: object, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value)
      .filter(([k, v]) => keys.includes(k) && v !== undefined)
      .map(([k, v]) => [k, typeof v === 'number' ? r4(v) : v]),
  )
}

/**
 * 內建的地的一列：識別是「類別|科目|單位」。
 * @param id 識別
 * @param worth 現值
 * @param cost 成本，沒有給時和現值相同
 * @returns 結果的一列
 */
function landRow(id: string, worth: number, cost = Math.abs(worth)): ResultRow {
  return {
    cells: [],
    columns: { c: [cost], w: [worth] },
    errors: [],
    id,
    label: id.split('|').join(' / '),
    levels: [],
    value: [],
  }
}

/**
 * 成就卡的鍵：儲存之後恢復，每一張卡到過的門檻是它自己存的那幾個，識別裡有 @ 的卡也一樣。
 * @param impl 要檢查的實作
 * @returns 第一個反例，每一組卡都成立時是沒有
 */
function cardKeysCounterexample(impl: PartsImpl): string | undefined {
  const random = randomOf(9)
  const names = ['a', 'b', 'a@b', 'a@b@c', 'b@a', 'card', 'card@1', 'x@5']
  for (let k = 0; k < 5000; k++) {
    const ids = [
      ...new Set(Array.from({ length: intBetween(random, 1, 5) }, () => pick(random, names))),
    ]
    const cards: CardPart[] = ids.map((id) => {
      const reached = [1, 2, 5, 10, 20].slice(0, intBetween(random, 0, 5))
      return { done: false, id, level: reached.length, once: false, open: true, reached }
    })
    const state = impl.storeParts({ cards, era: NO_ERA, goals: [] }, {})
    const blank = cards.map((c) => ({ ...c, level: 0, reached: [] }))
    const back = impl.restoreParts({ cards: blank, era: NO_ERA, goals: [] }, state).cards
    const same = cards.every(
      (c, i) =>
        JSON.stringify(back[i]?.reached) === JSON.stringify(c.reached) &&
        back[i]?.level === c.level,
    )
    if (!same) return JSON.stringify(state.cards)
  }
  return undefined
}

/**
 * 依比例分：每一份是 0 以上的整數、不超過上限，上限合起來夠時合計等於總數，沒有上限時每一份和照比例算的差不到 1。
 * @param impl 要檢查的實作
 * @returns 第一個反例，每一組都成立時是沒有
 */
function apportionCounterexample(impl: PartsImpl): string | undefined {
  const random = randomOf(7)
  for (let k = 0; k < 20_000; k++) {
    const weights = Array.from({ length: 1 + below(random, 8) }, () =>
      random() < 0.15 ? 0 : Math.round(random() * 1e6) / 100,
    )
    const total = below(random, 500)
    const sumW = weights.reduce((a, x) => a + x, 0)
    const shares = impl.apportion(total, weights)
    const sum = shares.reduce((a, x) => a + x, 0)
    if (shares.some((x) => !Number.isInteger(x) || x < 0) || sum !== (sumW ? total : 0))
      return `${total} ${JSON.stringify(weights)}`
    if (sumW && shares.some((x, i) => Math.abs(x - (total * (weights[i] ?? 0)) / sumW) >= 1))
      return `${total} ${JSON.stringify(weights)}`

    // 有上限的用法：上限是每一份自己的格數
    const capped = below(random, sum + 1)
    const again = impl.apportion(capped, shares, shares)
    const sum2 = again.reduce((a, x) => a + x, 0)
    if (again.some((x, i) => x > (shares[i] ?? 0) || x < 0) || sum2 !== (sum ? capped : 0))
      return `${capped} ${JSON.stringify(shares)}`
  }
  return undefined
}

describe('parts.ts', () => {
  describe('apportion', () => {
    it('隨機的比例與上限 → 每一份是整數，合計等於總數，和照比例算的差不到 1', () => {
      expect(apportionCounterexample(REAL)).toBeUndefined()
    })

    it('剩下的不補上 → 找得到反例', () => {
      const floorOnly: typeof apportion = (total, weights) => {
        const sum = weights.reduce((a, w) => a + Math.max(0, w), 0)
        return weights.map((w) => (sum ? Math.floor((total * Math.max(0, w)) / sum) : 0))
      }
      expect(apportionCounterexample({ ...REAL, apportion: floorOnly })).toBeDefined()
    })
  })

  describe('landOf', () => {
    it('不到一格的地 → 分到 0 格，全部的格數不變', () => {
      const land = landOf([landRow('c|a|TWD', 300000), landRow('c|b|TWD', 100)])
      const cells = land.islands[0]?.lands.map((x) => [x.node, x.cells])
      expect([land.cells, cells]).toEqual([
        125,
        [
          ['a', 125],
          ['b', 0],
        ],
      ])
    })

    it('隨機的資產變多 → 全部的格數不會變少', () => {
      const random = randomOf(7)
      const wrong: number[] = []
      for (let t = 0; t < 3000; t++) {
        const v = 10 ** (random() * 6 + 2)
        const w = v * (1 + random() * 0.5)
        if (landOf([landRow('c|a|TWD', w)]).cells < landOf([landRow('c|a|TWD', v)]).cells)
          wrong.push(v)
      }
      expect(wrong).toEqual([])
    })

    it('隨機的地與負債 → 每一片地的格數加起來是全部的格數，沉下去的加起來相同、不超過自己的格數，分給負債的加起來相同', () => {
      const random = randomOf(7)
      const wrong: string[] = []
      for (let t = 0; t < 2000; t++) {
        const worths = Array.from(
          { length: intBetween(random, 0, 11) },
          () => (random() < 0.3 ? -1 : 1) * Math.round(10 ** (random() * 6)),
        )
        const land = landOf(worths.map((w, i) => landRow(`c${i % 3}|n${i}|TWD`, w)))
        const lands = land.islands.flatMap((i) => i.lands)
        const sum = (xs: number[]): number => xs.reduce((a, x) => a + x, 0)
        if (
          sum(lands.map((x) => x.cells)) !== land.cells ||
          sum(lands.map((x) => x.sunk)) !== land.sunk ||
          lands.some((x) => x.sunk > x.cells) ||
          land.sunk > land.cells ||
          (land.debts.length > 0 && sum(land.debts.map((d) => d.cells)) !== land.sunk)
        )
          wrong.push(JSON.stringify(worths))
      }
      expect(wrong).toEqual([])
    })

    it('畫上的表：資產換成格數 → 每一個資產的格數與下一格要多少相同', () => {
      const got = [50000, 100000, 300000, 1000000, 3000000, 10000000].map((v) => {
        const land = landOf([landRow('c|a|TWD', v)])
        return [v, land.cells, land.next.cost]
      })
      expect(got).toEqual(X7.tables.ladder.rows)
    })
  })

  describe('readParts', () => {
    it('例子的帳本 → 每一座島嶼、每一片地的格數與沉下去的格數', () => {
      const got = PARTS.land.islands.map((i) => [
        i.name,
        i.lands.map((x) => [x.node, x.unit, x.cells, x.sunk]),
      ])
      expect(got).toEqual([
        [
          '銀行',
          [
            ['bankA', 'TWD', 108, 35],
            ['bankUSD', 'USD', 4, 1],
          ],
        ],
        [
          '現金',
          [
            ['cashTWD', 'TWD', 2, 1],
            ['cashJPY', 'JPY', 1, 0],
          ],
        ],
        ['證券', [['broker', 'ACME', 10, 3]]],
      ])
    })

    it('例子的帳本 → 全部的格數、沉下去的格數、負債比與畫面上沉的比例', () => {
      const land = PARTS.land
      const shown = Math.round((land.sunk / land.cells) * 100) / 100
      expect([land.cells, land.sunk, r4(land.ratio), shown]).toEqual([125, 40, 0.3233, 0.32])
    })

    it('例子的帳本 → 下一格要多少與這一格走了多少', () => {
      const next = PARTS.land.next
      expect([next.cost, Math.round(next.progress * 100) / 100]).toEqual([4000, 0.32])
    })

    it('例子的帳本 → 沉下去的格子依餘額分給每一筆負債', () => {
      expect(PARTS.land.debts.map((d) => [d.node, d.owed, d.cells])).toEqual([
        ['cardX', 1440, 1],
        ['loanA', 95957, 39],
      ])
    })

    it('價值低於成本的地 → 有雨雲，濃淡是差的比例', () => {
      const clouds = PARTS.land.islands
        .flatMap((i) => i.lands)
        .filter((x) => x.cloud > 0)
        .map((x) => [x.node, r4(x.cloud)])
      expect(clouds).toEqual([
        ['bankUSD', 0.0432],
        ['cashJPY', 0.0405],
      ])
    })

    it('這個月的流入與流出 → 一個類別一艘船，記在月底以前的與歸帳在月底的都算', () => {
      expect(PARTS.boats.map((b) => [b.name, b.kind, b.amount]).sort()).toEqual([
        ['娛樂', 'outflow', 1000],
        ['居住', 'outflow', 1000 + 800],
        ['餐飲', 'outflow', 500],
      ])
    })

    it('淨值算不出來 → 這一級走了 0 成', () => {
      const unpriced: Ledger = {
        ...LEDGER,
        entries: [
          ...LEDGER.entries,
          {
            at: '2026-12-01T04:00:00.000Z',
            id: 'z1',
            lines: [{ amount: 50, from: 'salary', to: 'bankA', unit: 'ZZZ' }],
            note: '',
          },
        ],
        units: [
          ...LEDGER.units,
          { code: 'ZZZ', decimals: 0, market: 'fake', name: 'ZZZ', symbol: 'ZZZ' },
        ],
      }
      expect(readParts({ ...worldInput(unpriced), config: CONFIG, state: {} }).era.xp).toBe(0)
    })

    it('每個月底的淨值 → 時代、這一級的起訖與走了多少、到過的門檻', () => {
      const era = PARTS.era
      expect([era.era, era.from, era.to, Math.round(era.xp * 1000) / 1000, era.reached]).toEqual([
        2,
        200000,
        500000,
        0.01,
        [100000, 200000],
      ])
    })

    it('財務自由 → 淨值夠過幾個月、目標值與進度', () => {
      const freedom = PARTS.freedom
      expect([r4(freedom.months), freedom.aim, r4(freedom.progress)]).toEqual([
        37.0551, 300, 0.1235,
      ])
    })

    it('內建的負債比 → 鏡頭算出來的和島嶼用的相同', () => {
      const evaluator = worldInput(LEDGER).evaluator
      const value = (id: string): number => r4(evaluator.resultOf(evaluator.lensById(id)).value)
      expect([
        value('@assets'),
        value('@debts'),
        value('@debtRatio'),
        r4(PARTS.land.ratio),
      ]).toEqual([301292.5, 97397, 0.3233, 0.3233])
    })

    it('財務自由的目標調低 → 進度照新的目標算', () => {
      const parts = readParts({
        ...worldInput(LEDGER),
        config: { ...CONFIG, freedom: 100 },
        state: {},
      })
      expect(r4(parts.freedom.progress)).toBe(0.3706)
    })

    it('例子的帳本 → 每一個任務這一期的狀態與熟練', () => {
      expect(PARTS.tasks.map((t) => roundedFieldsOf(t, TASK_FIELDS))).toEqual([
        {
          done: false,
          id: '@task_book',
          left: 3,
          open: true,
          periods: 11,
          progress: 0,
          skill: 3,
          streak: 0,
          times: 7,
          value: 0,
        },
        { done: false, id: '@task_realize', open: true, periods: 1, skill: 0, streak: 0, times: 0 },
        {
          done: false,
          id: '@task_reconcile',
          open: true,
          periods: 3,
          skill: 1,
          streak: 0,
          times: 1,
        },
        { done: false, id: '@task_budget', open: true, periods: 3, skill: 0, streak: 0, times: 0 },
        {
          done: false,
          id: '@task_review',
          left: 11,
          open: true,
          periods: 1,
          progress: 0.0833,
          skill: 0,
          streak: 0,
          times: 0,
          value: 1,
        },
        {
          done: false,
          id: '@task_twelve',
          left: 9,
          open: true,
          periods: 1,
          progress: 0.25,
          skill: 0,
          streak: 0,
          times: 0,
          value: 3,
        },
        { done: false, id: '@task_settle', open: true, periods: 3, skill: 0, streak: 0, times: 0 },
        { done: false, id: '@task_repay', open: true, periods: 3, skill: 1, streak: 1, times: 1 },
        { done: false, id: '@task_invest', open: true, periods: 3, skill: 2, streak: 2, times: 2 },
        { done: false, id: '@task_save', open: true, periods: 3, skill: 2, streak: 2, times: 2 },
        {
          done: false,
          id: '@season',
          left: 41,
          open: true,
          periods: 1,
          progress: 0.1458,
          skill: 0,
          streak: 0,
          times: 0,
          value: 7,
        },
      ])
    })

    it('開啟它的節點還沒亮的內建的任務 → 還沒開啟，沒有狀態，熟練是 0', () => {
      const ledger: Ledger = {
        ...exampleLedger([]),
        entries: [
          {
            at: '2026-11-05T04:00:00.000Z',
            id: 'w1',
            lines: [{ amount: 50000, from: 'salary', to: 'bankA', unit: 'TWD' }],
            note: '薪資',
          },
        ],
        rules: [],
      }
      const tasks = readParts({ ...worldInput(ledger), config: CONFIG, state: {} }).tasks
      const of = (id: string): unknown => {
        const task = tasks.find((t) => t.id === id)
        return task && [task.open, task.times, task.skill]
      }
      expect(
        ['@task_book', '@task_save', '@task_settle', '@task_repay', '@task_invest'].map(of),
      ).toEqual([
        [true, 0, 0],
        [true, 1, 1],
        [false, undefined, 0],
        [false, undefined, 0],
        [false, undefined, 0],
      ])
    })

    it('例子的帳本 → 有目標值的成就卡達成一次，沒有的照級距分級，到過的門檻是分級的數的級距', () => {
      const aims = new Map(BUILTIN.map((l) => [l.id, l.aim]))
      const wrong = PARTS.cards.filter((c) => {
        const aim = aims.get(c.id)
        return typeof aim === 'number'
          ? !c.once || c.reached.some((t) => t !== aim)
          : c.once || JSON.stringify(c.reached) !== JSON.stringify(rungs(c.n ?? 0))
      })
      expect([
        wrong.map((c) => c.id),
        PARTS.cards.some((c) => c.once && c.level),
        PARTS.cards.some((c) => !c.once && c.level),
      ]).toEqual([[], true, true])
    })

    it('例子的帳本 → 每一個燈號現在的等級', () => {
      expect(PARTS.signals.map((s) => [s.id, s.level])).toEqual([
        ['@sig_due', 'warning'],
        ['@sig_ebb', 'warning'],
        ['@sig_spend', 'good'],
        ['@sig_leverage', 'good'],
        ['@sig_dip', null],
      ])
    })

    it('期間已經結束的活動 → 達成過的算得出來', () => {
      const event: Lens = {
        id: 'ev_2026_11',
        name: '十一月的十天',
        in: 'TWD',
        from: 'results',
        where: { lenses: ['@booked'] },
        range: { span: { since: '2026-11-01', until: '2026-11-30' } },
        take: 'count(result)',
        aim: 10,
        test: [['value >= aim', 'good']],
        show: 'card',
      }
      const ledger = exampleLedger([...ADDED_LENSES, event])
      const parts = readParts({ ...worldInput(ledger), config: CONFIG, state: {} })
      const card = parts.cards.find((c) => c.id === event.id) ?? {}
      expect(roundedFieldsOf(card, ['id', 'once', 'done', 'value', 'reached'])).toEqual({
        done: true,
        id: 'ev_2026_11',
        once: true,
        reached: [10],
        value: 12,
      })
    })

    it('隨機的每個月底的淨值 → 每個月的時代不低於照現在的值算的級，也不高於放寬緩衝之後的級', () => {
      const random = randomOf(7)
      const wrong: string[] = []
      for (let t = 0; t < 2000; t++) {
        const series = Array.from({ length: intBetween(random, 1, 40) }, () =>
          Math.round(10 ** (random() * 3 + 4)),
        )
        const eras = eraOf(series, LADDER, CONFIG.buffer)
        series.forEach((w, i) => {
          const era = eras[i] ?? NaN
          const now = passed(w, LADDER).length
          const soft = passed(w / CONFIG.buffer, LADDER).length
          if (era < now || era > soft) wrong.push(JSON.stringify(series))
        })
      }
      expect(wrong).toEqual([])
    })

    it('畫上的表：時代有黏性 → 每個月照那一天的值的級與時代相同', () => {
      const series = [190000, 210000, 195000, 205000, 198000, 210000, 150000, 90000, 120000, 210000]
      const got = series.map((w, i) => [
        w,
        passed(w, LADDER).length,
        eraOf(series.slice(0, i + 1), LADDER, CONFIG.buffer).at(-1),
      ])
      expect(got).toEqual(X7.tables.era.rows)
    })

    it('畫上的表：沉下去的格子是哪一筆負債的 → 每一筆負債的餘額與格數相同', () => {
      expect(PARTS.land.debts.map((d) => [d.node, d.owed, d.cells])).toEqual(X7.tables.debts.rows)
    })

    it('畫上的表：任務 → 每一個任務的每一欄相同', () => {
      const got = PARTS.tasks.map((t) => [
        t.id,
        yes(t.done),
        t.value ?? '-',
        t.left ?? '-',
        t.times,
        t.streak,
        t.periods,
        t.skill,
      ])
      expect(got).toEqual(X7.tables.tasks.rows)
    })

    it('畫上的表：成就卡 → 每一張卡的每一欄相同', () => {
      const got = PARTS.cards.map((c) => [
        c.id,
        yes(c.once),
        yes(c.done),
        c.n ?? '-',
        c.level,
        list(c.reached),
      ])
      expect(got).toEqual(X7.tables.cards.rows)
    })

    it('畫上的表：燈號 → 每一個燈號的等級相同', () => {
      expect(PARTS.signals.map((s) => [s.id, s.level ?? '-'])).toEqual(X7.tables.signals.rows)
    })
  })

  describe('restoreParts', () => {
    it('狀態裡存了門檻 → 時代、目標與成就卡併回存過的達成，其餘的元件原樣', () => {
      const wiped = { ...LEDGER, entries: [] }
      const parts = readParts({ ...worldInput(wiped), config: CONFIG, state: {} })
      const restored = restoreParts(parts, storeParts(PARTS, {}))
      expect(restored.era.reached).toEqual([100000, 200000])
      expect(restored.goals.filter((g) => g.done).map((g) => g.id)).toEqual(['goal_nw1'])
      expect(restored.cards.find((c) => c.id === '@h_days')?.level).toBe(5)
      expect(restored.land).toBe(parts.land)
    })

    it('隨機的成就卡 → 儲存之後恢復，每一張卡到過的門檻是它自己存的那幾個，識別裡有 @ 的卡也一樣', () => {
      expect(cardKeysCounterexample(REAL)).toBeUndefined()
    })

    it('恢復時找識別加 @ 開頭的鍵 → 找得到反例', () => {
      const prefixed: typeof restoreParts = (parts, state) => ({
        ...restoreParts(parts, state),
        cards: parts.cards.map((card) => {
          const kept = (state.cards ?? [])
            .filter((key) => key.startsWith(`${card.id}@`))
            .map((key) => Number(key.slice(card.id.length + 1)))
          const reached = [...new Set([...card.reached, ...kept])].sort((a, b) => a - b)
          return { ...card, level: reached.length, reached }
        }),
      })
      expect(cardKeysCounterexample({ ...REAL, restoreParts: prefixed })).toBeDefined()
    })
  })

  describe('storeParts', () => {
    it('讀出的每一個元件 → 有儲存的是時代、目標與成就卡', () => {
      expect(Object.keys(storeParts(PARTS, {}))).toEqual(['era', 'goals', 'cards'])
    })

    it('沒有新的達成 → 交回上一份狀態', () => {
      const kept = storeParts(PARTS, {})
      expect(storeParts(PARTS, kept)).toBe(kept)
    })

    it('上一份狀態 → 存過的鍵留著，人調過的配置與畫面的選擇原樣', () => {
      const prev: WorldState = {
        cards: ['zz@1'],
        config: { buffer: 0.7 },
        screen: { style: 'thai' },
      }
      const state = storeParts(PARTS, prev)
      expect([state.cards?.includes('zz@1'), state.config, state.screen]).toEqual([
        true,
        { buffer: 0.7 },
        { style: 'thai' },
      ])
    })

    it('畫上的表：每一個元件 → 有儲存與恢復的相同', () => {
      const stored = Object.keys(storeParts(PARTS, {}))
      const got = Object.keys(PARTS).map((key) => [key, yes(stored.includes(key))])
      const want = X7.tables.parts.rows.filter((r) => r[0] !== 'gear').map((r) => r.slice(0, 2))
      expect(got).toEqual(want)
    })
  })

  describe('thresholdKey', () => {
    it('識別與門檻 → 以 @ 相接，識別裡有 @ 的也接在最後', () => {
      expect([thresholdKey('@h_days', 5), thresholdKey('a@b', 1)]).toEqual(['@h_days@5', 'a@b@1'])
    })
  })
})
