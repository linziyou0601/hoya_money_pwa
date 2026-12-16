/** seeds.ts 的測試：新帳本最上層的科目、照語系的歸帳的單位與島嶼幣的單位，讀檔的檢查也過；可選的鏡頭照語系的名稱與歸帳的單位種一次，內建的面板照計畫放卡、讀的鏡頭不在時不放 */

import { describe, expect, it } from 'vitest'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { fileOf, readFile } from '@/utils/file/saveFile'

import { defaultBoards, seeded, starterLedger } from '../seeds'

/** 種好的虛構的帳本 */
const SEEDED = seeded(lensLedger(), widgetEnv().say)

describe('seeds.ts', () => {
  describe('starterLedger', () => {
    it('正體中文 → 新台幣、週日開始，最上層是資產、負債、收入與支出，存成檔案再讀回來合格', () => {
      const ledger = starterLedger(widgetEnv().say, 'zh-TW')
      const read = readFile(JSON.stringify(fileOf(ledger, {}, [])))
      expect([
        ledger.unit,
        ledger.week,
        ledger.units[0]?.decimals,
        ledger.nodes.map((n) => [n.id, n.name, n.worth ?? null]),
        'file' in read,
      ]).toEqual([
        'TWD',
        'SU',
        0,
        [
          ['assets', '資產', 1],
          ['liabilities', '負債', 1],
          ['income', '收入', null],
          ['expense', '支出', null],
        ],
        true,
      ])
    })

    it('English 與简体中文 → 歸帳的美元與人民幣之後是島嶼幣的新台幣，存成檔案再讀回來合格；正體中文只有新台幣', () => {
      const unitsOf = (locale: 'en' | 'zh-CN' | 'zh-TW'): unknown[] =>
        starterLedger(widgetEnv().say, locale).units.map((u) => [
          u.code,
          u.decimals,
          u.market,
          u.symbol,
        ])
      const en = starterLedger(widgetEnv().say, 'en')
      expect([
        unitsOf('en'),
        unitsOf('zh-CN'),
        unitsOf('zh-TW'),
        'file' in readFile(JSON.stringify(fileOf(en, {}, []))),
      ]).toEqual([
        [
          ['USD', 2, 'fiat', 'USD'],
          ['TWD', 0, 'fiat', 'TWD'],
        ],
        [
          ['CNY', 2, 'fiat', 'CNY'],
          ['TWD', 0, 'fiat', 'TWD'],
        ],
        [['TWD', 0, 'fiat', 'TWD']],
        true,
      ])
    })
  })

  describe('seeded', () => {
    it('新的帳本 → 種進可選的鏡頭，名稱照語系、單位是歸帳的單位', () => {
      const added = SEEDED.lenses.filter((lens) =>
        ['pnl', 'balance', 'spendByCat'].includes(lens.id),
      )
      expect(added.map((lens) => [lens.id, lens.name, lens.in])).toEqual([
        ['pnl', '損益表', SEEDED.unit],
        ['balance', '資產負債表', SEEDED.unit],
        ['spendByCat', '支出的類別', SEEDED.unit],
      ])
    })

    it('已經種過 → 帳本不變；同一個識別已經有了 → 那一個不再種', () => {
      expect(seeded(SEEDED, widgetEnv().say)).toBe(SEEDED)
      const mine = {
        ...lensLedger(),
        lenses: [{ id: 'pnl', in: 'TWD', name: '我的損益', take: 'sum(amount)' }],
      }
      const book = seeded(mine, widgetEnv().say)
      expect(book.lenses.filter((lens) => lens.id === 'pnl').map((lens) => lens.name)).toEqual([
        '我的損益',
      ])
    })
  })

  describe('defaultBoards', () => {
    it('種好的帳本 → 總覽、資產、報表、預算、島嶼上，名稱照語系，卡的識別是面板與第幾張', () => {
      const boards = defaultBoards(widgetEnv(SEEDED))
      expect(boards.map((board) => [board.id, board.name])).toEqual([
        ['stats', '總覽'],
        ['assets', '資產'],
        ['reports', '報表'],
        ['budgets', '預算'],
        ['island', '島嶼上'],
      ])
      expect(boards[2]?.cards.map((card) => card.id)).toEqual([
        'reports-1',
        'reports-2',
        'reports-3',
      ])
    })

    it('讀的鏡頭不在 → 那一張不放；預算 → 每一個用途是預算的鏡頭一張小的進度環', () => {
      const boards = defaultBoards(widgetEnv())
      expect(boards.find((board) => board.id === 'reports')?.cards).toEqual([])
      const budgets = widgetEnv().ledger.lenses.filter((lens) => lens.show === 'budget')
      expect(boards.find((board) => board.id === 'budgets')?.cards).toEqual(
        budgets.map((lens, i) => ({
          id: `budgets-${i + 1}`,
          lens: lens.id,
          size: 's',
          view: 'ring',
        })),
      )
    })
  })
})
