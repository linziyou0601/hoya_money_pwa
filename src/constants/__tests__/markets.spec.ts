/** markets.ts 的測試：內建的市場的鍵、名稱與代號的寫法，K 棒的長度 */

import { describe, expect, it } from 'vitest'

import examples from '@/__fixtures__/examples.json'
import { say } from '@/__fixtures__/say'

import { BAR_SPANS, BUILTIN_MARKETS } from '../markets'

/** 例子的市場的清單：鍵、名稱、代號的寫法的說明、合格與不合格的代號 */
const MARKET_ROWS = examples.examples2.sources.markets

describe('markets.ts', () => {
  it('每一個內建的市場 → 鍵和它在清單裡的名字相同', () => {
    for (const [key, market] of Object.entries(BUILTIN_MARKETS)) expect(market.key).toBe(key)
  })

  it('常見的代號 → 符合它的市場的寫法', () => {
    expect(BUILTIN_MARKETS.fiat.symbol.test('TWD')).toBe(true)
    expect(BUILTIN_MARKETS.crypto.symbol.test('BTC')).toBe(true)
    expect(BUILTIN_MARKETS.tw.symbol.test('0050')).toBe(true)
    expect(BUILTIN_MARKETS.us.symbol.test('BRK.B')).toBe(true)
  })

  it('指數 → 以 ^ 開頭，符合它報價的股市的寫法', () => {
    expect(BUILTIN_MARKETS.tw.symbol.test('^TWII')).toBe(true)
    expect(BUILTIN_MARKETS.us.symbol.test('^GSPC')).toBe(true)
  })

  it('小寫或有空白的代號 → 不符合', () => {
    expect(BUILTIN_MARKETS.fiat.symbol.test('twd')).toBe(false)
    expect(BUILTIN_MARKETS.us.symbol.test('BRK B')).toBe(false)
  })

  it('K 棒的長度 → 由短到長，不重複', () => {
    expect(new Set(BAR_SPANS).size).toBe(BAR_SPANS.length)
    expect(BAR_SPANS[0]).toBe('minute')
  })

  it('K 棒的長度 → 和例子列的相同', () => {
    expect(BAR_SPANS).toEqual(examples.examples2.sources.spans.map((x) => x[0]))
  })

  it('例子的每一個市場 → 名稱和例子寫的相同，代號的寫法的說明由例子寫的那一句起頭', () => {
    for (const row of MARKET_ROWS) {
      const market = Object.values(BUILTIN_MARKETS).find((m) => m.key === row.key)
      expect(market && say(market.name)).toBe(row.name)
      expect(market && say(market.hint).startsWith(row.hint)).toBe(true)
    }
  })

  it('例子畫的合格的代號 → 符合那個市場的寫法，不合格的代號不符合', () => {
    const wrong = MARKET_ROWS.flatMap((row) => {
      const symbol = Object.values(BUILTIN_MARKETS).find((m) => m.key === row.key)?.symbol
      return [
        ...row.good.filter((s) => !symbol?.test(s)),
        ...row.bad.filter((s) => symbol?.test(s) ?? true),
      ].map((s) => `${row.key} ${s}`)
    })
    expect(wrong).toEqual([])
  })
})
