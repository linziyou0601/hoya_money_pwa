/** 有橫軸的圖的比例與位置：值域、連續有值的段、折線的點、末端的字、橫軸寫哪幾個字、刻度是金額的主圖，與長條、面積、瀑布、K 線、記號與小走勢的每一塊 */

import type {
  ChartFrameProps,
  ChartSeries,
  KlineBar,
  KlineLine,
  KlinePanel,
  WaterfallStep,
} from '@/types/parts'

import { amountText, shortText, ticksOf, tipOf } from './format'

/** 繪圖區的 SVG 裡一段的寬 */
const SLOT = 10

/** K 線的值域上下各多留的比例 */
const KLINE_ROOM = 0.06

/** 有成交量時價格以下留給成交量的高，0 到 100 */
const VOLUME_FLOOR = 20

/** 成交量的直條和價格之間留的高，0 到 100 */
const VOLUME_GAP = 4

/** K 棒的實體的半寬與最矮 */
const BODY = { half: 3, least: 0.6 }

/** 刻度欄的標籤的高：離它不到這個高的刻度不寫，0 到 100 */
const TAG_ROOM = 10

/** 記號改到最低價下面的高：最高價在這個高以上時，0 到 100 */
const PIN_FLIP = 80

/** 同一側相鄰的記號的標籤之間至少留的空隙，像素 */
const PIN_GAP = 4

/** 小走勢的 SVG：寬、高、左右與上下的留白 */
const SPARK = { bottom: 21, height: 18, left: 3, middle: 12, width: 74 }

/** 橫軸的字的寬多留的比例，與相鄰的字之間至少留的比例 */
const LABEL_ROOM = { gap: 0.2, wide: 1.2 }

/**
 * 一個值是有限的數字，缺值與 NaN 當成零。
 * @param value 值
 * @returns 有限的數字或零
 */
function finiteOr0(value: number | null | undefined): number {
  return Number.isFinite(value) ? Number(value) : 0
}

/**
 * 一條線的點在 SVG 裡的高：0 在下、100 在上，到小數兩位。
 * @param at 0 到 100 的位置
 * @returns SVG 的 y
 */
function yOf(at: number): number {
  return +(100 - at).toFixed(2)
}

/**
 * 一段的中間在 SVG 裡的 x。
 * @param index 第幾段
 * @returns SVG 的 x
 */
function xOf(index: number): number {
  return index * SLOT + SLOT / 2
}

/**
 * K 線的副圖：上下界之間的底、上下界的線、每一條線與刻度，每一條線同一個值域。
 * @param panel 副圖
 * @returns 上下界的 SVG 的 y、每一條線的 points、刻度與上下界之間的底，沒有上下界時沒有底
 */
function panelOf(panel: KlinePanel): {
  bounds: number[]
  lines: string[][]
  marks: Array<{ at: number; value: number }>
  zone?: { bottom: number; height: number }
} {
  const series = panel.lines.map((l) => l.values.map((v) => v ?? NaN))
  const vs = series.flat().filter(Number.isFinite)
  const [plo, phi] = panel.range ?? [Math.min(...vs), Math.max(...vs)]
  const at = (v: number): number => ((v - plo) / (phi - plo || 1)) * 100
  const bounds = panel.bounds
  return {
    bounds: (bounds ?? []).map((v) => yOf(at(v))),
    lines: series.map((values) => plotPointsOf(values, at)),
    marks: (bounds ?? [plo, phi]).map((value) => ({ at: at(value), value })),
    ...(bounds && {
      zone: {
        bottom: at(Math.min(...bounds)),
        height: Math.abs(at(bounds[1]) - at(bounds[0])),
      },
    }),
  }
}

/**
 * 值域：刻度包住每一個值，要包住零時也包住零；位置是 0 到 100、往上。
 * @param values 每一個值，缺值略過
 * @param withZero 包住零
 * @returns 刻度與把值換成位置的函式，沒有值時刻度是 0 與 1
 */
export function domainOf(
  values: number[],
  withZero: boolean,
): { at: (value: number) => number; ticks: number[] } {
  const vs = values.filter(Number.isFinite)
  const all = withZero ? [...vs, 0] : vs
  const ticks = vs.length ? ticksOf(Math.min(...all), Math.max(...all)) : [0, 1]
  const a = ticks[0] ?? 0
  const b = ticks.at(-1) ?? 1
  return { at: (value) => ((value - a) / (b - a || 1)) * 100, ticks }
}

/**
 * 連續有值的幾段：缺值的地方斷開。
 * @param values 每一段的值
 * @returns 每一串連續有值的段的索引
 */
export function runsOf(values: number[]): number[][] {
  const runs: number[][] = []
  values.forEach((v, i) => {
    if (!Number.isFinite(v)) return
    const last = runs.at(-1)
    if (last && Number.isFinite(values[i - 1])) last.push(i)
    else runs.push([i])
  })
  return runs
}

/**
 * 折線的點：每一串連續有值的段一條，點在段的中間，一段的寬是 SLOT、高是一百。
 * @param values 每一段的值，缺值是 NaN
 * @param at 把值換成 0 到 100 的位置
 * @returns 每一條線的 points
 */
export function plotPointsOf(values: number[], at: (value: number) => number): string[] {
  return runsOf(values).map((run) =>
    run.map((i) => `${xOf(i)},${yOf(at(values[i] ?? 0))}`).join(' '),
  )
}

/**
 * 末端的字：照位置由下往上排，靠得太近的往上推開到最小的間隔，超出最上面時整排往下移。
 * @param marks 每一個字與它的位置
 * @param gap 最小的間隔，0 到 100
 * @returns 推開之後的每一個字，照位置由下往上
 */
export function seriesEndsOf<T extends { at: number }>(marks: T[], gap: number): T[] {
  const sorted = [...marks].sort((a, b) => a.at - b.at)
  const ats: number[] = []
  sorted.forEach((m, i) => ats.push(i ? Math.max(m.at, (ats[i - 1] ?? 0) + gap) : m.at))
  const over = Math.max(0, (ats.at(-1) ?? 0) - 100)
  return sorted.map((m, i) => ({ ...m, at: (ats[i] ?? 0) - over }))
}

/**
 * 橫軸寫哪幾個字：一段的寬放不下最寬的字再多兩成時每隔幾個寫一個，最後一個一定寫，離它太近的不寫；兩端貼齊邊緣往內挪之後，和前一個寫的字之間不到最寬的字兩成的也不寫。
 * @param width 橫軸的寬
 * @param spans 每一個字畫出來的左緣、右緣與寬
 * @returns 每一個字不寫時是 true；還沒量到寬時每一個都寫
 */
export function skipsOf(
  width: number,
  spans: Array<{ left: number; right: number; width: number }>,
): boolean[] {
  const last = spans.length - 1
  if (!width || !spans.length) return spans.map(() => false)
  const widest = Math.max(...spans.map((s) => s.width))
  const every = Math.max(1, Math.ceil((widest * LABEL_ROOM.wide) / (width / spans.length)))
  const skips = spans.map(
    (_, i) => !((i % every === 0 || i === last) && (i === last || last - i >= every)),
  )

  // 照畫出來的位置，和前一個寫的字太近的不寫；最後一個一定寫，太近時不寫它前面那一個
  const kept = spans.flatMap((_, i) => (skips[i] ? [] : [i]))
  const room = widest * LABEL_ROOM.gap
  let prev = kept[0] ?? 0
  for (const i of kept.slice(1)) {
    if ((spans[i]?.left ?? 0) >= (spans[prev]?.right ?? 0) + room) prev = i
    else if (i === last) {
      skips[prev] = true
      prev = i
    } else skips[i] = true
  }
  return skips
}

/**
 * 刻度是金額的主圖：每一個刻度一條刻度線，零的那一條標出來，刻度欄寫簡短的金額。
 * @param ticks 每一個刻度的值
 * @param at 把值換成 0 到 100 的位置
 * @param locale 語系
 * @returns 主圖的刻度線與刻度欄的字
 */
export function moneyPlotOf(
  ticks: number[],
  at: (value: number) => number,
  locale: string,
): ChartFrameProps['plots'][number] {
  return {
    grid: ticks.map((v) => ({ at: at(v), zero: v === 0 })),
    kind: 'main',
    y: ticks.map((v) => ({ at: at(v), money: true, text: shortText(v, locale) })),
  }
}

/**
 * 長條圖的每一根：每一段一組直條，以零為基線上下長；堆疊時每一段一根，正的往上疊、負的往下疊。
 * @param series 數列
 * @param count 段數
 * @param stacked 堆疊
 * @returns 刻度、位置的函式，與每一段每一根的數列、值與位置，位置都是 0 到 100
 */
export function barsOf(
  series: ChartSeries[],
  count: number,
  stacked: boolean,
): {
  at: (value: number) => number
  cols: Array<
    Array<{
      bottom: number
      height: number
      index: number
      left: number
      value: number
      width: number
    }>
  >
  ticks: number[]
} {
  const band = stacked ? 50 : 70 / series.length
  const slots = Array.from({ length: count }, (_, i) => i)
  const tops = slots.map((i) => series.reduce((a, s) => a + Math.max(0, finiteOr0(s.values[i])), 0))
  const bottoms = slots.map((i) =>
    series.reduce((a, s) => a + Math.min(0, finiteOr0(s.values[i])), 0),
  )
  const { at, ticks } = domainOf(
    stacked ? [...tops, ...bottoms] : series.flatMap((s) => s.values),
    true,
  )
  const cols = slots.map((i) => {
    let up = 0
    let down = 0
    return series.flatMap((s, index) => {
      const value = s.values[i] ?? NaN
      if (!Number.isFinite(value)) return []
      let lo = Math.min(value, 0)
      let hi = Math.max(value, 0)
      if (stacked && value >= 0) {
        lo = up
        up += value
        hi = up
      } else if (stacked) {
        hi = down
        down += value
        lo = down
      }
      const left = stacked ? 25 : 15 + index * band
      return [{ bottom: at(lo), height: at(hi) - at(lo), index, left, value, width: band }]
    })
  })
  return { at, cols, ticks }
}

/**
 * 面積圖的每一層：數列一層一層疊，正的往上、負的往下，零是基線；淨值是每一段的合計。
 * @param series 數列
 * @param count 段數
 * @param net 值域也包住淨值
 * @returns 刻度、位置的函式、每一層的淡填與上緣的 points，與每一段的合計
 */
export function areaOf(
  series: ChartSeries[],
  count: number,
  net: boolean,
): {
  at: (value: number) => number
  layers: Array<{ edge: string; fill: string }>
  sums: number[]
  ticks: number[]
} {
  const slots = Array.from({ length: count }, (_, i) => i)
  const up = slots.map(() => 0)
  const down = slots.map(() => 0)
  const bands = series.map((s) =>
    slots.map((i) => {
      const v = finiteOr0(s.values[i])
      const base = v >= 0 ? (up[i] ?? 0) : (down[i] ?? 0)
      if (v >= 0) up[i] = base + v
      else down[i] = base + v
      return [base, base + v]
    }),
  )
  const sums = slots.map((i) => series.reduce((a, s) => a + finiteOr0(s.values[i]), 0))
  const { at, ticks } = domainOf([...up, ...down, ...(net ? sums : [])], true)

  // 每一層：上緣由左到右，再沿著下緣由右到左
  const layers = bands.map((band) => {
    const top = slots.map((i) => `${xOf(i)},${yOf(at(band[i]?.[1] ?? 0))}`)
    const base = [...slots].reverse().map((i) => `${xOf(i)},${yOf(at(band[i]?.[0] ?? 0))}`)
    return { edge: top.join(' '), fill: [...top, ...base].join(' ') }
  })
  return { at, layers, sums, ticks }
}

/**
 * 瀑布圖的每一步：合計的那一步由零長到它的值，其餘的由上一步的結果接著長。
 * @param steps 每一步
 * @returns 刻度、位置的函式，與每一步的下緣、高、上緣與走到的值，位置都是 0 到 100
 */
export function waterfallOf(steps: WaterfallStep[]): {
  at: (value: number) => number
  bars: Array<{ bottom: number; height: number; reach: number; top: number }>
  ticks: number[]
} {
  let run = 0
  const spans = steps.map((s): [number, number] => {
    const from = s.total ? 0 : run
    run = s.total ? s.value : run + s.value
    return [from, run]
  })
  const { at, ticks } = domainOf(spans.flat(), true)
  const bars = spans.map(([a, b]) => {
    const lo = Math.min(a, b)
    const hi = Math.max(a, b)
    return { bottom: at(lo), height: at(hi) - at(lo), reach: b, top: at(hi) }
  })
  return { at, bars, ticks }
}

/**
 * K 線的主圖與副圖：值域是最低價到最高價、上下各多留一點，有成交量時價格在上面的八成；刻度只取值域裡面的，離現價的標籤太近的不寫。
 * @param candles 每一根
 * @param lines 線，和 K 棒同一個值域
 * @param volume 畫成交量
 * @param panel 副圖
 * @returns 主圖的刻度、每一根、每一條線、現價、記號的位置與成交量，副圖的上下界、每一條線與刻度；位置都是 0 到 100
 */
export function klineOf(
  candles: KlineBar[],
  lines: KlineLine[],
  volume: boolean,
  panel: KlinePanel | undefined,
): {
  at: (value: number) => number
  bodies: Array<{
    height: number
    high: number
    left: number
    low: number
    top: number
    up: boolean
    width: number
    x: number
  }>
  digits: number
  lines: string[][]
  panel?: {
    bounds: number[]
    lines: string[][]
    marks: Array<{ at: number; value: number }>
    zone?: { bottom: number; height: number }
  }
  price: number
  tag: number
  ticks: Array<{ at: number; shown: boolean; value: number }>
  volumes: number[]
} {
  const vals = [
    ...candles.flatMap((c) => [c.h, c.l]),
    ...lines.flatMap((l) => l.values.map((v) => v ?? NaN)),
  ].filter(Number.isFinite)
  const lo0 = Math.min(...vals)
  const hi0 = Math.max(...vals)
  const room = (hi0 - lo0) * KLINE_ROOM || 1
  const lo = lo0 - room
  const hi = hi0 + room
  const floor = volume ? VOLUME_FLOOR : 0
  const at = (v: number): number => floor + ((v - lo) / (hi - lo)) * (100 - floor)
  const values = ticksOf(lo0, hi0).filter((v) => v >= lo && v <= hi)
  const close = candles.at(-1)?.c ?? 0
  const top = Math.max(1, ...candles.map((c) => c.v ?? 0))

  // 每一根：影線由最高到最低，實體由開到收，最矮也看得見
  const bodies = candles.map((c, i) => ({
    height: Math.max(BODY.least, Math.abs(yOf(at(c.o)) - yOf(at(c.c)))),
    high: yOf(at(c.h)),
    left: xOf(i) - BODY.half,
    low: yOf(at(c.l)),
    top: Math.min(yOf(at(c.o)), yOf(at(c.c))),
    up: c.c >= c.o,
    width: BODY.half * 2,
    x: xOf(i),
  }))

  // 副圖：值域照給的，沒有時是值的最小到最大，刻度寫在上下界
  const sub = panel && panelOf(panel)
  return {
    at,
    bodies,
    digits: values.some((v) => !Number.isInteger(v)) ? 1 : 0,
    lines: lines.map((l) =>
      plotPointsOf(
        l.values.map((v) => v ?? NaN),
        at,
      ),
    ),
    ...(sub && { panel: sub }),
    price: yOf(at(close)),
    tag: at(close),
    ticks: values.map((value) => ({
      at: at(value),
      shown: Math.abs(at(value) - at(close)) >= TAG_ROOM,
      value,
    })),
    volumes: candles.map((c) => ((c.v ?? 0) / top) * (floor - VOLUME_GAP)),
  }
}

/**
 * K 線上的記號的位置：標籤在最高價的上方，最高價貼近圖的上緣時改在最低價的下方。
 * @param bar 那一根
 * @param index 第幾根
 * @param count 根數
 * @param at 把價換成 0 到 100 的位置
 * @returns 左緣、在下方時離上緣的位置，其餘是離下緣的位置；都是 0 到 100
 */
export function pinOf(
  bar: KlineBar,
  index: number,
  count: number,
  at: (value: number) => number,
): { below: boolean; left: number; place: number } {
  const below = at(bar.h) > PIN_FLIP
  return {
    below,
    left: ((index + 0.5) / count) * 100,
    place: below ? 100 - at(bar.l) : at(bar.h),
  }
}

/**
 * K 線上的記號往外推開的距離：上方的往上、下方的往下，各自照左緣一個一個放，和放好的標籤疊到時推到它的外面再多留一點；還沒量到寬時每一個都留在原處。
 * @param boxes 每一個記號的標籤在原處畫出來的上緣、下緣、左緣、右緣與在下方，像素
 * @returns 每一個記號往外推開的距離，像素
 */
export function pinLiftsOf(
  boxes: Array<{ below: boolean; bottom: number; left: number; right: number; top: number }>,
): number[] {
  const lifts = boxes.map(() => 0)
  if (boxes.some((b) => b.right <= b.left)) return lifts
  for (const below of [false, true]) {
    // 往外量的近端與遠端：下方的往下是 y 變大，上方的往上是 y 變小
    const side = boxes
      .flatMap((b, i) =>
        b.below === below
          ? [
              {
                far: below ? b.bottom : -b.top,
                i,
                left: b.left,
                near: below ? b.top : -b.bottom,
                right: b.right,
              },
            ]
          : [],
      )
      .sort((a, b) => a.left - b.left)
    const placed: typeof side = []

    // 一個一個放：疊到放好的就推到它的外面，推完再看一次，直到都不疊
    for (const box of side) {
      let lift = 0
      for (let moved = true; moved;) {
        moved = false
        for (const p of placed) {
          const apart =
            box.left >= p.right + PIN_GAP ||
            box.right + PIN_GAP <= p.left ||
            box.near + lift >= p.far + PIN_GAP ||
            box.far + lift + PIN_GAP <= p.near
          if (apart) continue
          lift = p.far + PIN_GAP - box.near
          moved = true
        }
      }
      placed.push({ ...box, far: box.far + lift, near: box.near + lift })
      lifts[box.i] = lift
    }
  }
  return lifts
}

/**
 * 小走勢：一條線與最後一點，值都一樣時畫在中間。
 * @param values 每一點的值，缺值略過
 * @returns 線的 points 與最後一點，沒有值時沒有
 */
export function sparkOf(values: number[]): { points: string; x: number; y: number } | undefined {
  const vs = values.filter(Number.isFinite)
  if (!vs.length) return undefined
  const lo = Math.min(...vs)
  const hi = Math.max(...vs)
  const px = (i: number): number =>
    +(SPARK.left + (i * SPARK.width) / Math.max(1, vs.length - 1)).toFixed(2)
  const py = (v: number): number =>
    +(hi === lo ? SPARK.middle : SPARK.bottom - ((v - lo) / (hi - lo)) * SPARK.height).toFixed(2)
  return {
    points: vs.map((v, i) => `${px(i)},${py(v)}`).join(' '),
    x: px(vs.length - 1),
    y: py(vs.at(-1) ?? 0),
  }
}

/**
 * 一段的提示：段的名稱，後面每一個有值的數列一行。
 * @param heading 段的名稱，沒有時不寫這一行
 * @param series 數列，取每一條在這一段的值
 * @param index 第幾段
 * @param locale 語系
 * @param line 把名稱與寫成金額的值寫成一行的函式
 * @param extra 接在數列後面的列，缺值與 NaN 略過
 * @returns data-tip 的值
 */
export function segmentTip(
  heading: string | undefined,
  series: Array<Pick<ChartSeries, 'name' | 'values'>>,
  index: number,
  locale: string,
  line: (name: string, value: string) => string,
  extra: Array<{ name: string; value: number }> = [],
): string {
  const rows = [
    ...series.map(({ name, values }) => ({ name, value: values[index] ?? NaN })),
    ...extra,
  ]
  return tipOf([
    heading,
    ...rows.flatMap(({ name, value }) =>
      Number.isFinite(value) ? [line(name, amountText(value, locale))] : [],
    ),
  ])
}
