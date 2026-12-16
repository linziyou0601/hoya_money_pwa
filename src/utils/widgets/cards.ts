/** 卡：一個值、一樣資源、一個量走到哪裡、一張成就與島上的一樣東西，各畫成一張卡、一格或一條，每一個函式交出畫它要的屬性 */

import type { Lens } from '@/types/lens'
import type { AmountValue, IconId } from '@/types/parts'
import type { KeeperLook } from '@/types/screen'
import type {
  DetailCardProps,
  DetailThing,
  Env,
  GaugeProps,
  KeeperProps,
  ListRowProps,
  NumberCardProps,
  PrizeCardProps,
  PrizeState,
  ProgressHeadProps,
  ResourceDelta,
  ResourceTileProps,
} from '@/types/widgets'

import { BOAT_TIERS, BUILDING_TIERS } from '@/constants/world'
import { sumOf } from '@/utils/ledger/decimal'
import { isFiniteNumber } from '@/utils/ledger/value'
import { keyName } from '@/utils/lens/lensSpec'
import { kindOfLens } from '@/utils/lens/valueKind'
import { amountText } from '@/utils/parts/format'
import { rungs } from '@/utils/world/ladder'

import { lensFormula, testText } from './formula'
import {
  amountOf,
  cellsText,
  countDecimals,
  countOf,
  dotted,
  faceOf,
  failOf,
  lensName,
  levelName,
  moneyText,
  nameOf,
  ownFace,
  percentText,
  spanText,
} from './shared'

/** 島主的表情：照開著的燈號裡最嚴重的那一個 */
const MOODS = [
  ['critical', 'panic'],
  ['serious', 'worried'],
  ['warning', 'focus'],
] as const

/** 分級的成就數的單位：鏡頭只照一種時間分段時，數的是成立了幾段 */
const COUNT_UNITS = ['day', 'week', 'month', 'year'] as const

/** 船的大小的鍵 */
const BOAT_SIZES = ['small', 'medium', 'large'] as const

/**
 * 級距：不超過一個數的最大的那一個，與比它大的最小的那一個。
 * @param n 數
 * @returns [下面的級距, 上面的級距]，沒有下面的時是 0
 */
function rungsAround(n: number): [number, number] {
  return [rungs(n).at(-1) ?? 0, rungs(n * 5 + 5).find((t) => t > n) ?? 1]
}

/**
 * 分級的成就數的單位：鏡頭只照一種時間分段時是那一種時間，其餘看不出單位。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 單位，看不出時是沒有
 */
function countUnit(env: Env, lens: Lens): string | undefined {
  const by = (lens.by ?? []).map(keyName)
  const unit = by.length === 1 ? COUNT_UNITS.find((u) => u === by[0]) : undefined
  return unit ? env.say({ key: `widgets.prize.units.${unit}` }) : undefined
}

/**
 * 分級的數加上單位。
 * @param env 環境
 * @param lens 鏡頭
 * @param value 數值
 * @returns 字
 */
function countWithUnit(env: Env, lens: Lens, value: number): string {
  const unit = countUnit(env, lens)
  return unit ? `${countOf(env, value)} ${unit}` : countOf(env, value)
}

/**
 * 規模：過了幾個門檻。
 * @param value 數值
 * @param tiers 門檻
 * @returns 第幾級，由 0 起
 */
function tierOf(value: number, tiers: number[]): number {
  return tiers.filter((t) => value >= t).length
}

/**
 * 數字卡：鏡頭現在的值、判定的等級與今天所在的那一段；目標值是數字時多一條走到哪裡的長條；換不了時寫無法換算，沒有值時寫 -。
 * @param env 環境
 * @param lens 鏡頭
 * @param options 選取的鏡頭
 * @param options.selected 選取的鏡頭
 * @returns 數字卡的屬性
 */
export function figureCard(
  env: Env,
  lens: Lens,
  options: { selected?: string } = {},
): NumberCardProps {
  const { book, evaluator, ledger } = env
  const result = evaluator.resultOf(lens)
  const cells = result.rows[0]?.cells ?? []
  const cell = result.todayIndex >= 0 ? cells[result.todayIndex] : undefined
  const money = kindOfLens(lens, env.all).value === 'money'
  const value = result.value
  const aim = isFiniteNumber(lens.aim) ? lens.aim : undefined

  // 值：金額照單位寫，其餘是數，最多兩位小數；換不了時寫無法換算與哪個單位幾筆換不到
  const fail = failOf(env, result.error, lens.in)
  const shown = fail
    ? {
        amount: { error: fail, value: NaN },
        problem: fail.tip.join(env.say({ key: 'common.listSeparator' })),
      }
    : !isFiniteNumber(value)
      ? { value: env.say({ key: 'parts.empty' }) }
      : money
        ? { amount: amountOf(value, lens.in, book, ledger.unit) }
        : { amount: { decimals: countDecimals(value), value } }

  // 說明：等級的名稱、目標值與這一段的名稱，整個期間只有一段時不寫這一段
  const note = dotted(env, [
    isFiniteNumber(value) && result.level ? levelName(env, result.level) : undefined,
    aim === undefined
      ? undefined
      : env.say({
          key: 'widgets.figure.aim',
          params: {
            amount: money
              ? moneyText(env, aim, book.decimalsOf(lens.in) ?? 0)
              : amountText(aim, env.locale),
          },
        }),
    cell && cells.length > 1 ? spanText(cell) : undefined,
  ])
  return {
    key: lens.id,
    name: lensName(env, lens),
    ...shown,
    ...(result.level && isFiniteNumber(value) ? { level: result.level } : {}),
    ...(note ? { note } : {}),
    ...(aim !== undefined && aim > 0 && isFiniteNumber(value)
      ? { meter: { value: value / aim, ...(result.level ? { level: result.level } : {}) } }
      : {}),
    ...(lens.id === options.selected ? { selected: true } : {}),
    on: { press: { id: lens.id, type: 'lens' } },
  }
}

/**
 * 資源格：淨值、資產、負債、這個月的結餘，各帶一行比上個月多多少；那一格的鏡頭有換不了的值時寫無法換算、不寫變動。
 * @param env 環境
 * @returns 每一格的屬性
 */
export function resourceTiles(env: Env): ResourceTileProps[] {
  const { book, evaluator, ledger, world } = env
  const d = book.decimalsOf(ledger.unit) ?? 0
  const money = (v: number, signed = false): string => moneyText(env, v, d, signed)

  // 上個月的值：內建的逐月的鏡頭在今天那一段的前一段
  const before = (id: string): number | undefined => {
    const result = evaluator.resultOf(evaluator.lensById(id))
    return result.todayIndex > 0 ? result.cellValue(result.todayIndex - 1) : undefined
  }
  const change = (
    now: number,
    was: number | undefined,
    since: string,
  ): ResourceDelta | undefined => {
    if (!isFiniteNumber(was)) return undefined
    const moved = now - was
    return {
      text: `${since} ${money(moved, true)}`,
      ...(moved ? { dir: moved > 0 ? 'up' : 'down' } : {}),
    }
  }

  // 這個月的流入與流出：世界裡的船
  const inflow = sumOf(world.boats.filter((b) => b.kind === 'inflow').map((b) => b.amount))
  const outflow = sumOf(world.boats.filter((b) => b.kind === 'outflow').map((b) => b.amount))

  // 一格：換不了的寫無法換算，提示寫原因
  const tile = (
    key: ResourceTileProps['key'],
    icon: IconId,
    value: number,
    delta: ResourceDelta | undefined,
    tip: string,
    lens: string,
    look: Partial<AmountValue> = {},
  ): ResourceTileProps => {
    const fail = failOf(env, evaluator.resultOf(evaluator.lensById(lens)).error, ledger.unit)
    const name = env.say({ key: `widgets.tiles.${key}` })
    return {
      amount: fail ? { error: fail, value: NaN } : { decimals: d, value, ...look },
      ...(delta && !fail ? { delta } : {}),
      icon,
      key,
      name,
      on: { press: { id: lens, type: 'lens' } },
      tip: [name, ...(fail ? [fail.name, ...fail.tip] : [money(value, look.signed), tip])],
    }
  }
  const net = evaluator.resultOf(evaluator.lensById('@netWorth')).value
  const netValue = isFiniteNumber(net) ? net : 0
  const monthEnd = env.say({ key: 'widgets.tiles.sinceMonthEnd' })
  return [
    tile(
      'net',
      'ph:coins',
      netValue,
      change(netValue, before('@worthMonthly'), monthEnd),
      env.say({ key: 'widgets.tiles.era', params: { n: world.era.era } }),
      '@netWorth',
      { balance: true },
    ),
    tile(
      'assets',
      'ph:island',
      world.land.assets,
      change(world.land.assets, before('@assetsMonthly'), monthEnd),
      env.say({
        key: 'widgets.tiles.cells',
        params: { count: amountText(world.land.cells, env.locale), n: world.land.cells },
      }),
      '@assets',
    ),
    tile(
      'debts',
      'ph:anchor',
      world.land.owed,
      change(world.land.owed, before('@debtsMonthly'), monthEnd),
      env.say({
        key: 'widgets.tiles.ratio',
        params: { percent: percentText(env, world.land.ratio) },
      }),
      '@debts',
    ),
    tile(
      'month',
      'ph:calendar-dots',
      inflow - outflow,
      change(
        inflow - outflow,
        before('@flowMonthly'),
        env.say({ key: 'widgets.tiles.sinceMonth' }),
      ),
      env.say({ key: 'widgets.tiles.flow', params: { in: money(inflow), out: money(outflow) } }),
      '@boats',
      { balance: true, signed: true },
    ),
  ]
}

/**
 * 時代的長條：現在第幾級、這一級的起訖，滑過寫走了幾成，按了打開時代怎麼算。
 * @param env 環境
 * @returns 等級的長條的屬性
 */
export function eraGauge(env: Env): GaugeProps {
  const { era } = env.world
  const from = moneyText(env, era.from)
  const to = moneyText(env, era.to)
  const xp = Math.max(0, Math.min(1, era.xp))
  const name = env.say({ key: 'widgets.era.name' })
  const level = env.say({ key: 'widgets.era.level', params: { n: era.era } })
  return {
    key: 'era',
    meter: { value: xp },
    name,
    note: `${from} - ${to}`,
    on: { press: { topic: 'era', type: 'how' } },
    tip: [
      name,
      env.say({ key: 'widgets.era.range', params: { from, level, to } }),
      env.say({ key: 'widgets.era.walked', params: { percent: percentText(env, xp) } }),
    ],
    value: level,
  }
}

/**
 * 島主的頭像：表情照開著的燈號裡最嚴重的那一個，滑過寫為什麼是這個表情，按了打開進展。
 * @param env 環境
 * @param look 島主的物種與穿戴
 * @returns 島主的頭像的屬性
 */
export function keeperOf(env: Env, look?: KeeperLook): KeeperProps {
  const levels = env.world.signals.map((s) => s.level)
  const hit = MOODS.find(([level]) => levels.includes(level))
  const expression = hit?.[1] ?? 'smile'
  const mood = env.say({ key: `widgets.keeper.moods.${expression}` })
  const name = env.say({ key: 'widgets.keeper.name' })
  return {
    expression,
    key: 'keeper',
    name,
    on: { press: { to: 'progress', type: 'go' } },
    ...(look ? { look } : {}),
    tip: [
      name,
      hit
        ? env.say({
            key: 'widgets.keeper.level',
            params: { level: levelName(env, hit[0]) ?? '', mood },
          })
        : env.say({ key: 'widgets.keeper.calm', params: { mood } }),
      env.say({ key: 'widgets.keeper.open' }),
    ],
  }
}

/**
 * 進展最上面那一張：時代是第幾級、這一級的起訖與走到哪裡；財務自由是走了幾成，下面寫淨值夠過幾個月與目標。
 * @param env 環境
 * @returns 時代與財務自由
 */
export function progressHead(env: Env): ProgressHeadProps {
  const { freedom } = env.world
  const era = eraGauge(env)
  return {
    era: { meter: era.meter.value, name: era.name, note: era.note ?? '', value: era.value },
    freedom: {
      name: env.say({ key: 'widgets.freedom.name' }),
      note: env.say({
        key: 'widgets.freedom.months',
        params: { aim: freedom.aim, months: Math.floor(freedom.months) },
      }),
      value: Math.max(0, freedom.progress),
      ...(freedom.progress >= 1 ? { level: 'good' } : {}),
    },
  }
}

/**
 * 成就卡：達成一次的寫達成了沒有、還差多少；分級的寫現在的數與下一級的門檻，到了第一級以後多寫第幾級；按了打開放大的成就卡。
 * @param env 環境
 * @param lens 鏡頭
 * @param card 世界裡的那一張成就卡
 * @returns 成就卡的屬性
 */
export function prizeCard(env: Env, lens: Lens, card: PrizeState): PrizeCardProps {
  const name = lensName(env, lens)
  const base = {
    key: lens.id,
    ...ownFace({ ...lens, name }),
    name,
    on: { press: { id: lens.id, type: 'prize' as const } },
  }
  if (!card.open) return { ...base, away: true, note: env.say({ key: 'widgets.prize.closed' }) }

  // 達成一次的：達成了沒有、還差多少
  if (card.once) {
    const note = card.done
      ? env.say({ key: 'widgets.prize.done' })
      : isFiniteNumber(card.left)
        ? env.say({ key: 'widgets.left', params: { amount: countOf(env, card.left) } })
        : env.say({ key: 'widgets.prize.undone' })
    return {
      ...base,
      note,
      ...(card.done
        ? { done: true }
        : { meter: { value: Math.max(0, Math.min(1, card.progress ?? 0)) } }),
    }
  }

  // 分級的：過了幾個級距是第幾級，長條是這一級到下一級走了多少
  const count = card.n ?? 0
  const level = card.level ?? 0
  const [below, next] = rungsAround(count)
  return {
    ...base,
    note: env.say({
      key: 'widgets.prize.count',
      params: { n: countOf(env, count), next: countWithUnit(env, lens, next) },
    }),
    ...(level > 0 ? { count: level, done: true } : {}),
    meter: { value: (count - below) / (next - below) },
  }
}

/**
 * 每一級：分級的成就由第 1 級列到下一級，到了的寫達成，下一級寫還差多少；達成一次的與還沒開啟的沒有。
 * @param env 環境
 * @param lens 鏡頭
 * @param card 世界裡的那一張成就卡
 * @returns 每一級的列
 */
export function prizeLevels(env: Env, lens: Lens, card: PrizeState): ListRowProps[] {
  if (!card.open || card.once) return []
  const n = card.n ?? 0
  const [, next] = rungsAround(n)
  return rungs(next).map((t, i) => ({
    icon: n >= t ? 'ph:check-circle' : 'ph:circle-dashed',
    key: `rung${i + 1}`,
    name: env.say({ key: 'widgets.prize.level', params: { n: i + 1 } }),
    note: countWithUnit(env, lens, t),
    value:
      n >= t
        ? env.say({ key: 'widgets.prize.done' })
        : env.say({ key: 'widgets.left', params: { amount: countWithUnit(env, lens, t - n) } }),
  }))
}

/**
 * 成就卡的說明：算什麼、怎麼算成立、怎麼達成，算式裡讀別的鏡頭的寫成那個鏡頭的名稱。
 * @param env 環境
 * @param lens 鏡頭
 * @param card 世界裡的那一張成就卡
 * @returns 每一列
 */
export function prizeAbout(env: Env, lens: Lens, card: PrizeState): ListRowProps[] {
  const tests = (lens.test ?? [])
    .filter(([, level]) => level === 'good')
    .map(([c]) => testText(env, c))
  const once = card.open ? card.once : isFiniteNumber(lens.aim)
  return [
    {
      icon: 'ph:function',
      key: 'take',
      name: env.say({ key: 'widgets.prize.take' }),
      note: lensFormula(env, lens),
    },
    {
      icon: 'ph:check-circle',
      key: 'test',
      name: env.say({ key: 'widgets.prize.test' }),
      note: tests.join(env.say({ key: 'widgets.comma' })) || env.say({ key: 'parts.empty' }),
    },
    {
      icon: 'ph:medal',
      key: 'how',
      name: env.say({ key: 'widgets.prize.how' }),
      note: once
        ? env.say({
            key: 'widgets.prize.once',
            params: { aim: countOf(env, isFiniteNumber(lens.aim) ? lens.aim : 0) },
          })
        : env.say({ key: 'widgets.prize.graded', params: { list: rungs(10) } }),
    },
  ]
}

/**
 * 成就卡的現在：現在的數或達成了沒有，分級的多一列到過的級，還沒開啟的寫還沒開啟。
 * @param env 環境
 * @param lens 鏡頭
 * @param card 世界裡的那一張成就卡
 * @returns 每一列
 */
export function prizeNow(env: Env, lens: Lens, card: PrizeState): ListRowProps[] {
  const now = env.say({ key: 'widgets.prize.now' })
  if (!card.open)
    return [
      {
        away: true,
        icon: 'ph:lock-simple',
        key: 'now',
        name: now,
        value: env.say({ key: 'widgets.prize.closed' }),
      },
    ]
  if (card.once)
    return [
      {
        icon: 'ph:gauge',
        key: 'now',
        name: now,
        value: card.done
          ? env.say({ key: 'widgets.prize.done' })
          : isFiniteNumber(card.value)
            ? countOf(env, card.value)
            : env.say({ key: 'widgets.prize.undone' }),
      },
    ]
  const [, next] = rungsAround(card.n ?? 0)
  const reached = card.reached ?? []
  return [
    {
      icon: 'ph:gauge',
      key: 'now',
      name: now,
      note: env.say({ key: 'widgets.prize.next', params: { n: countOf(env, next) } }),
      value: countOf(env, card.n ?? 0),
    },
    {
      icon: 'ph:stairs',
      key: 'reached',
      name: env.say({ key: 'widgets.prize.reached' }),
      note: reached.length
        ? reached.map((x) => countOf(env, x)).join(env.say({ key: 'common.listSeparator' }))
        : env.say({ key: 'parts.empty' }),
      value: env.say({ key: 'widgets.prize.level', params: { n: card.level ?? 0 } }),
    },
  ]
}

/**
 * 一樣東西的詳細：上面是它在島上的樣子、名稱與一個大的數字，下面是幾列，最後是怎麼算與打開它的事件；地、島嶼、負債、船、旗、奇蹟與燈塔各一種。
 * @param env 環境
 * @param thing 島上的一樣東西
 * @returns 詳細的卡的屬性，找不到那一樣東西時是燈塔
 */
export function detailCard(env: Env, thing: DetailThing): DetailCardProps {
  const { book, ledger, world } = env
  const d = book.decimalsOf(ledger.unit) ?? 0
  const islands = world.land.islands

  // 一片地：建築、名稱、類別與單位、價值，幾列是格數、沉下去、帳面虧了與迷霧
  if (thing.kind === 'land') {
    const island = islands.find((is) =>
      is.lands.some((l) => l.node === thing.node && l.unit === thing.unit),
    )
    const land = island?.lands.find((l) => l.node === thing.node && l.unit === thing.unit)
    if (island && land)
      return {
        art: {
          island: islands.indexOf(island),
          kind: 'building',
          tier: tierOf(land.cells, BUILDING_TIERS),
        },
        how: 'land',
        key: `land:${land.node}|${land.unit}`,
        name: nameOf(book, land.node),
        note: dotted(env, [island.name, land.unit]),
        open: { id: land.node, type: 'ledger' },
        rows: [
          {
            icon: 'ph:hexagon',
            key: 'cells',
            name: env.say({ key: 'widgets.detail.cellsName' }),
            value: cellsText(env, land.cells),
          },
          ...(land.sunk
            ? [
                {
                  icon: 'ph:waves' as const,
                  key: 'sunk',
                  name: env.say({ key: 'widgets.detail.sunk' }),
                  value: cellsText(env, land.sunk),
                },
              ]
            : []),
          ...(land.cloud
            ? [
                {
                  icon: 'ph:cloud-rain' as const,
                  key: 'cloud',
                  name: env.say({ key: 'widgets.detail.cloud' }),
                  value: percentText(env, land.cloud),
                },
              ]
            : []),
          ...(land.fog
            ? [
                {
                  icon: 'ph:cloud-fog' as const,
                  key: 'fog',
                  name: env.say({ key: 'widgets.detail.fog' }),
                  value: env.say({
                    key: 'widgets.detail.fogDays',
                    params: { n: land.fogDays ?? 0 },
                  }),
                },
              ]
            : []),
        ],
        total: {
          amount: { decimals: d, value: land.worth },
          name: env.say({ key: 'widgets.detail.worth' }),
        },
      }
  }

  // 一座島嶼：建築、名稱、格數、價值，幾列是每一片地，按了看那一片地
  if (thing.kind === 'island') {
    const i = islands.findIndex((is) => is.group === thing.cls)
    const island = islands[i]
    if (island) {
      const count = island.lands.reduce((sum, l) => sum + l.cells, 0)
      return {
        art: { island: i, kind: 'building', tier: tierOf(count, BUILDING_TIERS) },
        how: 'land',
        key: `island:${island.group}`,
        name: island.name,
        note: cellsText(env, count),
        open: { id: island.group, type: 'node' },
        rows: island.lands.map((l) => ({
          key: `${l.node}|${l.unit}`,
          ...faceOf(book, l.node),
          amount: { decimals: d, value: l.worth },
          name: nameOf(book, l.node),
          note: cellsText(env, l.cells),
          on: { press: { thing: { kind: 'land', node: l.node, unit: l.unit }, type: 'thing' } },
        })),
        total: {
          amount: { decimals: d, value: sumOf(island.lands.map((l) => l.worth)) },
          name: env.say({ key: 'widgets.detail.worth' }),
        },
      }
    }
  }

  // 一筆負債：吊車、還欠多少，幾列是沉下去與全部的負債比
  if (thing.kind === 'debt') {
    const debt = world.land.debts.find((x) => x.node === thing.node)
    if (debt)
      return {
        art: { cleared: false, kind: 'crane' },
        how: 'land',
        key: `debt:${debt.node}`,
        name: nameOf(book, debt.node),
        note: debt.unit,
        open: { id: debt.node, type: 'ledger' },
        rows: [
          {
            icon: 'ph:waves',
            key: 'cells',
            name: env.say({ key: 'widgets.detail.sunk' }),
            value: cellsText(env, debt.cells),
          },
          {
            icon: 'ph:percent',
            key: 'ratio',
            name: env.say({ key: 'widgets.detail.ratio' }),
            value: percentText(env, world.land.ratio),
          },
        ],
        total: {
          amount: { decimals: d, value: debt.owed },
          name: env.say({ key: 'widgets.detail.owed' }),
        },
      }
  }

  // 一艘船：這個月一個類別的流入或流出，船的大小照流了多少
  if (thing.kind === 'boat') {
    const boat = world.boats.find((b) => b.group === thing.cls && b.kind === thing.flow)
    if (boat) {
      const tier = tierOf(boat.amount, BOAT_TIERS)
      const inflow = thing.flow === 'inflow'
      return {
        art: { flow: thing.flow, kind: 'boat', tier },
        how: 'boats',
        key: `boat:${boat.group}|${thing.flow}`,
        name: boat.name,
        note: env.say({ key: inflow ? 'widgets.detail.monthIn' : 'widgets.detail.monthOut' }),
        open: { id: boat.group, type: 'node' },
        rows: [
          {
            icon: 'ph:boat',
            key: 'size',
            name: env.say({ key: 'widgets.detail.boat' }),
            value: env.say({ key: `widgets.detail.sizes.${BOAT_SIZES[tier] ?? 'large'}` }),
          },
        ],
        total: {
          amount: {
            decimals: d,
            kind: thing.flow,
            signed: true,
            value: inflow ? boat.amount : -boat.amount,
          },
          name: env.say({ key: inflow ? 'widgets.detail.in' : 'widgets.detail.out' }),
        },
      }
    }
  }

  // 旗與奇蹟：目標值、現在與進度
  if (thing.kind === 'flag' || thing.kind === 'wonder') {
    const goal = world.goals.find((g) => g.id === thing.id)
    const lens = env.all.find((l) => l.id === thing.id)
    const flag = world.flags.find((f) => f.id === thing.id)?.flag
    if (goal && lens) {
      const gd = book.decimalsOf(goal.unit) ?? 0
      const name = lensName(env, lens)
      return {
        art:
          thing.kind === 'flag'
            ? { kind: 'flag', state: flag ?? 'later' }
            : { badge: lens.badge ?? null, kind: 'wonder', name },
        key: `${thing.kind}:${goal.id}`,
        name,
        note: env.say({
          key: `widgets.detail.flags.${goal.done ? 'reached' : flag === 'next' ? 'next' : 'later'}`,
        }),
        open: { id: goal.id, type: 'lens' },
        rows: [
          ...(isFiniteNumber(goal.value)
            ? [
                {
                  icon: 'ph:gauge' as const,
                  key: 'value',
                  name: env.say({ key: 'widgets.prize.now' }),
                  value: moneyText(env, goal.value, gd),
                },
              ]
            : []),
          ...(isFiniteNumber(goal.progress)
            ? [
                {
                  icon: 'ph:flag-pennant' as const,
                  key: 'progress',
                  meter: { value: goal.progress },
                  name: env.say({ key: 'widgets.detail.progress' }),
                  value: percentText(env, goal.progress),
                },
              ]
            : []),
        ],
        total: {
          amount: {
            decimals: gd,
            value: goal.aim,
            ...(goal.unit === ledger.unit ? {} : { unit: goal.unit }),
          },
          name: env.say({ key: 'widgets.detail.aim' }),
        },
        ...(thing.kind === 'flag' ? { how: 'flags' } : {}),
      }
    }
  }

  // 燈塔：層數、燈室與光
  const { light, floors, room } = world.lighthouse
  return {
    art: { floors, kind: 'lighthouse', light, room },
    how: 'lighthouse',
    key: 'lighthouse',
    name: env.say({ key: 'widgets.detail.lighthouse' }),
    note: env.say({ key: 'widgets.detail.room', params: { n: room } }),
    rows: [
      {
        icon: 'ph:stack',
        key: 'floors',
        name: env.say({ key: 'widgets.detail.floorsName' }),
        value: env.say({ key: 'widgets.detail.floors', params: { n: floors } }),
      },
      {
        icon: 'ph:lighthouse',
        key: 'room',
        name: env.say({ key: 'widgets.detail.roomName' }),
        value: env.say({ key: 'widgets.detail.roomKind', params: { n: room } }),
      },
      {
        icon: 'ph:sun',
        key: 'light',
        meter: { value: light },
        name: env.say({ key: 'widgets.detail.light' }),
        value: percentText(env, light),
      },
    ],
  }
}
