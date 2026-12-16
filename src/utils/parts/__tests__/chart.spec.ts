/** chart.ts 的測試：值域、連續有值的段、折線的點、末端的字、橫軸寫哪幾個字、刻度是金額的主圖，與長條、面積、瀑布、K 線、記號與小走勢的位置照例子 */

import { describe, expect, it } from 'vitest'

import type { KlineBar } from '@/types/parts'

import {
  areaOf,
  barsOf,
  domainOf,
  klineOf,
  moneyPlotOf,
  pinLiftsOf,
  pinOf,
  plotPointsOf,
  runsOf,
  segmentTip,
  seriesEndsOf,
  skipsOf,
  sparkOf,
  waterfallOf,
} from '../chart'

/** 每個月的支出 */
const SPEND = [5200, 4800, 6100, 5300, 7200, 4900, 5600, 6800, 5100, 6200, 5480, 7015]

/** 幾根 K 棒：開、高、低、收與成交量 */
const BARS: KlineBar[] = [
  { c: 105, h: 108, l: 99, label: '01', o: 100, v: 2000 },
  { c: 102, h: 106, l: 101, label: '02', o: 105, v: 1000 },
  { c: 110, h: 112, l: 101, label: '03', o: 102, v: 4000 },
]

/** 把名稱與值寫成一行 */
const line = (name: string, value: string): string => `${name}：${value}`

describe('chart.ts', () => {
  describe('domainOf', () => {
    it('包住零 → 刻度由零起，位置照最後一個刻度算', () => {
      const { at, ticks } = domainOf(SPEND, true)
      expect(ticks).toEqual([0, 2000, 4000, 6000, 8000])
      expect(at(7015)).toBe(87.6875)
    })

    it('沒有值 → 刻度是 0 與 1；缺值 → 略過', () => {
      expect(domainOf([], false).ticks).toEqual([0, 1])
      expect(domainOf([NaN, 3, 7], false).ticks).toEqual([3, 4, 5, 6, 7])
    })
  })

  describe('runsOf', () => {
    it('缺值的地方 → 斷開', () => {
      expect(runsOf([1, 2, NaN, NaN, 5, 6, 7, NaN, 9])).toEqual([[0, 1], [4, 5, 6], [8]])
    })
  })

  describe('plotPointsOf', () => {
    it('每一段的值 → 點在段的中間，高照位置倒過來，到小數兩位', () => {
      expect(plotPointsOf([0, 50, NaN, 100], (v) => v / 3)).toEqual(['5,100 15,83.33', '35,66.67'])
    })
  })

  describe('seriesEndsOf', () => {
    it('靠得太近 → 往上推開到最小的間隔，照位置由下往上', () => {
      expect(seriesEndsOf([{ at: 50 }, { at: 45 }, { at: 48 }], 10).map((m) => m.at)).toEqual([
        45, 55, 65,
      ])
    })

    it('推過最上面 → 整排往下移', () => {
      expect(seriesEndsOf([{ at: 95 }, { at: 98 }], 10).map((m) => m.at)).toEqual([90, 100])
    })
  })

  describe('skipsOf', () => {
    it('還沒量到寬 → 每一個都寫', () => {
      expect(skipsOf(0, [{ left: 0, right: 10, width: 10 }])).toEqual([false])
    })

    it('一段放不下最寬的字 → 每隔幾個寫一個，最後一個一定寫，離它太近的不寫', () => {
      const spans = Array.from({ length: 12 }, (_, i) => ({
        left: i * 10,
        right: i * 10 + 20,
        width: 20,
      }))
      expect(
        skipsOf(120, spans)
          .map((s) => (s ? '-' : 'o'))
          .join(''),
      ).toBe('o--o--o----o')
    })

    it('兩端貼齊邊緣之後和前一個太近 → 不寫前一個', () => {
      const spans = [
        { left: 0, right: 20, width: 20 },
        { left: 50, right: 70, width: 20 },
        { left: 72, right: 92, width: 20 },
      ]
      expect(skipsOf(300, spans)).toEqual([false, true, false])
    })
  })

  describe('moneyPlotOf', () => {
    it('幾個刻度 → 每一個一條刻度線，零的那一條標出來，刻度欄寫簡短的金額', () => {
      const plot = moneyPlotOf([0, 5000, 10000], (v) => v / 100, 'zh-TW')
      expect([plot.kind, plot.grid, plot.y.map((y) => [y.at, y.text, y.money])]).toEqual([
        'main',
        [
          { at: 0, zero: true },
          { at: 50, zero: false },
          { at: 100, zero: false },
        ],
        [
          [0, '0', true],
          [50, '5,000', true],
          [100, '1萬', true],
        ],
      ])
    })
  })

  describe('barsOf', () => {
    it('一個數列 → 每一段一根，以零為基線，寬七成', () => {
      const { cols } = barsOf([{ name: '支出', values: SPEND }], 12, false)
      expect(cols[11]).toEqual([
        { bottom: 0, height: 87.6875, index: 0, left: 15, value: 7015, width: 70 },
      ])
    })

    it('堆疊 → 每一段一根，正的往上疊、負的往下疊', () => {
      const { at, cols } = barsOf(
        [
          { name: '甲', values: [3] },
          { name: '乙', values: [-2] },
          { name: '丙', values: [4] },
        ],
        1,
        true,
      )
      expect(cols[0]?.map((b) => [b.bottom, b.height])).toEqual([
        [at(0), at(3) - at(0)],
        [at(-2), at(0) - at(-2)],
        [at(3), at(7) - at(3)],
      ])
    })
  })

  describe('areaOf', () => {
    it('正的往上疊、負的往下疊 → 每一層由上緣走到下緣，合計是每一段的和', () => {
      const { layers, sums, ticks } = areaOf(
        [
          { name: '現金', values: [1, 2] },
          { name: '負債', values: [-1, -1] },
        ],
        2,
        true,
      )
      expect(ticks).toEqual([-1, 0, 1, 2])
      expect(sums).toEqual([0, 1])
      expect(layers[0]).toEqual({
        edge: '5,33.33 15,0',
        fill: '5,33.33 15,0 15,66.67 5,66.67',
      })
    })
  })

  describe('waterfallOf', () => {
    it('合計由零長起，變動接著上一步 → 下緣、高與走到的值', () => {
      const { bars } = waterfallOf([
        { name: '期初', total: true, value: 125300 },
        { name: '薪水', value: 52000 },
        { name: '居家', value: -18000 },
      ])
      expect(bars.map((b) => [b.bottom, b.height, b.reach].map((v) => +v.toFixed(4)))).toEqual([
        [0, 62.65, 125300],
        [62.65, 26, 177300],
        [79.65, 9, 159300],
      ])
    })
  })

  describe('klineOf', () => {
    it('有成交量 → 價格在上面的八成，刻度只取值域裡的，離現價太近的不寫', () => {
      const k = klineOf(BARS, [], true, undefined)
      expect(k.at(99 - 0.78)).toBeCloseTo(20)
      expect(k.ticks.map((t) => [t.value, t.shown])).toEqual([
        [100, true],
        [105, true],
        [110, false],
      ])
      expect(k.bodies.map((b) => b.up)).toEqual([true, false, true])
      expect(k.volumes).toEqual([8, 4, 16])
    })

    it('副圖帶值域與上下界 → 上下界之間有底，刻度寫在上下界', () => {
      const k = klineOf(BARS, [], false, {
        bounds: [30, 70],
        lines: [{ name: 'RSI', values: [null, 40, 60] }],
        name: 'RSI',
        range: [0, 100],
      })
      expect(k.panel?.zone).toEqual({ bottom: 30, height: 40 })
      expect(k.panel?.bounds).toEqual([70, 30])
      expect(k.panel?.marks.map((m) => m.value)).toEqual([30, 70])
      expect(k.panel?.lines).toEqual([['15,60 25,40']])
    })

    it('副圖有幾條線、沒有值域 → 每一條線一組點，值域是每一條線的最小到最大', () => {
      const k = klineOf(BARS, [], false, {
        lines: [
          { name: 'MACD', values: [-2, 0, 2] },
          { name: '訊號', values: [null, -1, 1] },
        ],
        name: 'MACD',
      })
      expect(k.panel?.marks.map((m) => m.value)).toEqual([-2, 2])
      expect(k.panel?.lines).toEqual([['5,100 15,50 25,0'], ['15,75 25,25']])
    })
  })

  describe('pinOf', () => {
    it('最高價貼近上緣 → 改在最低價的下方；其餘在最高價的上方', () => {
      const at = (v: number): number => v
      expect(pinOf({ c: 0, h: 90, l: 70, label: '', o: 0 }, 1, 4, at)).toEqual({
        below: true,
        left: 37.5,
        place: 30,
      })
      expect(pinOf({ c: 0, h: 60, l: 40, label: '', o: 0 }, 0, 4, at)).toEqual({
        below: false,
        left: 12.5,
        place: 60,
      })
    })
  })

  describe('pinLiftsOf', () => {
    it('上方的疊到放好的 → 往上推到它的外面再留空隙；離得開的與另一側的留在原處', () => {
      const boxes = [
        { below: false, bottom: 100, left: 30, right: 60, top: 80 },
        { below: false, bottom: 110, left: 0, right: 40, top: 90 },
        { below: true, bottom: 130, left: 10, right: 40, top: 110 },
        { below: false, bottom: 100, left: 100, right: 120, top: 80 },
      ]
      expect(pinLiftsOf(boxes)).toEqual([14, 0, 0, 0])
    })

    it('下方的高低不同也疊到 → 往下推到放好的外面，推過之後再疊到下一個時再推', () => {
      const boxes = [
        { below: true, bottom: 120, left: 0, right: 30, top: 100 },
        { below: true, bottom: 150, left: 20, right: 50, top: 130 },
        { below: true, bottom: 110, left: 25, right: 45, top: 90 },
      ]
      expect(pinLiftsOf(boxes)).toEqual([0, 0, 64])
    })

    it('還沒量到寬 → 每一個都留在原處', () => {
      const boxes = [0, 1].map(() => ({ below: false, bottom: 0, left: 0, right: 0, top: 0 }))
      expect(pinLiftsOf(boxes)).toEqual([0, 0])
    })
  })

  describe('sparkOf', () => {
    it('往上的值 → 一條線由左下到右上，最後一點在右上', () => {
      expect(sparkOf([3, 4, 3.5, 5, 6, 5.5, 7, 8])).toEqual({
        points: '3,21 13.57,17.4 24.14,19.2 34.71,13.8 45.29,10.2 55.86,12 66.43,6.6 77,3',
        x: 77,
        y: 3,
      })
    })

    it('值都一樣 → 畫在中間；沒有值 → 沒有', () => {
      expect(sparkOf([5, 5])?.points).toBe('3,12 77,12')
      expect(sparkOf([])).toBeUndefined()
    })
  })

  describe('segmentTip', () => {
    it('每一個數列一行 → 段的名稱在最上面，值照語系寫千分位', () => {
      const series = [
        { name: '收入', values: [48000, 52000] },
        { name: '支出', values: [4800, 5200.4] },
      ]
      expect(JSON.parse(segmentTip('2 月', series, 1, 'zh-TW', line))).toEqual([
        '2 月',
        '收入：52,000',
        '支出：5,200',
      ])
    })

    it('缺值與 NaN → 那一行略過；沒有段的名稱 → 不寫這一行', () => {
      const series = [
        { name: '收入', values: [NaN] },
        { name: '支出', values: [0] },
        { name: '結餘', values: [] },
      ]
      expect(JSON.parse(segmentTip(undefined, series, 0, 'zh-TW', line))).toEqual(['支出：0'])
    })

    it('有額外的列 → 接在數列後面，同樣略過缺值', () => {
      const series = [{ name: '收入', values: [52000] }]
      const extra = [
        { name: '淨值', value: 46800 },
        { name: '預計', value: NaN },
      ]
      expect(JSON.parse(segmentTip('1 月', series, 0, 'zh-TW', line, extra))).toEqual([
        '1 月',
        '收入：52,000',
        '淨值：46,800',
      ])
    })
  })
})
