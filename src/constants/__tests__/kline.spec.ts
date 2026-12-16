/** kline.ts 的測試：一根多長與向資料源問多久的日 K、K 棒與自己的買賣的鏡頭、一開始開著的指標，每一個指標畫的欄都在那個指標鏡頭裡，交叉的記號是漲跌的顏色 */

import { describe, expect, it } from 'vitest'

import { i18n, LOCALES } from '@/locales'

import { BUILTIN } from '../builtinLenses'
import {
  INDICATORS,
  KLINE_BARS,
  KLINE_GRAIN,
  KLINE_GRAINS,
  KLINE_SHOWN,
  KLINE_TRADES,
} from '../kline'
import { GRAINS } from '../lens'

/**
 * 一個內建的鏡頭的每一欄：take 與接著計算的每一個欄的名稱。
 * @param id 鏡頭的識別
 * @returns 欄的名稱，沒有那一個鏡頭時是空的
 */
function columnsOf(id: string): string[] {
  const lens = BUILTIN.find((l) => l.id === id)
  if (!lens) return []
  const take = typeof lens.take === 'string' ? ['value'] : Object.keys(lens.take)
  return [...take, ...(lens.then ?? []).flatMap((step) => Object.keys(step))]
}

describe('kline.ts', () => {
  it('一根多長 → 由短到長、是日曆的粒度，畫的根數是正的整數，一開始的在清單裡', () => {
    const grains = KLINE_GRAINS.map(([g]) => g)
    expect(grains).toEqual(GRAINS.filter((g) => grains.includes(g)))
    for (const [, count] of KLINE_GRAINS) expect(Number.isInteger(count) && count > 0).toBe(true)
    expect(grains).toContain(KLINE_GRAIN)
  })

  it('向資料源問的日 K → 畫的根數再多四十根，日 K 照一週有五天交易、週 K 七天、月 K 平均的一個月換成天數', () => {
    const extra = (g: string): number => (KLINE_GRAINS.find(([x]) => x === g)?.[1] ?? 0) + 40
    expect(KLINE_GRAINS.map(([g, , , days]) => [g, days])).toEqual([
      ['day', (extra('day') * 7) / 5],
      ['week', extra('week') * 7],
      ['month', Math.round((extra('month') * 365.25) / 12)],
    ])
  })

  it('黃金交叉與死亡交叉的記號 → 漲與跌的顏色，隨畫面的選擇對調', () => {
    const marks = INDICATORS.flatMap((x) => x.marks)
    expect(['golden', 'death'].map((c) => marks.find((m) => m.column === c)?.hue)).toEqual([
      'up',
      'down',
    ])
  })

  it('K 棒、自己的買賣與每一個指標 → 是用途為 K 線的內建鏡頭', () => {
    for (const id of [KLINE_BARS, KLINE_TRADES, ...INDICATORS.map((x) => x.lens)])
      expect(BUILTIN.find((l) => l.id === id)?.show).toBe('kline')
  })

  it('K 棒的鏡頭 → 有開高低收的欄', () => {
    expect(columnsOf(KLINE_BARS)).toEqual(['o', 'h', 'l', 'c'])
  })

  it('每一個指標的線與記號 → 欄在那個指標鏡頭裡', () => {
    for (const x of INDICATORS)
      for (const column of [...x.lines, ...x.marks].map((one) => one.column))
        expect(columnsOf(x.lens)).toContain(column)
  })

  it('成交量的指標 → 只有一條線；值域與上下界 → 只在副圖', () => {
    const volumes = INDICATORS.filter((x) => x.place === 'volume')
    const others = INDICATORS.filter((x) => x.place !== 'panel')
    expect(volumes.map((x) => x.lines.length)).toEqual(volumes.map(() => 1))
    expect(others.flatMap((x) => [x.range, x.bounds]).filter(Boolean)).toEqual([])
  })

  it('一開始開著的指標 → 都在清單裡，副圖最多一個', () => {
    const shown = INDICATORS.filter((x) => KLINE_SHOWN.includes(x.lens))
    expect(shown).toHaveLength(KLINE_SHOWN.length)
    expect(shown.filter((x) => x.place === 'panel').length).toBeLessThanOrEqual(1)
  })

  it('一根多長、線與記號的名稱 → 是每一個語系都有字的鍵', () => {
    const keys = [
      ...KLINE_GRAINS.map(([, , key]) => key),
      ...INDICATORS.flatMap((x) => [
        ...x.lines.map((l) => l.name.key),
        ...x.marks.flatMap((m) => [m.name.key, m.note.key]),
      ]),
    ]
    for (const locale of LOCALES)
      for (const key of keys) expect(i18n.global.te(key, locale)).toBe(true)
  })
})
