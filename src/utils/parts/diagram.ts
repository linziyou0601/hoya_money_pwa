/** 沒有橫軸的圖的比例與位置：比最大的那一項、環的每一片與併成一片、分段、偏離尺、熱度月曆、時間軸、錢的流向兩邊的每一項與版面、推導圖的連線 */

import type {
  FlowLink,
  FlowNode,
  PieSlice,
  RulerItem,
  SankeyItem,
  SegmentPart,
  TimelineEvent,
} from '@/types/parts'

/** 環的半徑與周長，viewBox 是 0 0 100 100 */
const RING = { length: 2 * Math.PI * 40, radius: 40 }

/** 圓餅的片和片之間的縫，周長的單位 */
const PIE_GAP = 1.2

/** 偏離尺的半寬多留的比例 */
const RULER_ROOM = 1.06

/** 一天的毫秒數 */
const DAY_MS = 864e5

/** 時間軸：一天在估寬時的寬、一側最多幾列、名稱太靠右緣時寫在左邊的位置、船身的半寬、船和名稱之間、同一列兩艘之間 */
const TIMELINE = { flip: 85, gap: 6, hull: 7, lanes: 3, room: 4, slot: 12 }

/** 估名稱的寬：中文一個字與其餘的字 */
const WIDTHS = { other: 7, wide: 12 }

/** 中文的字與全形的標點 */
const WIDE = /[　-鿿]/

/** 熱度月曆的四分位 */
const QUARTERS = [0.25, 0.5, 0.75]

/** 推導圖的連線：離開上游水平走一欄的幾成、斜著走幾成、主幹在上游右邊幾成、進出主幹斜幾成 */
const WIRE = { lead: 0.2, slant: 0.6, trunk: 0.35, turn: 0.15 }

/**
 * 一串值的合計：負值當成零。
 * @param values 值
 * @returns 合計
 */
function positiveSum(values: number[]): number {
  return values.reduce((a, x) => a + Math.max(0, x), 0)
}

/**
 * 到小數兩位。
 * @param value 數
 * @returns 四捨五入的數
 */
function round2(value: number): number {
  return +value.toFixed(2)
}

/**
 * 估一個名稱的寬：時間軸在畫之前就要排列，照字數估。
 * @param text 名稱
 * @returns 估的寬，像素
 */
function estimateOf(text: string): number {
  return [...text].reduce((w, ch) => w + (WIDE.test(ch) ? WIDTHS.wide : WIDTHS.other), 0)
}

/**
 * 一件事在哪一側：有種類時照種類，否則照值的正負。
 * @param event 一件事
 * @returns 流出在上方，其餘在下方
 */
function sideOf(event: TimelineEvent): 'above' | 'below' {
  const kind = event.kind ?? ((event.value ?? 0) < 0 ? 'outflow' : 'inflow')
  return kind === 'outflow' ? 'above' : 'below'
}

/**
 * 一個日子由 1970 年起的第幾天。
 * @param day 年-月-日
 * @returns 第幾天
 */
function dayNumber(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) / DAY_MS
}

/**
 * 一條折線修圓轉角：每一個轉角往前後各退圓角的長度，最多退到那一段的一半，中間以轉角為控制點彎過去。
 * @param points 每一個點
 * @param corner 圓角的半徑
 * @returns SVG 的路徑
 */
function routed(points: Array<[number, number]>, corner: number): string {
  return points
    .map(([x, y], i) => {
      if (!i || i === points.length - 1) return `${i ? 'L' : 'M'}${round2(x)} ${round2(y)}`
      const back = ([px, py]: [number, number]): number[] => {
        const far = Math.hypot(px - x, py - y)
        const t = far ? Math.min(corner, far / 2) / far : 0
        return [x + (px - x) * t, y + (py - y) * t].map(round2)
      }
      const b = back(points[i - 1] ?? [x, y])
      const a = back(points[i + 1] ?? [x, y])
      return `L${b[0]} ${b[1]} Q${round2(x)} ${round2(y)} ${a[0]} ${a[1]}`
    })
    .join(' ')
}

/**
 * 每一項比最大的那一項：值的絕對值除以最大的絕對值。
 * @param values 每一項的值
 * @returns 每一項 0 到 1，全部是零時是零
 */
export function ratiosOf(values: number[]): number[] {
  const top = Math.max(1e-9, ...values.map((v) => Math.abs(v)))
  return values.map((v) => Math.abs(v) / top)
}

/**
 * 環走了多少：超過 1 的畫滿、小於 0 的是空的。
 * @param value 量，0 到 1
 * @returns 環的 stroke-dasharray
 */
export function ringOf(value: number): string {
  const f = Math.min(1, Math.max(0, value))
  return `${+(f * RING.length).toFixed(3)} ${+RING.length.toFixed(3)}`
}

/**
 * 圓餅的每一片：照大小由大到小，超過最多的片數時前幾片照畫、其餘併成一片；每一片由上一片的尾端接著畫，片和片之間一條縫。負的值當成零。
 * @param slices 每一片
 * @param most 最多幾片
 * @returns 合計與每一片：名稱、色系、值、佔幾成、環的 dasharray 與 dashoffset；併成的那一片沒有名稱、色系是 ink，帶著併進去的每一片
 */
export function pieOf(
  slices: PieSlice[],
  most: number,
): {
  slices: Array<PieSlice & { dash: string; offset: number; rest?: PieSlice[]; share: number }>
  total: number
} {
  const sorted = [...slices].sort((a, b) => Math.max(0, b.value) - Math.max(0, a.value))
  const rest = sorted.slice(most - 1)
  const shown: Array<PieSlice & { rest?: PieSlice[] }> =
    sorted.length > most
      ? [
          ...sorted.slice(0, most - 1),
          { hue: 'ink', name: '', rest, value: rest.reduce((s, x) => s + Math.max(0, x.value), 0) },
        ]
      : sorted
  const total = shown.reduce((s, x) => s + Math.max(0, x.value), 0)
  const gap = shown.length > 1 ? PIE_GAP : 0
  let start = 0
  return {
    slices: shown.map((s) => {
      const f = total ? Math.max(0, s.value) / total : 0
      const length = Math.max(0, f * RING.length - gap)
      const offset = +(-start * RING.length).toFixed(3)
      start += f
      return {
        ...s,
        dash: `${+length.toFixed(3)} ${+RING.length.toFixed(3)}`,
        offset,
        share: f,
      }
    }),
    total,
  }
}

/**
 * 分段條的每一段：只畫大於零的，照比例佔寬。
 * @param parts 每一段
 * @returns 畫的每一段與它佔的比例
 */
export function segmentsOf(parts: SegmentPart[]): Array<SegmentPart & { share: number }> {
  const shown = parts.filter((p) => p.value > 0)
  const total = shown.reduce((s, p) => s + p.value, 0) || 1
  return shown.map((p) => ({ ...p, share: p.value / total }))
}

/**
 * 偏離尺的每一列：每一列以自己的目標為零，所有列共用一把尺，半寬是區間兩端與現在離目標最遠的那一個再多留一點。
 * @param items 每一項
 * @returns 每一列的區間的左緣與右緣、現在的位置，0 到 100，與現在在不在區間外
 */
export function rulerOf(
  items: RulerItem[],
): Array<{ high: number; low: number; now: number; outside: boolean }> {
  const reach =
    Math.max(
      ...items.flatMap((it) => [it.low, it.high, it.now].map((v) => Math.abs(v - it.target))),
    ) * RULER_ROOM || 1
  const pos = (v: number): number => +(50 + (v / reach) * 50).toFixed(2)
  return items.map((it) => ({
    high: pos(it.high - it.target),
    low: pos(it.low - it.target),
    now: pos(it.now - it.target),
    outside: it.now < it.low || it.now > it.high,
  }))
}

/**
 * 熱度月曆：一週一欄、一天一格，第一週前面空出不在範圍裡的日子；有值的照大於零的值的四分位分四級，零與缺值是零級。
 * @param from 第一天，年-月-日
 * @param values 每一天的值
 * @param weekStart 一週由星期幾開始，0 是星期日
 * @returns 週數、每一週寫月份的那一天與每一格：日子、值與等級；不寫月份的週與不在範圍裡的格子沒有
 */
export function heatmapOf(
  from: string,
  values: number[],
  weekStart: number,
): {
  cells: Array<{ day: string; level: number; value: number } | undefined>
  months: Array<string | undefined>
  weeks: number
} {
  const t0 = Date.parse(`${from}T00:00:00Z`)
  const lead = (new Date(t0).getUTCDay() - weekStart + 7) % 7
  const length = lead + values.length
  const weeks = Math.ceil(length / 7)
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b)
  const edges = QUARTERS.map((q) => sorted[Math.floor(q * (sorted.length - 1))] ?? 0)
  const dayOf = (k: number): string => new Date(t0 + (k - lead) * DAY_MS).toISOString().slice(0, 10)

  // 每一週寫月份的那一天：第一週的第一天與某個月的 1 號
  const months = Array.from({ length: weeks }, (_, w) => {
    const days = Array.from({ length: 7 }, (_, d) => w * 7 + d)
      .filter((k) => k >= lead && k < length)
      .map(dayOf)
    return w ? days.find((s) => s.endsWith('-01')) : days[0]
  })
  const cells = Array.from({ length: weeks * 7 }, (_, k) => {
    if (k < lead || k >= length) return undefined
    const value = values[k - lead] ?? 0
    const level = value ? 1 + edges.filter((e) => value > e).length : 0
    return { day: dayOf(k), level, value }
  })
  return { cells, months, weeks }
}

/**
 * 時間軸：每一天的位置、寫日子的那幾天，與每一件事排在哪一側、哪一列。每一側照日子排，每一件放進最靠近刻度線、和同一列前一件不疊的那一列，最多三列，排不下的列是 -1；名稱的寬照字數估，太靠右緣的名稱寫在左邊。
 * @param from 第一天，年-月-日
 * @param to 最後一天，年-月-日
 * @param events 每一件事
 * @returns 天數、上下兩側用到的列數、寫日子的每一天，與每一件事的位置、側、列與寫在左邊；位置是 0 到 100
 */
export function timelineOf(
  from: string,
  to: string,
  events: TimelineEvent[],
): {
  above: number
  below: number
  dates: Array<{ at: number; day: number; month: number }>
  days: number
  ships: Array<TimelineEvent & { at: number; flip: boolean; lane: number; side: 'above' | 'below' }>
} {
  const d0 = dayNumber(from)
  const days = dayNumber(to) - d0 + 1
  const atOf = (day: string): number => ((dayNumber(day) - d0 + 0.5) / days) * 100
  const ends: Record<'above' | 'below', number[]> = { above: [], below: [] }
  const sides: Record<'above' | 'below', ReturnType<typeof timelineOf>['ships']> = {
    above: [],
    below: [],
  }

  // 每一件照日子排進一列
  for (const e of [...events].sort((a, b) => dayNumber(a.day) - dayNumber(b.day))) {
    const side = sideOf(e)
    const x = (dayNumber(e.day) - d0 + 0.5) * TIMELINE.slot
    const flip = atOf(e.day) > TIMELINE.flip
    const w = TIMELINE.hull + TIMELINE.room + estimateOf(e.name)
    const start = flip ? x - w : x - TIMELINE.hull
    const end = flip ? x + TIMELINE.hull : x + w
    const lanes = ends[side]
    let lane = lanes.findIndex((at) => at + TIMELINE.gap <= start)
    if (lane < 0 && lanes.length < TIMELINE.lanes) lane = lanes.push(-Infinity) - 1
    if (lane >= 0) lanes[lane] = end
    sides[side].push({ ...e, at: atOf(e.day), flip, lane, side })
  }

  // 每個月的 1 號與 5 的倍數寫日子
  const dates = Array.from({ length: days }, (_, i) => {
    const d = new Date((d0 + i) * DAY_MS)
    return { at: ((i + 0.5) / days) * 100, day: d.getUTCDate(), month: d.getUTCMonth() + 1 }
  }).filter(({ day }) => day === 1 || day % 5 === 0)
  return {
    above: Math.max(1, ends.above.length),
    below: Math.max(1, ends.below.length),
    dates,
    days,
    ships: [...sides.above, ...sides.below],
  }
}

/**
 * 一天在時間軸上的位置。
 * @param from 第一天，年-月-日
 * @param to 最後一天，年-月-日
 * @param day 那一天，年-月-日
 * @returns 那一天的中間，0 到 100
 */
export function dayAt(from: string, to: string, day: string): number {
  const d0 = dayNumber(from)
  return ((dayNumber(day) - d0 + 0.5) / (dayNumber(to) - d0 + 1)) * 100
}

/**
 * 量過的名稱放進一個寬：比最寬寬時由後面一個字一個字少，後面接省略號。
 * @param text 名稱
 * @param most 最寬
 * @param widthOf 量一段字的寬
 * @returns 放得下的名稱，最少留一個字
 */
export function fitOf(text: string, most: number, widthOf: (text: string) => number): string {
  let shown = text
  for (let n = text.length; widthOf(shown) > most && n > 1;) shown = `${text.slice(0, --n)}…`
  return shown
}

/**
 * 錢的流向兩邊的每一項：流入在左邊、流出在右邊，流出比流入多時左邊多一項超支，流入比流出多時右邊多一項結餘。
 * @param ins 流入的每一項
 * @param outs 流出的每一項
 * @param names 超支與結餘的名稱
 * @param names.over 超支的名稱
 * @param names.rest 結餘的名稱
 * @param textOf 把沒有寫成字的值寫成字
 * @returns 左右兩邊的每一項：種類、名稱、寫成字的值與值
 */
export function sankeySides(
  ins: SankeyItem[],
  outs: SankeyItem[],
  names: { over: string; rest: string },
  textOf: (value: number) => string,
): {
  left: Array<{ kind: 'in' | 'out' | 'rest'; name: string; text: string; value: number }>
  right: Array<{ kind: 'in' | 'out' | 'rest'; name: string; text: string; value: number }>
} {
  const gap = positiveSum(ins.map((x) => x.value)) - positiveSum(outs.map((x) => x.value))
  const item = (name: string, value: number, kind: 'in' | 'out' | 'rest', text?: string) => ({
    kind,
    name,
    text: text ?? textOf(value),
    value,
  })
  return {
    left: [
      ...ins.map((x) => item(x.name, x.value, 'in', x.text)),
      ...(gap < 0 ? [item(names.over, -gap, 'rest')] : []),
    ],
    right: [
      ...outs.map((x) => item(x.name, x.value, 'out', x.text)),
      ...(gap > 0 ? [item(names.rest, gap, 'rest')] : []),
    ],
  }
}

/**
 * 錢的流向的版面：一格的高與間距取一行字的高，一項至少兩行字高；兩邊的柱在字的內側，中間的柱在兩邊之間置中，帶子兩頭水平、中間彎過去。
 * @param box 放它的寬、一行字的高、柱的寬與左右兩邊的字佔的寬
 * @param box.width 放它的寬
 * @param box.line 一行字的高
 * @param box.thick 柱的寬
 * @param box.left 左邊的字佔的寬
 * @param box.right 右邊的字佔的寬
 * @param ins 左邊每一項的值
 * @param outs 右邊每一項的值
 * @returns 高、中間的柱、兩邊每一項的柱與帶子、每一項的字的中線與中間的名稱的位置
 */
export function sankeyOf(
  box: { left: number; line: number; right: number; thick: number; width: number },
  ins: number[],
  outs: number[],
): {
  height: number
  head: { x: number; y: number }
  ins: Array<{ path: string; t: number; text: { x: number; y: number }; x: number; y: number }>
  mid: { height: number; x: number; y: number }
  outs: Array<{ path: string; t: number; text: { x: number; y: number }; x: number; y: number }>
} {
  const { line, thick, width } = box
  const total = Math.max(positiveSum(ins), 1)
  const space = line / 2
  const flowH = Math.max(ins.length, outs.length) * line * 2
  const k = flowH / total
  const wide = (v: number): number => Math.max(1, v * k)
  const slot = (v: number): number => Math.max(2 * line, wide(v))
  const colH = (xs: number[]): number =>
    xs.reduce((a, x) => a + slot(x), 0) + space * (xs.length - 1)
  const padL = box.left + space
  const padR = box.right + space
  const top = line + space
  const height = top + Math.max(colH(ins), colH(outs), flowH)
  const mid = {
    height: flowH,
    x: padL + (width - padL - padR - thick) / 2,
    y: top + (height - top - flowH) / 2,
  }

  // 一欄由上往下排：整欄在中間的高置中，柱在自己的格子的正中間
  const stack = (xs: number[], x: number): Array<{ t: number; x: number; y: number }> => {
    let y = top + (height - top - colH(xs)) / 2
    return xs.map((v) => {
      const at = { t: wide(v), x, y: y + (slot(v) - wide(v)) / 2 }
      y += slot(v) + space
      return at
    })
  }

  // 一條帶子：兩頭水平，中間用曲線彎過去
  const ribbon = (
    x1: number,
    y1: number,
    t1: number,
    x2: number,
    y2: number,
    t2: number,
  ): string => {
    const m = (x1 + x2) / 2
    return `M${x1} ${y1} C${m} ${y1} ${m} ${y2} ${x2} ${y2} L${x2} ${y2 + t2} C${m} ${y2 + t2} ${m} ${y1 + t1} ${x1} ${y1 + t1} Z`
  }
  let inY = mid.y
  let outY = mid.y
  return {
    head: { x: mid.x + thick / 2, y: line },
    height,
    ins: stack(ins, padL).map((a) => {
      const path = ribbon(a.x + thick, a.y, a.t, mid.x, inY, a.t)
      inY += a.t
      return { ...a, path, text: { x: a.x - space, y: a.y + a.t / 2 } }
    }),
    mid,
    outs: stack(outs, width - padR - thick).map((b) => {
      const path = ribbon(mid.x + thick, outY, b.t, b.x, b.y, b.t)
      outY += b.t
      return { ...b, path, text: { x: b.x + thick + space, y: b.y + b.t / 2 } }
    }),
  }
}

/**
 * 推導圖的節點與連線：欄數、列數、圓點下面有幾行字、選取的那一條路，與每一條連線亮不亮。
 * @param nodes 節點
 * @param links 連線
 * @param selected 選取的節點的鍵
 * @returns 欄數、列數、下面的行數、那一條路上的每一個鍵，與兩端都在的每一條連線，亮的排在後面
 */
export function flowOf(
  nodes: FlowNode[],
  links: FlowLink[],
  selected: string | undefined,
): {
  below: number
  columns: number
  path: string[]
  rows: number
  wires: Array<FlowLink & { lit: boolean }>
} {
  const at = new Map(nodes.map((n) => [n.key, n]))

  // 選取的那一條路：選取的節點與一路往上游走到的每一個
  const path = new Set<string>()
  const stack = selected !== undefined && at.has(selected) ? [selected] : []
  for (let k = stack.pop(); k !== undefined; k = stack.pop()) {
    if (path.has(k)) continue
    path.add(k)
    stack.push(...links.filter((l) => l.to === k).map((l) => l.from))
  }
  const lit = (l: FlowLink): boolean =>
    Boolean((at.get(l.from)?.lit && at.get(l.to)?.lit) || (path.has(l.from) && path.has(l.to)))
  return {
    below: (nodes.some((n) => n.value !== undefined) ? 1 : 0) + (nodes.some((n) => n.note) ? 1 : 0),
    columns: Math.max(...nodes.map((n) => n.column)) + 1,
    path: [...path],
    rows: Math.max(...nodes.map((n) => n.row)) + 1,
    wires: links
      .filter((l) => at.has(l.from) && at.has(l.to))
      .map((l) => ({ ...l, lit: lit(l) }))
      .sort((p, q) => Number(p.lit) - Number(q.lit)),
  }
}

/**
 * 推導圖的每一條連線的路徑：離開上游先水平走一小段，再斜著走到下游的那一列，水平接進下游；一個上游只要有一條上下差得比一欄寬還遠，它往上下走的每一條都由同一條主幹分出去。
 * @param wires 每一條連線
 * @param centers 每一個節點的圓點的中心
 * @param column 一欄的寬
 * @param corner 轉角的圓角的半徑
 * @returns 每一條連線的路徑，兩端少一個時是空字串
 */
export function wiresOf(
  wires: FlowLink[],
  centers: Record<string, [number, number]>,
  column: number,
  corner: number,
): string[] {
  const ends = (w: FlowLink): [[number, number], [number, number]] | undefined => {
    const a = centers[w.from]
    const b = centers[w.to]
    return a && b ? [a, b] : undefined
  }
  const far = new Set(
    wires
      .filter((w) => {
        const e = ends(w)
        return e !== undefined && Math.abs(e[1][1] - e[0][1]) > column
      })
      .map((w) => w.from),
  )
  return wires.map((w) => {
    const e = ends(w)
    if (!e) return ''
    const [[ax, ay], [bx, by]] = e
    const dy = by - ay
    const sign = Math.sign(dy)
    const trunk = ax + WIRE.trunk * column
    const d = Math.min(WIRE.turn * column, Math.abs(dy) / 2)
    const lead = WIRE.lead * column
    const points: Array<[number, number]> =
      Math.abs(dy) < 0.5
        ? [
            [ax, ay],
            [bx, by],
          ]
        : far.has(w.from)
          ? [
              [ax, ay],
              [trunk - d, ay],
              [trunk, ay + sign * d],
              [trunk, by - sign * d],
              [trunk + d, by],
              [bx, by],
            ]
          : [
              [ax, ay],
              [ax + lead, ay],
              [ax + lead + WIRE.slant * column, by],
              [bx, by],
            ]
    return routed(points, corner)
  })
}
