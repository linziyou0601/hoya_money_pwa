/** world.ts 的測試：迷霧、燈塔、旗與奇蹟，淨值變了、刪掉交易、調了配置與島嶼幣的單位不在帳本裡時的世界，內建的鏡頭不能取代，狀態的儲存，一串寫入與調配置的性質，與畫上的表 */

import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { World, WorldConfig, WorldState } from '@/types/world'

import examples from '@/__fixtures__/examples.json'
import { pick, randomOf } from '@/__fixtures__/random'
import { say } from '@/__fixtures__/say'
import { TODAY } from '@/__fixtures__/smallLedger'
import {
  ADDED_LENSES,
  exampleLedger,
  randomGrowthWrite,
  worldFor,
  worldInput,
} from '@/__fixtures__/smallWorld'
import { list, r4 } from '@/__fixtures__/tableText'
import { BUILTIN } from '@/constants/builtinLenses'
import { COIN, CONFIG, LADDER } from '@/constants/world'
import { add } from '@/utils/write/write'

import { store, worldOf } from '../world'

/** 要檢查的實作：世界與儲存 */
interface WorldImpl {
  /** 一本帳在今天的世界 */
  world: (ledger: Ledger, state: WorldState) => World
  /** 儲存 */
  store: typeof store
}

/** 真的實作 */
const REAL: WorldImpl = { store, world: worldFor }

/** 這一層畫上的例子與表 */
const X7 = examples.examples7

/** 例子的帳本：小帳本存了人新增的鏡頭 */
const LEDGER = exampleLedger()

/** 例子的帳本的世界，沒有狀態 */
const W = worldFor(LEDGER)

/** 例子的世界儲存的狀態 */
const S = store(W)

/** 刪掉全部的交易的帳本 */
const WIPED: Ledger = { ...LEDGER, entries: [] }

/** 空的帳本：沒有交易、規則與鏡頭 */
const EMPTY: Ledger = { ...exampleLedger([]), entries: [], rules: [] }

/** 只記收支、有預算的帳本：沒有規則，鏡頭只有預算 */
const FLOW_ONLY: Ledger = {
  ...exampleLedger(ADDED_LENSES.filter((l) => l.show === 'budget')),
  rules: [],
}

/** 只有美元的帳本：歸帳的單位是美元，帳本裡沒有島嶼幣的單位 */
const USD_ONLY: Ledger = {
  ...LEDGER,
  entries: [
    {
      at: '2026-11-10T04:00:00.000Z',
      id: 'usd1',
      lines: [{ amount: 5000, from: 'otherIn', to: 'bankUSD', unit: 'USD' }],
      note: '美元的收入',
    },
  ],
  lenses: [],
  rules: [],
  unit: 'USD',
  units: LEDGER.units.filter((u) => u.code === 'USD'),
}

/** 單位各不相同的淨值的目標 */
const THREE_GOALS: Lens[] = [
  goalIn('甲', 1000000, 'TWD'),
  goalIn('乙', 20000, 'USD'),
  goalIn('丙', 3000000, 'JPY'),
]

/** 旗在表上的寫法 */
const FLAG_WORDS = { later: '之後', next: '下一面', reached: '達成' }

/** 一串寫入的起點：例子的帳本，沒有存鏡頭 */
const START = exampleLedger([])

/** 狀態裡不可逆的達成的鍵 */
const KEYS = ['era', 'goals', 'cards'] as const

/** 一串寫入裡每一步換的配置 */
const CONFIGS: Array<Partial<WorldConfig>> = [
  {},
  { buffer: 0.5 },
  { buffer: 0.95 },
  { freedom: 100 },
  { fogDays: 5 },
  { buffer: 0.6, fogDays: 60, freedom: 50 },
]

/**
 * 一個淨值的目標。
 * @param id 識別
 * @param aim 目標值
 * @param unit 單位的代號
 * @returns 鏡頭
 */
function goalIn(id: string, aim: number, unit: string): Lens {
  return {
    aim,
    from: '@netWorth',
    id,
    in: unit,
    name: id,
    show: 'goal',
    take: 'worth()',
    test: [['value >= aim', 'good']],
  }
}

/**
 * 例子的帳本在 12/6 多一筆由活存付的娛樂。
 * @param id 交易的識別
 * @param amount 金額
 * @returns 帳本
 */
function spent(id: string, amount: number): Ledger {
  const entry = {
    at: '2026-12-06T04:00:00.000Z',
    id,
    lines: [{ amount, from: 'bankA', to: 'fun', unit: 'TWD' }],
    note: '大筆支出',
  }
  return { ...LEDGER, entries: [...LEDGER.entries, entry] }
}

/**
 * 每一面旗寫成表上的一格：識別與達成、下一面或之後。
 * @param world 世界
 * @returns 一格的字
 */
function flagsOf(world: World): string {
  return list(world.flags.map((f) => `${f.id} ${FLAG_WORDS[f.flag]}`))
}

/**
 * 每一面旗寫成表上的一格，加上目標值是多少島嶼幣。
 * @param world 世界
 * @returns 一格的字
 */
function atFlagsOf(world: World): string {
  return list(
    world.flags.map(
      (f) => `${f.id} ${f.at === null ? '換算不到' : r4(f.at)} ${FLAG_WORDS[f.flag]}`,
    ),
  )
}

/**
 * 世界與它要存的狀態寫成一段字，科目的迷霧寫成清單，無限大與 NaN 寫成同一個記號。
 * @param ledger 帳本
 * @returns 一段字
 */
function worldTextOf(ledger: Ledger): string {
  const world = worldFor(ledger)
  return JSON.stringify([world, store(world)], (_, v: unknown) =>
    v instanceof Map ? [...v] : typeof v === 'number' && !Number.isFinite(v) ? 'NaN' : v,
  )
}

/**
 * 有級的每一張成就卡：識別與級。
 * @param world 世界
 * @returns 識別與級
 */
function levelsOf(world: World): Array<[string, number]> {
  return world.cards.filter((c) => c.level).map((c) => [c.id, c.level])
}

/**
 * 狀態裡的鍵讀回識別與門檻：由最後一個 @ 分開。
 * @param keys 狀態裡一個元件存的鍵，沒有存過時是沒有
 * @returns 每一個鍵的識別與門檻
 */
function keptThresholds(keys: string[] | undefined): Array<[string, number]> {
  return (keys ?? []).map((key) => {
    const at = key.lastIndexOf('@')
    return [key.slice(0, at), Number(key.slice(at + 1))]
  })
}

/**
 * 一串寫入：每一步都算得出世界，存過的鍵都留著，儲存兩次和一次相同，狀態裡存過的達成在世界裡都還在。
 * @param impl 要檢查的實作
 * @returns 第一個反例，每一串的每一步都成立時是沒有
 */
function writesCounterexample(impl: WorldImpl): string | undefined {
  for (let seed = 1; seed <= 25; seed++) {
    const random = randomOf(seed * 13)
    let ledger = START
    let state: WorldState = {}
    for (let step = 0; step < 8; step++) {
      ledger = randomGrowthWrite(ledger, random, `${seed}_${step}`)
      const where = `${seed}/${step + 1}`
      let world: World
      try {
        world = impl.world(ledger, state)
      } catch {
        return `${where}: world`
      }

      // 上一份存的鍵都留著，再算一次、再儲存一次和這一次相同
      const next = impl.store(world, state)
      const lost = KEYS.find((k) => (state[k] ?? []).some((x) => !(next[k] ?? []).includes(x)))
      if (lost) return `${where}: ${lost}`
      if (JSON.stringify(impl.store(impl.world(ledger, next), next)) !== JSON.stringify(next))
        return `${where}: twice`

      // 存過的達成：那一樣東西還在的時候，世界裡看得到那一次達成
      for (const [id, aim] of keptThresholds(state.goals)) {
        const goal = world.goals.find((g) => g.id === id && g.aim === aim)
        if (goal && !goal.done) return `${where}: goal ${id}`
      }
      for (const [id, t] of keptThresholds(state.cards)) {
        const card = world.cards.find((c) => c.id === id)
        if (card && card.open && !card.reached.includes(t)) return `${where}: card ${id}@${t}`
      }
      for (const [, t] of keptThresholds(state.era))
        if (!world.era.reached.includes(t)) return `${where}: era ${t}`
      state = next
    }
  }
  return undefined
}

/**
 * 調配置：一串寫入裡每一步換一份配置，存下來的不可逆的鍵和從頭到尾都用預設的配置相同。
 * @param impl 要檢查的實作
 * @returns 第一個反例，每一串的每一步都成立時是沒有
 */
function configCounterexample(impl: WorldImpl): string | undefined {
  for (let seed = 1; seed <= 25; seed++) {
    const random = randomOf(seed * 17)
    const knobs = randomOf(seed * 19)
    let ledger = START
    let plain: WorldState = {}
    let tuned: WorldState = {}
    for (let step = 0; step < 8; step++) {
      ledger = randomGrowthWrite(ledger, random, `${seed}_${step}`)
      tuned = { ...tuned, config: pick(knobs, CONFIGS) }
      plain = impl.store(impl.world(ledger, plain), plain)
      tuned = impl.store(impl.world(ledger, tuned), tuned)
      const differs = KEYS.find((k) => JSON.stringify(plain[k]) !== JSON.stringify(tuned[k]))
      if (differs) return `${seed}/${step + 1} ${JSON.stringify(tuned.config)}: ${differs}`
    }
  }
  return undefined
}

describe('world.ts', () => {
  describe('worldOf', () => {
    it('例子的帳本 → 每一片地離最近一次通過的對帳點幾天，超過配置的天數有迷霧', () => {
      const lands = W.land.islands.flatMap((i) => i.lands)
      expect(lands.map((x) => [x.node, x.fogDays, x.fog])).toEqual([
        ['bankA', 37, true],
        ['bankUSD', null, false],
        ['cashTWD', null, false],
        ['cashJPY', null, false],
        ['broker', null, false],
      ])
    })

    it('例子的帳本 → 燈塔的塔身是記帳的天數過了幾個級距，燈室是時代，光是財務自由的進度', () => {
      const { floors, light, room } = W.lighthouse
      expect({ floors, light: r4(light), room }).toEqual({ floors: 5, light: 0.1235, room: 2 })
    })

    it('例子的帳本 → 淨值的目標依目標值排成旗', () => {
      expect(W.flags.map((f) => [f.id, f.flag])).toEqual([
        ['goal_nw1', 'reached'],
        ['goal_nw2', 'next'],
      ])
    })

    it('例子的帳本 → 支線的目標還沒達成，沒有奇蹟', () => {
      const side = W.goals
        .filter((g) => !g.main)
        .map((g) => ({
          done: g.done,
          id: g.id,
          left: g.left,
          progress: r4(g.progress ?? 0),
          value: g.value,
        }))
      expect([side, W.wonders]).toEqual([
        [{ done: false, id: 'goal_save', left: 40528, progress: 0.8649, value: 259472 }],
        [],
      ])
    })

    it('例子的帳本 → 宣告了用途的鏡頭都合格，沒有問題', () => {
      expect(W.problems).toEqual([])
    })

    it('花掉 1 萬 → 格數變少、沉下去的變多，時代守得住，這一級走了 0', () => {
      const a = worldFor(spent('e40', 10000))
      expect([a.land.cells, a.land.sunk, a.era.era, a.era.xp]).toEqual([122, 41, 2, 0])
    })

    it('花掉 1 萬 → 旗照現在的值還沒到，照狀態是達成', () => {
      const ledger = spent('e40', 10000)
      const flags = (world: World): string[] => world.flags.map((f) => f.flag)
      expect([flags(worldFor(ledger)), flags(worldFor(ledger, S))]).toEqual([
        ['next', 'later'],
        ['reached', 'next'],
      ])
    })

    it('花掉 6 萬 → 時代退一級，到過的門檻沒有狀態時與有狀態時相同', () => {
      const ledger = spent('e41', 60000)
      const a = worldFor(ledger)
      const b = worldFor(ledger, S)
      expect([a.era.era, Math.round(a.era.xp * 1000) / 1000, a.era.reached, b.era.reached]).toEqual(
        [1, 0.429, [100000, 200000], [100000, 200000]],
      )
    })

    it('刪掉全部的交易 → 沒有狀態時只有守住預算的有級，有狀態時存過的級都在', () => {
      const b = worldFor(WIPED, S)
      const lost = keptThresholds(S.cards).filter(
        ([id, t]) => !b.cards.find((c) => c.id === id)?.reached.includes(t),
      )
      expect([levelsOf(worldFor(WIPED)), lost]).toEqual([
        [
          ['@p_budget', 2],
          ['@p_budget_run3', 1],
        ],
        [],
      ])
    })

    it('緩衝調成七成之後花掉 6 萬 → 淨值沒有跌破起點的七成，時代沒有退', () => {
      const tuned: WorldState = { ...S, config: { buffer: 0.7 } }
      expect(worldFor(spent('e41', 60000), tuned).era.era).toBe(2)
    })

    it('只有美元的帳本、沒有島嶼幣的單位 → 換不到島嶼幣，沒有時代、沒有格數', () => {
      const w = worldFor(USD_ONLY)
      expect([w.era.era, w.land.cells]).toEqual([0, 0])
    })

    it('同一本帳加上島嶼幣的單位 → 5,000 美元是 155,000 島嶼幣，時代 1', () => {
      const units = LEDGER.units.filter((u) => ['USD', COIN].includes(u.code))
      const w = worldFor({ ...USD_ONLY, units })
      expect([w.era.era, w.land.assets]).toEqual([1, 155000])
    })

    it('空的帳本 → 沒有任務完成、沒有卡有級、時代 0、一片海、狀態是空的', () => {
      const w = worldFor(EMPTY)
      expect([
        w.tasks.filter((t) => t.done).length,
        w.cards.filter((c) => c.level).length,
        w.era.era,
        w.land.cells,
        w.boats.length,
        store(w),
      ]).toEqual([0, 0, 0, 0, 0, {}])
    })

    it('只記收支、有預算的帳本 → 沒有對帳點，沒有迷霧', () => {
      const lands = worldFor(FLOW_ONLY).land.islands.flatMap((i) => i.lands)
      expect(lands.filter((x) => x.fog)).toEqual([])
    })

    it('歸帳的單位換成美元、日圓 → 整份描述與要存的狀態都和新台幣時相同', () => {
      const base = worldTextOf(LEDGER)
      expect([
        worldTextOf({ ...LEDGER, unit: 'USD' }) === base,
        worldTextOf({ ...LEDGER, unit: 'JPY' }) === base,
      ]).toEqual([true, true])
    })

    it('沒有給換算 → 島嶼幣以外的單位的目標換算不到，排在換算得到的後面', () => {
      const world = worldOf({ ...worldInput(exampleLedger(THREE_GOALS)), price: undefined })
      expect(world.flags.map((f) => [f.id, f.at, f.flag])).toEqual([
        ['甲', 1000000, 'next'],
        ['乙', null, 'later'],
        ['丙', null, 'later'],
      ])
    })

    it('帳本裡新增一個和內建的還清同識別的鏡頭 → 寫入交回問題，內建的鏡頭不能取代', () => {
      const paid = BUILTIN.find((l) => l.id === '@d_paid')
      const mine = { ...paid, where: { all: [{ held: true }, { not: { under: ['cardG'] } }] } }
      const written = add(LEDGER, 'lens', mine, BUILTIN)
      expect('problems' in written ? written.problems.map(say) : []).toEqual([
        '識別不能以 @ 開頭：@d_paid',
      ])
    })

    it('例子用的鏡頭、配置、梯子、島嶼幣與今天 → 和畫上的例子相同', () => {
      expect([ADDED_LENSES, CONFIG, LADDER, COIN, TODAY]).toEqual([
        X7.lenses,
        X7.config,
        X7.ladder,
        X7.coin,
        X7.today,
      ])
    })

    it('畫上的表：每一片地 → 每一片地的格數、沉下去的、雨雲與迷霧的天數相同', () => {
      const got = W.land.islands.flatMap((i) =>
        i.lands.map((x) => [
          i.name,
          x.node,
          x.unit,
          x.cells,
          x.sunk,
          x.cloud ? r4(x.cloud) : '-',
          x.fogDays ?? '-',
        ]),
      )
      expect(got).toEqual(X7.tables.land.rows)
    })

    it('畫上的表：世界的量 → 格數、時代、財務自由、燈塔、船、旗與奇蹟相同', () => {
      const boats = W.boats.map(
        (b) => `${b.name} ${b.kind === 'outflow' ? '流出' : '流入'} ${b.amount}`,
      )
      const got = [
        ['全部的格數', W.land.cells],
        ['沉下去的格數', W.land.sunk],
        ['負債比', r4(W.land.ratio)],
        ['下一格要多少', W.land.next.cost],
        ['這一格走了多少', Math.round(W.land.next.progress * 100) / 100],
        ['時代', W.era.era],
        ['這一級走了多少', Math.round(W.era.xp * 1000) / 1000],
        ['到過的門檻', list(W.era.reached)],
        ['財務自由的進度', r4(W.freedom.progress)],
        ['燈塔的塔身', W.lighthouse.floors],
        ['燈塔的燈室', W.lighthouse.room],
        ['燈塔的光', r4(W.lighthouse.light)],
        ['船', list(boats)],
        ['旗', flagsOf(W)],
        ['奇蹟', list(W.wonders)],
      ]
      expect(got).toEqual(X7.tables.totals.rows)
    })

    it('畫上的表：島嶼幣 → 換了歸帳的單位與目標的單位，時代、格數與旗的島嶼幣相同', () => {
      const row = (name: string, ledger: Ledger): Array<number | string> => {
        const w = worldFor(ledger)
        return [name, w.era.era, list(w.era.reached), w.land.cells, atFlagsOf(w)]
      }
      expect([
        row('歸帳的單位是新台幣', LEDGER),
        row('歸帳的單位換成美元', { ...LEDGER, unit: 'USD' }),
        row('三個目標的單位不同', exampleLedger(THREE_GOALS)),
      ]).toEqual(X7.tables.coin.rows.map(([name, , ...rest]) => [name, ...rest]))
    })

    it('畫上的表：淨值變了之後 → 格數、時代、到過的門檻與旗相同', () => {
      const row = (name: string, ledger: Ledger): Array<number | string> => {
        const a = worldFor(ledger)
        const b = worldFor(ledger, S)
        return [
          name,
          a.land.cells,
          a.land.sunk,
          a.era.era,
          list(b.era.reached),
          flagsOf(a),
          flagsOf(b),
        ]
      }
      expect([
        row('現在', LEDGER),
        row('花掉 1 萬', spent('e40', 10000)),
        row('花掉 6 萬', spent('e41', 60000)),
      ]).toEqual(X7.tables.scenes.rows)
    })

    it('畫上的表：刪除全部的交易之後有級的成就卡 → 沒有狀態時與有狀態時相同', () => {
      const said = (world: World): string => list(levelsOf(world).map(([id, n]) => `${id} ${n}`))
      expect([
        ['沒有狀態', said(worldFor(WIPED))],
        ['有狀態', said(worldFor(WIPED, S))],
      ]).toEqual(X7.tables.wiped.rows)
    })
  })

  describe('store', () => {
    it('例子的世界 → 時代與目標的鍵，成就卡的鍵是每一張卡到過的每一個門檻', () => {
      const reached = W.cards.flatMap((c) => c.reached.map((t) => `${c.id}@${t}`)).sort()
      expect([S.era, S.goals, S.cards]).toEqual([
        ['era@100000', 'era@200000'],
        ['goal_nw1@200000'],
        reached,
      ])
    })

    it('狀態寫成檔案再讀回來 → 相同，恢復之後再儲存一次也相同', () => {
      const again = store(worldFor(LEDGER, S), S)
      expect([JSON.stringify(JSON.parse(JSON.stringify(S))), JSON.stringify(again)]).toEqual([
        JSON.stringify(S),
        JSON.stringify(S),
      ])
    })

    it('沒有新的達成 → 交回上一份狀態', () => {
      expect(store(worldFor(LEDGER, S), S)).toBe(S)
    })

    it('人調過的配置 → 再儲存一次還在', () => {
      const tuned: WorldState = { ...S, config: { buffer: 0.7 } }
      expect(store(worldFor(spent('e41', 60000), tuned), tuned).config).toEqual({ buffer: 0.7 })
    })

    it('外層交進來的畫面的選擇 → 再儲存一次原樣留著', () => {
      const chosen: WorldState = { ...S, screen: { style: 'thai', surface: 'paper' } }
      expect(store(worldFor(LEDGER, chosen), chosen).screen).toEqual({
        style: 'thai',
        surface: 'paper',
      })
    })

    it('隨機的一串寫入 → 每一步都算得出世界，存過的鍵都留著，儲存兩次和一次相同，存過的達成世界裡都還在', () => {
      expect(writesCounterexample(REAL)).toBeUndefined()
    })

    it('儲存時只留這一次算出來的 → 找得到反例', () => {
      const fresh: typeof store = (world, prev = {}) => ({ ...prev, ...store(world, {}) })
      expect(writesCounterexample({ ...REAL, store: fresh })).toBeDefined()
    })

    it('重算時不讀狀態 → 找得到反例', () => {
      expect(writesCounterexample({ ...REAL, world: (ledger) => worldFor(ledger) })).toBeDefined()
    })

    it('隨機的一串寫入、每一步換一份配置 → 存下來的不可逆的鍵和一直用預設的配置相同', () => {
      expect(configCounterexample(REAL)).toBeUndefined()
    })

    it('存的是現在的時代，會退、隨著緩衝變 → 找得到反例', () => {
      const current: typeof store = (world, prev = {}) => ({
        ...store(world, prev),
        era: [...new Set([...(prev.era ?? []), `era@${world.era.era}`])].sort(),
      })
      expect(configCounterexample({ ...REAL, store: current })).toBeDefined()
    })

    it('畫上的表：儲存交出的狀態 → 每一個元件存的鍵相同，裝上範本不移植', () => {
      const got = [
        ['era', list(S.era ?? [])],
        ['goals', list(S.goals ?? [])],
        ['cards', list(S.cards ?? [])],
      ]
      expect(got).toEqual(X7.tables.state.rows.filter((r) => r[0] !== 'gear'))
    })
  })
})
