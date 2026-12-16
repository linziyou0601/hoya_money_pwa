/** builtinPlugs.ts 的測試：每一個市場的實作照決定的順序；表單裡的名稱與說明照語系，要網址與驗證的方式照實作 */

import { describe, expect, it } from 'vitest'

import { say } from '@/__fixtures__/say'
import { BUILTIN_MARKETS } from '@/constants/markets'

import { builtinListings, builtinPlugs } from '../builtinPlugs'

describe('builtinPlugs.ts', () => {
  describe('builtinPlugs', () => {
    it('每一個內建的市場 → 回答它的實作照決定的順序', () => {
      const plugs = builtinPlugs()
      expect(
        Object.values(BUILTIN_MARKETS).map((m) => [
          m.key,
          plugs.filter((p) => p.markets.includes(m)).map((p) => p.key),
        ]),
      ).toEqual([
        ['crypto', ['binance', 'coinbase', 'kraken', 'coingecko']],
        ['fiat', ['frankfurter']],
        ['tw', ['twse', 'cnyes', 'finmind']],
        ['us', ['cnyes', 'alphavantage']],
      ])
    })

    it('金鑰與網址 → Alpha Vantage 的金鑰必填，FinMind 的選填，都不用網址', () => {
      expect(
        builtinPlugs()
          .filter((p) => p.fields.secret || p.fields.url)
          .map((p) => p.key),
      ).toEqual(['alphavantage'])
    })
  })

  describe('builtinListings', () => {
    it('正體中文 → 鍵照詢問的順序，名稱與說明照語系，Frankfurter 填網址，FinMind 與 Alpha Vantage 填金鑰', () => {
      const listings = builtinListings(say)
      expect([
        listings.map((l) => l.key),
        listings.find((l) => l.key === 'twse'),
        listings.filter((l) => l.url).map((l) => l.key),
        listings.filter((l) => l.auth === 'key').map((l) => l.key),
      ]).toEqual([
        [
          'frankfurter',
          'twse',
          'cnyes',
          'finmind',
          'alphavantage',
          'binance',
          'coinbase',
          'kraken',
          'coingecko',
        ],
        { key: 'twse', name: '證交所', note: '台灣證券交易所上市股票每天的價格與 K 線' },
        ['frankfurter'],
        ['finmind', 'alphavantage'],
      ])
    })
  })
})
