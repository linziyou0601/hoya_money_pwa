/** formula.ts 的測試：算式的字、記號、樣子、一句話、編輯、函式的清單、參數的籤與鍵盤 */

import { describe, expect, it } from 'vitest'

import { widgetEnv } from '@/__fixtures__/widgetEnv'

import {
  factNames,
  fnItems,
  fnParamsOf,
  formulaEdit,
  formulaLabel,
  formulaParts,
  formulaText,
  formulaTokens,
  formulaView,
  isBlank,
  isLensSlot,
  keyed,
  lensFormula,
  lensNamesOf,
  padOf,
  testText,
  varChips,
} from '../formula'

/** 虛構的帳本的環境 */
const ENV = widgetEnv()

describe('formula.ts', () => {
  describe('factNames', () => {
    it('事實上的欄位與這一段的量 → 照語系的名稱', () => {
      const names = factNames(ENV)
      expect([names.outflow ?? null, names.close, names.left]).toEqual([
        null,
        ENV.say({ key: 'widgets.names.close' }),
        ENV.say({ key: 'widgets.names.left' }),
      ])
    })
  })

  describe('formulaText', () => {
    it('四則 → 畫面上的符號', () => {
      expect(formulaText('1+2*3-4/5')).toBe('1＋2×3－4÷5')
    })
  })

  describe('lensNamesOf', () => {
    it('來源 → 那一種來源的欄位加上這一段的量；沒有來源 → 明細的', () => {
      expect([lensNamesOf('bars'), lensNamesOf(undefined)]).toEqual([
        ['open', 'high', 'low', 'close', 'volume', 'aim', 'days', 'elapsed', 'left'],
        ['amount', 'aim', 'days', 'elapsed', 'left'],
      ])
    })
  })

  describe('isLensSlot', () => {
    it('游標在 result 與 aim 的括號裡 → 在指名鏡頭的那一格；在別的函式裡、括號外面、asif 的單位那一格 → 在別的地方；括號還沒關、字串裡有括號與逗號 → 結果相同', () => {
      expect([
        isLensSlot('result()', 7),
        isLensSlot('sum(amount) / aim()', 18),
        isLensSlot('abs(result())', 11),
        isLensSlot('sum(amount)', 4),
        isLensSlot('aim("x")', 8),
        isLensSlot('asif(1,"2026-01-01",)', 20),
        isLensSlot('aim(', 4),
        isLensSlot('aim("x),y")', 10),
      ]).toEqual([true, true, true, false, false, false, true, true])
    })
  })

  describe('formulaLabel', () => {
    it('算式 → 函式寫成短名稱與參數，欄位寫成名稱；讀別的鏡頭 → 那個鏡頭的名稱，讀它的目標值時前面寫目標值', () => {
      expect([
        formulaLabel(ENV, 'sum(amount) / count()'),
        formulaLabel(ENV, 'result("@netWorth")', { lensName: () => '淨值' }),
        formulaLabel(ENV, 'aim("@netWorth")', { lensName: () => '淨值' }),
      ]).toEqual(['合計（數字）÷ 筆數', '「淨值」', '目標值（「淨值」）'])
    })
  })

  describe('formulaTokens', () => {
    it('算式 → 數字、名稱、字串、運算子、括號與逗號，各帶開始與結束的位置', () => {
      expect(formulaTokens('sum(a, 1.5) >= "x"').map((t) => [t.t, t.text, t.at])).toEqual([
        ['name', 'sum', 0],
        ['open', '(', 3],
        ['name', 'a', 4],
        ['comma', ',', 5],
        ['num', '1.5', 7],
        ['close', ')', 10],
        ['op', '>=', 12],
        ['str', 'x', 15],
      ])
    })
  })

  describe('fnParamsOf', () => {
    it('函式 → 要填的每一個參數；可以多填的 → 至少填到下一個；不認識的 → 沒有', () => {
      expect([
        fnParamsOf('pmt').map((p) => ENV.say(p.name)),
        fnParamsOf('abs').map((p) => ENV.say(p.name)),
        fnParamsOf('nope'),
      ]).toEqual([['本金', '每一期的利率', '期數'], ['數值'], []])
    })
  })

  describe('formulaView', () => {
    it('函式 → 每一個參數一格，空的寫要填什麼；游標 → 放進包著它的那一格', () => {
      expect(formulaView(ENV, 'max(1, days)', 6)).toEqual([
        {
          args: [
            { at: 4, end: 5, hint: '甲', parts: [{ at: 4, end: 5, k: 'num', text: '1' }] },
            {
              active: true,
              at: 6,
              end: 11,
              hint: '乙',
              parts: [
                { k: 'caret' },
                { at: 7, end: 11, id: 'days', k: 'ref', name: '這一期的天數' },
              ],
            },
          ],
          at: 0,
          end: 12,
          fn: 'max',
          k: 'call',
          name: '較大的',
        },
      ])
    })
  })

  describe('formulaParts', () => {
    it('沒有游標 → 參數、運算子各一段', () => {
      expect(formulaParts(ENV, 'price * qty', { vars: ['price', 'qty'] }).map((p) => p.k)).toEqual([
        'var',
        'op',
        'var',
      ])
    })
  })

  describe('isBlank', () => {
    it('沒有段或只有游標 → 空的；有一段別的 → 有內容', () => {
      expect([
        isBlank([]),
        isBlank([{ k: 'caret' }]),
        isBlank([{ k: 'caret' }, { k: 'op', text: '+' }]),
      ]).toEqual([true, true, false])
    })
  })

  describe('lensFormula', () => {
    it('讀別的鏡頭的算式 → 寫成那幾個鏡頭的名稱；照分段算的幾樣 → 以逗號接起來', () => {
      expect([
        lensFormula(ENV, ENV.evaluator.lensById('@freedom')),
        lensFormula(ENV, {
          id: 'x',
          in: 'TWD',
          name: 'x',
          take: { a: 'sum(amount)', b: 'count()' },
        }),
      ]).toEqual(['「淨值」 ÷ 「平均一個月的支出」', '合計（數字），筆數'])
    })
  })

  describe('testText', () => {
    it('永遠成立的條件 → 其餘；其餘的條件 → 名稱與符號', () => {
      expect([testText(ENV, '1'), testText(ENV, 'value >= aim * 0.8')]).toEqual([
        '其餘',
        '值 ≥ 目標值 × 0.8',
      ])
    })
  })

  describe('formulaEdit', () => {
    it('數字 → 打在游標，小數照打的收；函式 → 每一個參數一格；下一格 → 跳到下一個參數；刪除空的函式 → 整個刪除', () => {
      expect([
        formulaEdit('12', undefined, '3'),
        formulaEdit('', 0, 'fn:pmt'),
        formulaEdit('pmt(,,)', 4, 'next'),
        formulaEdit('pmt(,,)', 4, 'back'),
        formulaEdit('1.2', undefined, '3'),
        formulaEdit('abc', 2, 'clear'),
      ]).toEqual([
        { cursor: 3, text: '123' },
        { cursor: 4, text: 'pmt(,,)' },
        { cursor: 5, text: 'pmt(,,)' },
        { cursor: 0, text: '' },
        { cursor: 4, text: '1.23' },
        { cursor: 0, text: '' },
      ])
    })
  })

  describe('fnItems', () => {
    it('範本能用的函式 → 短名稱、說明與每一個參數的標籤，餘額的參數是科目；按了放進那個函式', () => {
      const items = fnItems(ENV)
      const abs = items[0]
      expect([
        abs?.name,
        abs?.chips,
        abs?.on,
        items.find((x) => x.key === 'balance')?.chips,
      ]).toEqual([
        '絕對值',
        [{ name: '數值' }],
        { press: { name: 'abs', type: 'fn' } },
        [{ name: '科目' }],
      ])
    })
  })

  describe('varChips', () => {
    it('參數 → 一顆籤，按了放進算式', () => {
      expect(varChips(['price'])).toEqual([
        {
          icon: 'ph:hash',
          key: 'price',
          name: 'price',
          on: { press: { text: 'price', type: 'token' } },
        },
      ])
    })
  })

  describe('keyed', () => {
    it('按鍵 → 打在最後；倍數打得了小數，一個數字裡的小數點只有一個，還沒打數字時補 0', () => {
      expect([
        keyed('1', '2'),
        keyed('1.5', '5'),
        keyed('150*0', '.'),
        keyed('150*0.', '.'),
        keyed('150*', '.'),
      ]).toEqual(['12', '1.55', '150*0.', '150*0.', '150*0.'])
    })
  })

  describe('padOf', () => {
    it('小數位數多的單位 → 也打得了數字，四捨五入照核心；小數超過單位的位數 → 大的數字是四捨五入後存下的值', () => {
      expect([
        padOf(ENV, '1/3', { decimals: 12, unit: 'X' }).value,
        padOf(ENV, '5/2', { decimals: 0, unit: 'X' }).value,
        padOf(ENV, '0-5/2', { decimals: 0, unit: 'X' }).value,
        padOf(ENV, '150*0.5', { decimals: 0, unit: 'TWD' }).value,
        padOf(ENV, '150.5', { decimals: 0, unit: 'TWD' }).value,
        padOf(ENV, '150.5', { decimals: 2, unit: 'USD' }).value,
      ]).toEqual(['0.333333333333', '3', '-3', '75', '151', '150.5'])
    })

    it('還沒打 → 上一行只有游標，數字是 0；多的一列是左右括號', () => {
      expect(padOf(ENV, '', { unit: 'TWD' })).toEqual({
        extra: [
          { key: '(', name: '（' },
          { key: ')', name: '）' },
        ],
        on: { key: { type: 'key' } },
        unit: 'TWD',
        value: '0',
        view: [{ k: 'caret' }],
      })
    })

    it('打了算式 → 上一行是算式的樣子，下一行是算出來的數字，照小數位數四捨五入', () => {
      expect(
        [
          padOf(ENV, '120+35*2'),
          padOf(ENV, '12.5*3', { decimals: 2, unit: 'USD' }),
          padOf(ENV, '1000/3', { decimals: 0 }),
        ].map((x) => [
          x.view.map((v) => (v.k === 'num' || v.k === 'op' ? v.text : '')).join(''),
          x.value,
        ]),
      ).toEqual([
        ['120＋35×2', '190'],
        ['12.5×3', '37.50'],
        ['1000÷3', '333'],
      ])
    })

    it('沒有給小數位數 → 照數字自己的位數，不補零', () => {
      expect([
        padOf(ENV, '12.5+3').value,
        padOf(ENV, '0.1+0.2').value,
        padOf(ENV, '1000/8').value,
      ]).toEqual(['15.5', '0.3', '125'])
    })

    it('只打了一個數字 → 上一行是那個數字；算不出來 → 多一個問題、沒有數字', () => {
      const one = padOf(ENV, '1280')
      expect([
        one.view.map((v) => (v.k === 'num' ? v.text : '')).join(''),
        one.value,
        padOf(ENV, '10/0').problem,
        padOf(ENV, '10/0').value ?? null,
      ]).toEqual(['1280', '1280', '這個算式算不出結果', null])
    })

    it('打算式 → 多的一列多函式、下一格與全部參數，下面一排參數的籤', () => {
      const pad = padOf(ENV, 'price', { formula: true, vars: ['price'] })
      expect([pad.extra.map((k) => k.key), pad.vars?.map((v) => v.key), pad.on.cursor]).toEqual([
        ['fn', '(', ')', 'next', 'vars'],
        ['price'],
        { type: 'cursor' },
      ])
    })
  })
})
