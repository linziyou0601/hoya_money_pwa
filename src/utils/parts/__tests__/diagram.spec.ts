/** diagram.ts 的測試：比最大的那一項、環、圓餅併成「其他」、分段、偏離尺、熱度月曆、時間軸、字放進一個寬、錢的流向兩邊的每一項與版面、推導圖的連線照例子 */

import { describe, expect, it } from 'vitest'

import type { FlowLink, PieSlice, TimelineEvent } from '@/types/parts'

import {
  dayAt,
  fitOf,
  flowOf,
  heatmapOf,
  pieOf,
  ratiosOf,
  ringOf,
  rulerOf,
  sankeyOf,
  sankeySides,
  segmentsOf,
  timelineOf,
  wiresOf,
} from '../diagram'

/** 這個月每一個分類的支出 */
const SPENT: PieSlice[] = [
  { hue: 'yellow', name: '居家', value: 18000 },
  { hue: 'orange', name: '餐飲', value: 7015 },
  { hue: 'blue', name: '交通', value: 2380 },
  { hue: 'violet', name: '娛樂', value: 1500 },
  { hue: 'red', name: '醫療', value: 900 },
  { hue: 'ink', name: '其他', value: 640 },
]

/** 這個月要入帳的每一期 */
const BOOK: TimelineEvent[] = [
  { day: '2026-12-05', name: '薪水', value: 52000 },
  { day: '2026-12-10', name: '房租', value: -18000 },
  { day: '2026-12-12', name: '電費', value: -1200 },
  { day: '2026-12-15', name: '定期定額', value: -10000 },
  { day: '2026-12-15', name: '信用卡', value: -12340 },
  { day: '2026-12-16', name: '家具分期', value: -4000 },
  { day: '2026-12-25', name: '保險', value: -3600 },
  { day: '2026-12-28', name: '接案收入', value: 18000 },
  { day: '2026-12-31', name: '利息', value: 320 },
]

/** 推導圖的連線：每一個來源算出中間的數，再算出一個結果 */
const LINKS: FlowLink[] = [
  ['in', 'save'],
  ['out', 'save'],
  ['asset', 'worth'],
  ['debt', 'worth'],
  ['save', 'free'],
  ['worth', 'free'],
].map(([from = '', to = '']) => ({ from, to }))

describe('diagram.ts', () => {
  describe('ratiosOf', () => {
    it('每一項 → 絕對值比最大的絕對值；全部是零 → 零', () => {
      expect(ratiosOf([5, -10, 2.5])).toEqual([0.5, 1, 0.25])
      expect(ratiosOf([0, 0])).toEqual([0, 0])
    })
  })

  describe('ringOf', () => {
    it('走了多少 → dasharray；超過 1 → 畫滿', () => {
      expect([ringOf(0.42), ringOf(1.12)]).toEqual(['105.558 251.327', '251.327 251.327'])
    })
  })

  describe('pieOf', () => {
    it('照大小排、片和片之間一條縫 → 每一片由上一片的尾端接著畫', () => {
      const pie = pieOf(SPENT, 6)
      expect(pie.total).toBe(30435)
      expect(pie.slices.slice(0, 3).map((s) => [s.dash, s.offset])).toEqual([
        ['147.441 251.327', 0],
        ['56.729 251.327', -148.641],
        ['18.454 251.327', -206.57],
      ])
    })

    it('超過最多的片數 → 前幾片照畫，其餘併成一片，帶著併進去的每一片', () => {
      const pie = pieOf([...SPENT, { name: '學習', value: 100 }], 6)
      const rest = pie.slices.at(-1)
      expect(pie.slices).toHaveLength(6)
      expect([rest?.hue, rest?.value, rest?.rest?.map((x) => x.name)]).toEqual([
        'ink',
        740,
        ['其他', '學習'],
      ])
    })
  })

  describe('segmentsOf', () => {
    it('零與負的值 → 不畫；其餘照比例', () => {
      expect(
        segmentsOf([
          { name: '股票', value: 3 },
          { name: '現金', value: 0 },
          { name: '債券', value: 1 },
        ]).map((p) => [p.name, p.share]),
      ).toEqual([
        ['股票', 0.75],
        ['債券', 0.25],
      ])
    })
  })

  describe('rulerOf', () => {
    it('每一列以自己的目標為零、共用一把尺 → 區間、現在的位置與在不在區間外', () => {
      expect(
        rulerOf([
          { high: 0.12, low: 0.08, name: '現金', now: 0.106, target: 0.1 },
          { high: 0.65, low: 0.55, name: '股票', now: 0.62, target: 0.6 },
          { high: 0.35, low: 0.25, name: '債券', now: 0.22, target: 0.3 },
        ]),
      ).toEqual([
        { high: 61.79, low: 38.21, now: 53.54, outside: false },
        { high: 79.48, low: 20.52, now: 61.79, outside: false },
        { high: 79.48, low: 20.52, now: 2.83, outside: true },
      ])
    })
  })

  describe('heatmapOf', () => {
    it('由星期三開始的半年、一週由星期一開始 → 前面空兩格，第一週的第一天與每個月的 1 號寫月份', () => {
      const heat = heatmapOf(
        '2026-07-01',
        Array.from({ length: 184 }, () => 1),
        1,
      )
      expect(heat.weeks).toBe(27)
      expect(heat.cells.slice(0, 3).map((c) => c?.day)).toEqual([
        undefined,
        undefined,
        '2026-07-01',
      ])
      expect(heat.months.flatMap((m, w) => (m ? [[w, m]] : []))).toEqual([
        [0, '2026-07-01'],
        [4, '2026-08-01'],
        [9, '2026-09-01'],
        [13, '2026-10-01'],
        [17, '2026-11-01'],
        [22, '2026-12-01'],
      ])
    })

    it('大於零的值 → 照四分位分四級；零 → 零級', () => {
      const heat = heatmapOf('2026-07-06', [0, 1, 2, 3, 4, 5, 6, 7, 8], 1)
      expect(heat.cells.slice(0, 9).map((c) => c?.level)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4])
    })
  })

  describe('timelineOf', () => {
    it('流出在上方、流入在下方 → 靠太近的往外排一列，太靠右緣的名稱寫在左邊', () => {
      const line = timelineOf('2026-12-01', '2026-12-31', BOOK)
      expect([line.days, line.above, line.below]).toEqual([31, 3, 2])
      expect(line.ships.map((s) => [s.name, s.side, s.lane, s.flip])).toEqual([
        ['房租', 'above', 0, false],
        ['電費', 'above', 1, false],
        ['定期定額', 'above', 0, false],
        ['信用卡', 'above', 2, false],
        ['家具分期', 'above', 1, false],
        ['保險', 'above', 0, false],
        ['薪水', 'below', 0, false],
        ['接案收入', 'below', 0, true],
        ['利息', 'below', 1, true],
      ])
      expect(line.dates.map((d) => [d.month, d.day])).toEqual([
        [12, 1],
        [12, 5],
        [12, 10],
        [12, 15],
        [12, 20],
        [12, 25],
        [12, 30],
      ])
    })

    it('一側排滿三列 → 排不下的列是 -1', () => {
      const crowd = ['甲', '乙', '丙', '丁'].map((name) => ({ day: '2026-12-02', name, value: -1 }))
      expect(timelineOf('2026-12-01', '2026-12-31', crowd).ships.map((s) => s.lane)).toEqual([
        0, 1, 2, -1,
      ])
    })
  })

  describe('dayAt', () => {
    it('一天 → 那一天的中間', () => {
      expect(dayAt('2026-12-01', '2026-12-31', '2026-12-10')).toBeCloseTo(30.6452, 4)
    })
  })

  describe('fitOf', () => {
    it('比最寬寬 → 由後面一個字一個字少，接省略號；放得下 → 照原樣', () => {
      const widthOf = (s: string): number => [...s].length * 14
      expect(fitOf('一個名稱很長的收入', 86.4, widthOf)).toBe('一個名稱很…')
      expect(fitOf('薪資', 86.4, widthOf)).toBe('薪資')
    })
  })

  describe('sankeySides', () => {
    const text = (value: number): string => `$${value}`

    it('流入比流出多 → 右邊多一項結餘，沒有寫成字的值照 textOf 寫', () => {
      const { left, right } = sankeySides(
        [{ name: '薪資', value: 60000, text: '6 萬' }],
        [{ name: '居家', value: 18000 }],
        { over: '超支', rest: '結餘' },
        text,
      )
      expect(left).toEqual([{ kind: 'in', name: '薪資', text: '6 萬', value: 60000 }])
      expect(right).toEqual([
        { kind: 'out', name: '居家', text: '$18000', value: 18000 },
        { kind: 'rest', name: '結餘', text: '$42000', value: 42000 },
      ])
    })

    it('流出比流入多 → 左邊多一項超支；負值不計入合計', () => {
      const { left, right } = sankeySides(
        [
          { name: '薪資', value: 1000 },
          { name: '退款', value: -500 },
        ],
        [{ name: '居家', value: 1800 }],
        { over: '超支', rest: '結餘' },
        text,
      )
      expect(left.map((x) => [x.kind, x.name, x.value])).toEqual([
        ['in', '薪資', 1000],
        ['in', '退款', -500],
        ['rest', '超支', 800],
      ])
      expect(right).toHaveLength(1)
    })

    it('流入與流出相等 → 兩邊都沒有多的一項', () => {
      const { left, right } = sankeySides(
        [{ name: '薪資', value: 100 }],
        [{ name: '居家', value: 100 }],
        { over: '超支', rest: '結餘' },
        text,
      )
      expect([left.length, right.length]).toEqual([1, 1])
    })
  })

  describe('sankeyOf', () => {
    it('最窄的寬與很長的名稱 → 柱、帶子與字的位置', () => {
      const flows = sankeyOf(
        { left: 84, line: 20, right: 84, thick: 4, width: 288 },
        [60000],
        [30000, 18000, 7015, 4985],
      )
      expect(flows.height).toBe(268)
      expect(flows.mid).toEqual({ height: 160, x: 142, y: 69 })
      expect(flows.ins[0]?.path).toBe(
        'M98 69 C120 69 120 69 142 69 L142 229 C120 229 120 229 98 229 Z',
      )
      expect(flows.outs.map((b) => [b.x, b.y, b.t])).toEqual([
        [190, 30, 80],
        [190, 120, 48],
        [190, 188.64666666666668, 18.706666666666667],
        [190, 241.35333333333332, 13.293333333333333],
      ])
      expect([flows.ins[0]?.text, flows.head]).toEqual([
        { x: 84, y: 149 },
        { x: 144, y: 20 },
      ])
    })
  })

  describe('flowOf', () => {
    it('選取一個節點 → 它與它一路的上游在那一條路上，兩端都在路上的連線亮起來', () => {
      const nodes = ['in', 'out', 'asset', 'debt', 'save', 'worth', 'free'].map((key, i) => ({
        column: i < 4 ? 0 : i < 6 ? 1 : 2,
        key,
        name: key,
        row: i,
      }))
      const flow = flowOf(nodes, LINKS, 'save')
      expect([flow.columns, flow.rows, flow.below]).toEqual([3, 7, 0])
      expect([...flow.path].sort()).toEqual(['in', 'out', 'save'])
      expect(flow.wires.map((w) => `${w.from}${w.lit ? '*' : ''}`)).toEqual([
        'asset',
        'debt',
        'save',
        'worth',
        'in*',
        'out*',
      ])
    })
  })

  describe('wiresOf', () => {
    it('上下差一列 → 水平走一小段、斜著走、再水平接進下游，轉角修圓；同一列 → 一條直線', () => {
      const centers: Record<string, [number, number]> = {
        debt: [59.65625, 261],
        worth: [179, 191],
        asset: [59.65625, 191],
      }
      expect(
        wiresOf(
          [
            { from: 'asset', to: 'worth' },
            { from: 'debt', to: 'worth' },
          ],
          centers,
          358 / 3,
          8,
        ),
      ).toEqual([
        'M59.66 191 L179 191',
        'M59.66 261 L75.52 261 Q83.52 261 89.24 255.41 L149.4 196.59 Q155.12 191 163.12 191 L179 191',
      ])
    })

    it('上下差得比一欄寬還遠、沒有圓角 → 由主幹分出去，轉角不修圓；兩端少一個 → 空字串', () => {
      const centers: Record<string, [number, number]> = { a: [0, 0], b: [100, 300] }
      const [far, none] = wiresOf(
        [
          { from: 'a', to: 'b' },
          { from: 'a', to: 'z' },
        ],
        centers,
        100,
        0,
      )
      expect(far).toBe(
        'M0 0 L20 0 Q20 0 20 0 L35 15 Q35 15 35 15 L35 285 Q35 285 35 285 L50 300 Q50 300 50 300 L100 300',
      )
      expect(none).toBe('')
    })
  })
})
