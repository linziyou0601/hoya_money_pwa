/** flows.ts 的測試：科技樹、價格怎麼來的、篩選寫成一句話與怎麼算，含收起的節點、節點的圖示與節點開啟的任務 */

import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { ChainProps } from '@/types/parts'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { widgetEnv } from '@/__fixtures__/widgetEnv'

import { howOf, priceRoute, techTree, whereText } from '../flows'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 多了點數的定價與以 ACME 定價的基金 */
const PRICED: Ledger = {
  ...LEDGER,
  units: [
    ...LEDGER.units,
    {
      code: 'PT',
      decimals: 0,
      name: '點數',
      pricing: [{ quote: 'TWD', since: '2026-12-01', value: 0.5 }],
    },
    { code: 'FUND', decimals: 3, name: '基金', pricing: [{ quote: 'ACME', value: 0.25 }] },
  ],
}

/** 多了定價的帳本的環境 */
const PRICED_ENV = widgetEnv(PRICED)

/**
 * 一串箭頭看得到的那幾樣：名稱、每一站的名稱與說明、第一站的值、走了幾段。
 * @param route 一串箭頭的屬性
 * @returns 比對用的樣子，沒有一串箭頭時是 null
 */
function stops(route: ChainProps | undefined): unknown {
  if (!route) return null
  return [
    route.name,
    route.stations.map((n, i) => [n.name, i, 0, n.note ?? null]),
    route.stations[0]?.value,
    route.stations.length - 1,
  ]
}

describe('flows.ts', () => {
  describe('techTree', () => {
    // 科技樹
    const tree = techTree(ENV)

    // 一個節點。
    const at = (key: string): (typeof tree.nodes)[number] | undefined =>
      tree.nodes.find((n) => n.key === key)

    it('每一個節點 → 帶自己的圖示', () => {
      expect(tree.nodes.filter((n) => n.icon === undefined).map((n) => n.key)).toEqual([])
    })

    it('排法 → 上層在左、下層在右，一層一欄；和第一個下層同一列，其餘的下層往下排；沒有疊在同一格的', () => {
      const tech = ENV.world.tech
      const up = (key: string): (typeof tree.nodes)[number] | undefined =>
        at(tech.find((t) => t.key === key)?.up ?? '')
      const firstKid = (key: string): string | undefined => tech.find((t) => t.up === key)?.key
      expect([
        `${at('entry')?.column},${at('entry')?.row}`,
        tree.nodes.every((n) => !up(n.key) || up(n.key)?.column === n.column - 1),
        tree.nodes.every((n) => {
          const kid = firstKid(n.key)
          return !kid || at(kid)?.row === n.row
        }),
        tree.nodes.every((n) => (up(n.key)?.row ?? 0) <= n.row),
        new Set(tree.nodes.map((n) => `${n.column},${n.row}`)).size === tree.nodes.length,
        tree.nodes.length,
      ]).toEqual(['0,0', true, true, true, true, tech.length])
    })

    it('亮了的 → 實心；提示 → 名稱、怎麼讓它亮、亮了沒有', () => {
      expect([at('tag'), at('signal')].map((n) => [n?.lit ?? null, n?.tip])).toEqual([
        [true, ['標籤', '在明細上加標籤', '亮了']],
        [null, ['燈號', '新增一個燈號', '還沒亮']],
      ])
    })

    it('開啟內建的任務的節點 → 提示在怎麼讓它亮之後寫它開啟的每一個任務', () => {
      expect([at('lend')?.tip, at('checkpoint')?.tip]).toEqual([
        ['借出', '把錢轉到一個只有轉帳的帳戶，借出去或代墊', '開啟任務「往來兩清」', '亮了'],
        ['對帳', '新增一個對帳點', '開啟任務「對帳」', '開啟任務「回顧」', '還沒亮'],
      ])
    })

    it('連線 → 每一個節點由它的上層連過來，只有根沒有', () => {
      const links = tree.links ?? []
      expect([
        links.length,
        links.every((l) => ENV.world.tech.find((t) => t.key === l.to)?.up === l.from),
        links.filter((l) => l.to === 'exchange'),
      ]).toEqual([ENV.world.tech.length - 1, true, [{ from: 'transfer', to: 'exchange' }]])
    })
  })

  describe('priceRoute', () => {
    it('問市場的路 → 一站接一站，說明寫市場的名稱與價格的日，第一站是 1', () => {
      expect(stops(priceRoute(PRICED_ENV, 'ACME'))).toEqual([
        'ACME 怎麼換成 TWD',
        [
          ['ACME', 0, 0, null],
          ['USD', 1, 0, '美國股市 11/28'],
          ['TWD', 2, 0, '法定貨幣 12/05'],
        ],
        '1',
        2,
      ])
    })

    it('每一站的值 → 一個這個單位等於那一站多少，照那一站的小數位數，不到一塊的寫四位', () => {
      const route = priceRoute(PRICED_ENV, 'FUND')
      expect([
        route?.stations[1]?.value,
        route?.stations.slice(2).every((n) => /^\d{1,3}(,\d{3})*\.\d{2}$/.test(n.value ?? '')),
      ]).toEqual(['0.2500', true])
    })

    it('定價 → 寫由哪一天起，沒有寫日期的寫定價', () => {
      const pt = priceRoute(PRICED_ENV, 'PT')
      const fundRoute = priceRoute(PRICED_ENV, 'FUND')
      expect([
        pt?.stations.map((n, i) => [n.name, i, 0, n.note ?? null]),
        fundRoute?.stations.map((n, i) => [n.name, i, 0, n.note ?? null])[1],
      ]).toEqual([
        [
          ['PT', 0, 0, null],
          ['TWD', 1, 0, '12/01 起的定價'],
        ],
        ['ACME', 1, 0, '定價'],
      ])
    })

    it('歸帳的單位、換不到歸帳的單位的 → 沒有', () => {
      const mile = widgetEnv({
        ...LEDGER,
        units: [...LEDGER.units, { code: 'MILE', decimals: 0, name: '哩程' }],
      })
      expect([priceRoute(PRICED_ENV, 'TWD'), priceRoute(mile, 'MILE')]).toEqual([
        undefined,
        undefined,
      ])
    })

    it('兩邊在中間的站會合 → 沿著歸帳的單位那一條路倒著走回來，說明寫那一段的來源', () => {
      const jpy = widgetEnv({ ...LEDGER, unit: 'JPY' })
      expect(
        priceRoute(jpy, 'ACME')?.stations.map((n, i) => [n.name, i, 0, n.note ?? null]),
      ).toEqual([
        ['ACME', 0, 0, null],
        ['USD', 1, 0, '美國股市 11/28'],
        ['JPY', 2, 0, '法定貨幣 11/28'],
      ])
    })
  })

  describe('whereText', () => {
    it('沒有篩選 → 全部；都要成立的 → 且；每一個鍵 → 一句', () => {
      const name = (id: string): string => ENV.book.nodes.get(id)?.name ?? id
      expect([
        whereText(ENV, undefined, name, name),
        whereText(ENV, { all: [{ held: false }, { kinds: ['outflow'] }] }, name, name),
        whereText(ENV, { tags: ['旅行'], under: ['food'] }, name, name),
      ]).toEqual(['全部', '收入與支出那一端，且種類是支出', '在餐飲底下，標籤是#旅行'])
    })
  })

  describe('howOf', () => {
    // 財務自由怎麼算
    const how = howOf(ENV, 'freedom')

    it('鏡頭往上游展開到帳本的明細 → 照最長的路排欄，每一欄對著最高的那一欄置中', () => {
      expect(how.flow.nodes.map((n) => [n.key, n.column, n.row])).toEqual([
        ['@freedom', 2, 0],
        ['@netWorth', 1, 0],
        ['src:held', 0, 0],
        ['@outAvg', 1, 1],
        ['src:reason', 0, 1],
        ['aim', 2, 1],
        ['progress', 3, 0.5],
      ])
    })

    it('沒有選取 → 選最右邊的第一個結果；明細是它的算式、出處與每一個輸入；按了選取那一個節點', () => {
      expect([
        how.flow.picked,
        how.rows.map((r) => [r.key, r.note, r.minor ?? null]),
        how.flow.nodes[0]?.on,
        how.flow.heads,
      ]).toEqual([
        'progress',
        [
          ['progress', '財務自由 ÷ 目標，最多是 100%', '島嶼的換算'],
          ['@freedom', '內建的鏡頭・「淨值」 ÷ 「平均一個月的支出」', null],
          ['aim', '設定的島嶼・自己調整過的配置，沒有調整過時是預設值', null],
        ],
        { press: { key: '@freedom', type: 'node' } },
        ['來源', '結果'],
      ])
    })

    it('選取一個鏡頭 → 明細是它與它讀的鏡頭；沒有淨值的目標 → 旗那一張只有結果', () => {
      expect([
        howOf(ENV, 'freedom', { selected: '@freedom' }).rows.map((r) => r.key),
        howOf(ENV, 'flags').flow.nodes.map((n) => n.key),
      ]).toEqual([['@freedom', '@netWorth', '@outAvg'], ['flags']])
    })

    it('島上那幾樣東西 → 每一個節點都是小圓，沒有圖示', () => {
      const land = howOf(ENV, 'land').flow.nodes
      expect(land.filter((n) => n.icon !== undefined)).toEqual([])
    })

    it('讀明細的鏡頭篩到別的單位 → 篩選與分組之間多一步換算，每一個市場的價格各是一個來源匯進來；每一個節點帶圖示', () => {
      const held: Lens = {
        id: 'heldAll',
        in: 'TWD',
        name: '全部的帳戶',
        take: 'sum(amount)',
        where: { held: true },
      }
      const flow = howOf(widgetEnv(lensLedger([held])), 'heldAll').flow
      const into = (key: string): string[] =>
        (flow.links ?? []).filter((l) => l.to === key).map((l) => l.from)
      expect(into('convert')[0]).toBe('where')
      expect(
        into('convert')
          .slice(1)
          .every((k) => k.startsWith('price:')),
      ).toBe(true)
      expect(into('convert').length).toBeGreaterThan(1)
      expect(into('lens:heldAll')).toEqual(['convert'])
      expect(flow.nodes.filter((n) => n.icon === undefined)).toEqual([])
    })

    it('全部是看的單位 → 沒有換算；有目標的判定 → 結果與目標一起匯進等級', () => {
      const budget: Lens = {
        aim: 800,
        id: 'budgetFood',
        in: 'TWD',
        name: '餐飲預算',
        take: 'sum(amount)',
        test: [
          ['value > aim', 'critical'],
          ['1', 'good'],
        ],
        where: { all: [{ under: ['food'] }, { units: ['TWD'] }] },
      }
      const flow = howOf(widgetEnv(lensLedger([budget])), 'budgetFood').flow
      const keys = flow.nodes.map((n) => n.key)
      expect(keys).not.toContain('convert')
      expect((flow.links ?? []).filter((l) => l.to === 'level').map((l) => l.from)).toEqual([
        'lens:budgetFood',
        'goal',
      ])
    })
  })
})
