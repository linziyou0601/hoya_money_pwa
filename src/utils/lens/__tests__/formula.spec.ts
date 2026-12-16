/** formula.ts 的測試：讀成語法樹、用到的名稱、函式與事實上的欄位、式子與函式的清單、參數的檢查、求值與每一個函式 */

import { describe, expect, it } from 'vitest'

import type { FormulaValue } from '@/types/lens'

import examples from '@/__fixtures__/examples.json'
import { say } from '@/__fixtures__/say'
import { r4OrNull } from '@/__fixtures__/tableText'
import { MessageError } from '@/utils/ledger/message'

import {
  checkFormula,
  describeFunctions,
  ev,
  isCellName,
  isFactName,
  isFunctionName,
  isTrue,
  namesOf,
  signatureOf,
  treeOf,
} from '../formula'

/** 鏡頭的清單：鍵、函式、式子與函式的清單 */
const LISTS = examples.lists3

/** Object.prototype 上的名字：每一個物件都有，算式裡讀不到 */
const PROTO = [
  'constructor',
  'toString',
  'valueOf',
  'hasOwnProperty',
  '__proto__',
  '__defineGetter__',
]

/**
 * 清單上的說明換成語系的寫法：主句之後的補述以逗號接在同一句。
 * @param text 清單上的說明
 * @returns 語系的寫法
 */
function plain(text: string): string {
  return text.replace('次方；根號是 0.5 次方', '次方，0.5 次方是根號').replaceAll('；', '，')
}

/**
 * 清單上的式子換成語系的寫法：半形的括號，參數以語系的分隔號相接。
 * @param text 清單上的字
 * @returns 換過的字
 */
function printed(text: string): string {
  return text.replaceAll('（', '(').replaceAll('）', ')').replaceAll(', ', '、')
}

/**
 * 求一句沒有名稱的算式的值。
 * @param formula 算式
 * @param names 名稱 → 值
 * @returns 值
 */
function calc(formula: string, names: Record<string, FormulaValue> = {}): FormulaValue {
  return ev(treeOf(formula), {
    get: (n) => (Object.hasOwn(names, n) ? names[n] : undefined),
  })
}

/**
 * 算一句算式時拋出的錯誤的字。
 * @param run 要跑的
 * @returns 錯誤的字，沒有拋出時是沒有
 */
function thrownText(run: () => unknown): string | undefined {
  try {
    run()
  } catch (e) {
    return e instanceof MessageError ? say(e.detail) : String(e)
  }
  return undefined
}

describe('formula.ts', () => {
  describe('treeOf', () => {
    it('四則、比較、and、or 與 not → 照優先的順序讀成語法樹', () => {
      expect(treeOf('1 + 2 * 3')).toEqual({
        kind: 'binary',
        left: { kind: 'number', value: 1 },
        operator: '+',
        right: {
          kind: 'binary',
          left: { kind: 'number', value: 2 },
          operator: '*',
          right: { kind: 'number', value: 3 },
        },
      })
      expect(treeOf('not a > 1 and -b or c')).toEqual({
        kind: 'binary',
        left: {
          kind: 'binary',
          left: {
            kind: 'not',
            operand: {
              kind: 'binary',
              left: { at: 4, kind: 'name', name: 'a' },
              operator: '>',
              right: { kind: 'number', value: 1 },
            },
          },
          operator: 'and',
          right: { kind: 'negate', operand: { at: 15, kind: 'name', name: 'b' } },
        },
        operator: 'or',
        right: { at: 20, kind: 'name', name: 'c' },
      })
    })

    it('函式、括號與雙引號的字串 → 函式帶著參數與位置', () => {
      expect(treeOf('result("nw") / (2 - x)')).toEqual({
        kind: 'binary',
        left: { args: [{ kind: 'text', value: 'nw' }], at: 0, kind: 'call', name: 'result' },
        operator: '/',
        right: {
          kind: 'binary',
          left: { kind: 'number', value: 2 },
          operator: '-',
          right: { at: 20, kind: 'name', name: 'x' },
        },
      })
      expect(treeOf('entries()')).toEqual({ args: [], at: 0, kind: 'call', name: 'entries' })
    })

    it('中文的名稱 → 和英文的名稱一樣讀成名稱，位置照字數', () => {
      expect(treeOf('單價 * 數量')).toEqual({
        kind: 'binary',
        left: { at: 0, kind: 'name', name: '單價' },
        operator: '*',
        right: { at: 5, kind: 'name', name: '數量' },
      })
    })

    it('讀不懂的字、多出來的記號 → 拋出錯誤，寫出位置', () => {
      expect(thrownText(() => treeOf('1 # 2'))).toBe('無法解析算式，位置 1：1 # 2')
      expect(thrownText(() => treeOf('1 2'))).toBe('無法解析算式，位置 2：1 2')
      expect(thrownText(() => treeOf(')'))).toBe('無法解析算式，位置 0：)')
    })

    it('缺少右括號 → 拋出錯誤，寫出預期的字', () => {
      expect(thrownText(() => treeOf('max(1, 2'))).toBe('無法解析算式，預期 )，位置 8：max(1, 2')
    })

    it('提早結束 → 拋出錯誤', () => {
      expect(thrownText(() => treeOf('1 +'))).toBe('無法解析算式，提早結束：1 +')
    })
  })

  describe('namesOf', () => {
    it('名稱與函式 → 照出現的順序交出名稱、位置與是否為函式', () => {
      expect(namesOf(treeOf('sum(max(amount, 0)) + worth - bogus()'))).toEqual([
        { at: 0, call: true, name: 'sum' },
        { at: 4, call: true, name: 'max' },
        { at: 8, call: false, name: 'amount' },
        { at: 22, call: false, name: 'worth' },
        { at: 30, call: true, name: 'bogus' },
      ])
    })
  })

  describe('isFunctionName', () => {
    it('清單上的一般的函式、序列的函式、合計與 asif → 都是函式', () => {
      for (const name of [...LISTS.scalar, ...LISTS.series, ...LISTS.agg, 'asif'])
        expect([name, isFunctionName(name)]).toEqual([name, true])
    })

    it('Object.prototype 上的名字與事實上的欄位 → 在函式的清單以外', () => {
      for (const name of [...PROTO, 'amount', 'value'])
        expect([name, isFunctionName(name)]).toEqual([name, false])
    })
  })

  describe('isFactName', () => {
    it('數字、K 棒、別的鏡頭的結果與日 → 是事實上的欄位', () => {
      for (const name of [
        'amount',
        'open',
        'high',
        'low',
        'close',
        'volume',
        'result',
        'passed',
        'day',
      ])
        expect(isFactName(name)).toBe(true)
    })

    it('一段的量、value 與 Object.prototype 上的名字 → 在事實上的欄位以外', () => {
      for (const name of ['aim', 'days', 'value', ...PROTO]) expect(isFactName(name)).toBe(false)
    })
  })

  describe('isCellName', () => {
    it('目標值、天數、過了幾天與還剩幾天 → 是一段裡可以用的量', () => {
      for (const name of ['aim', 'days', 'elapsed', 'left']) expect(isCellName(name)).toBe(true)
    })

    it('事實上的欄位、value 與 Object.prototype 上的名字 → 在一段裡可以用的量以外', () => {
      for (const name of ['amount', 'day', 'value', ...PROTO]) expect(isCellName(name)).toBe(false)
    })
  })

  describe('isTrue', () => {
    it('非零的數字 → 成立', () => {
      expect([1, -0.5, 1e9].map(isTrue)).toEqual([true, true, true])
    })

    it('0、NaN、無限大、序列、字串與沒有值 → 不成立', () => {
      expect([0, NaN, Infinity, [1], '1', undefined].map(isTrue)).toEqual([
        false,
        false,
        false,
        false,
        false,
        false,
      ])
    })
  })

  describe('signatureOf', () => {
    it('每一個函式 → 和清單上的式子相同，括號與分隔號照語系', () => {
      for (const [name, text] of Object.entries(LISTS.sig))
        expect([name, say(signatureOf(name))]).toEqual([name, printed(text)])
    })
  })

  describe('describeFunctions', () => {
    it('每一個函式 → 式子、用在哪裡、說明和函式的清單相同', () => {
      expect(describeFunctions().map((x) => [say(x.signature), say(x.where), say(x.says)])).toEqual(
        LISTS.tables.functions.rows.map(([sig = '', where, says = '']) => [
          printed(sig),
          where,
          plain(says),
        ]),
      )
    })

    it('清單上的每一個函式 → 都有式子', () => {
      const names = describeFunctions().map((x) => x.name)
      expect(
        [...LISTS.scalar, ...LISTS.series, ...LISTS.agg, 'asif'].filter((n) => !names.includes(n)),
      ).toEqual([])
    })

    it('參數 → 名稱、種類與選填照參數的種類，可以再接的另外標出', () => {
      const of = (name: string): ReturnType<typeof describeFunctions>[number] | undefined =>
        describeFunctions().find((x) => x.name === name)
      const ema = of('ema')
      expect(ema?.params.map((p) => [say(p.name), say(p.kind), p.optional])).toEqual([
        ['序列', '數值', false],
        ['幾段', '幾段', false],
        ['起點', '數值', true],
      ])
      expect([ema?.more, of('min')?.more, of('min')?.params.length]).toEqual([false, true, 2])
      expect(of('asif')?.params.map((p) => say(p.kind))).toEqual(['數值', '日', '字串'])
    })
  })

  describe('checkFormula', () => {
    it('參數的個數或種類不對 → 第一個問題和預期的相同', () => {
      const cases: Array<[string, 'take' | 'then', string]> = [
        ['pow(2)', 'take', 'pow 的參數個數不符：pow（底, 次方）'],
        ['round(2.567, 2)', 'take', 'round 的參數個數不符：round（數值）'],
        ['max()', 'take', 'max 的參數個數不符：max（甲, 乙, …）'],
        ['if(1, 2)', 'take', 'if 的參數個數不符：if（條件, 甲, 乙）'],
        ['result()', 'take', 'result 的參數個數不符：result（鏡頭的識別：字串）'],
        ['"a" + 1', 'take', '字串不能用來計算：+'],
        ['"a" == "a"', 'take', '字串不能用來計算：=='],
        ['pow("2", 3)', 'take', 'pow 的第 1 個參數必須是數值'],
        ['result(1)', 'take', 'result 的第 1 個參數必須是字串'],
        ['mean(5, 2)', 'take', '序列的函式只能用在 then：mean'],
        ['mean(w, 0)', 'then', 'mean 的第 2 個參數必須是 1 以上的整數'],
        ['shift(w, 0.5)', 'then', 'shift 的第 2 個參數必須是 1 以上的整數'],
        ['ema(w)', 'then', 'ema 的參數個數不符：ema（序列, 幾段, 起點?）'],
        ['sum(w)', 'then', '合計只能用在 take 與 test：sum'],
        ['pow(w, 0.5)', 'then', '通過'],
        ['if(w > 200000, 1, 0)', 'then', '通過'],
      ]
      for (const [formula, where, want] of cases) {
        const first = checkFormula(treeOf(formula), where)[0]
        expect([formula, first ? say(first) : '通過']).toEqual([formula, printed(want)])
      }
    })

    it('規則的範本裡的 balance → 帶一個科目的識別', () => {
      expect(checkFormula(treeOf('round(-balance("loanA") * 0.03)'), 'template')).toEqual([])
      expect(checkFormula(treeOf('balance()'), 'template').map(say)).toEqual([
        'balance 的參數個數不符：balance(字串)',
      ])
    })

    it('asif 用在 then、負號與 not 後面是字串 → 交出問題', () => {
      expect(checkFormula(treeOf('asif(w, "2026-01-01", "USD")'), 'then').map(say)).toEqual([
        'asif 只能用在 take 與 test',
      ])
      expect(checkFormula(treeOf('-"a"'), 'take').map(say)).toEqual(['字串不能用來計算'])
      expect(checkFormula(treeOf('not "b"'), 'take').map(say)).toEqual(['字串不能用來計算'])
    })

    it('可以再接的參數 → 和前面的那一個同一種', () => {
      expect(checkFormula(treeOf('max(1, 2, "3")'), 'take').map(say)).toEqual([
        'max 的第 3 個參數必須是數值',
      ])
    })
  })

  describe('ev', () => {
    it('if、pow、log → 和手算的相同，算不出來的沒有值', () => {
      const formulas = ['if(1 > 2, 10, 20)', 'if(2 > 1, 10, 20)', 'pow(2, 10)', 'pow(9, 0.5)']
      const more = ['pow(-8, 0.5)', 'log(1)', 'log(10)', 'log(0)']
      expect([...formulas, ...more].map((f) => r4OrNull(calc(f)))).toEqual([
        20,
        10,
        1024,
        3,
        null,
        0,
        2.3026,
        null,
      ])
    })

    it('本息平均攤還 → 每期 4298.1212，用 pow 寫出來的相同', () => {
      expect(r4OrNull(calc('pmt(100000, 0.0025, 24)'))).toBe(4298.1212)
      expect(r4OrNull(calc('100000 * 0.0025 / (1 - pow(1 + 0.0025, -24))'))).toBe(4298.1212)
      expect(calc('pmt(100000, 0.03 / 12, 24)')).toBeCloseTo(
        (100000 * 0.0025) / (1 - 1.0025 ** -24),
        6,
      )
      expect(calc('pmt(1200, 0, 12)')).toBe(100)
    })

    it('Object.prototype 上的名字當成函式 → 拋出錯誤，函式不在清單', () => {
      for (const n of PROTO)
        expect(thrownText(() => calc(`${n}(1)`))).toBe(`函式不在清單：${n}，位置 0`)
    })

    it('Object.prototype 上的名字當成名稱 → 拋出錯誤，名稱不在清單或沒有值', () => {
      for (const n of PROTO)
        expect(thrownText(() => calc(`1 + ${n}`))).toBe(`名稱不在清單或沒有值：${n}，位置 4`)
    })

    it('Object.prototype 上的名字求值之後 → 空的物件上沒有多出東西', () => {
      for (const n of PROTO) {
        thrownText(() => calc(n))
        thrownText(() => calc(`${n}(1)`))
      }
      expect(Object.keys(Object.prototype)).toEqual([])
    })

    it('事實上的欄位沒有值 → 沒有值', () => {
      expect(calc('amount + close')).toBeNaN()
    })

    it('字串用來計算、函式的參數是字串 → 拋出錯誤', () => {
      expect(thrownText(() => calc('"a" * 2'))).toBe('字串不能用來計算：*')
      expect(thrownText(() => calc('-"a"'))).toBe('字串不能用來計算')
      expect(thrownText(() => calc('abs("a")'))).toBe('abs 的參數必須是數值')
    })

    it('參數個數不符 → 拋出錯誤，寫出式子', () => {
      expect(thrownText(() => calc('round(1, 2)'))).toBe('round 的參數個數不符：round(數值)')
    })

    it('沒有合計與 asif 的環境 → 拋出錯誤', () => {
      expect(thrownText(() => calc('sum(amount)'))).toBe('這裡不能使用合計 sum')
      expect(thrownText(() => calc('asif(1, "2026-01-01", "USD")'))).toBe('這裡不能使用 asif')
    })

    it('合計與 asif → 交給環境算', () => {
      const tree = treeOf('sum(amount) + asif(2, day, "USD")')
      const got = ev(tree, {
        agg: (name, args) => (name === 'sum' && args[0]?.kind === 'name' ? 10 : NaN),
        asif: (args) => (args[1] === '2026-01-01' && args[2] === 'USD' ? 3 : NaN),
        get: (n) => (n === 'day' ? '2026-01-01' : undefined),
      })
      expect(got).toBe(13)
    })

    it('四則 → 十進位的，除以零沒有值', () => {
      expect(calc('0.1 + 0.2 - 0.3')).toBe(0)
      expect(calc('1.1 * 1.1')).toBe(1.21)
      expect(calc('1 / 0')).toBeNaN()
    })

    it('比較與 and、or → 成立時是 1，有一邊沒有值時不成立', () => {
      expect(
        ['1 < 2', '2 <= 2', '1 > 2', '2 >= 3', '1 == 1', '1 != 1', '1 and 0', '1 or 0'].map((f) =>
          calc(f),
        ),
      ).toEqual([1, 1, 0, 0, 1, 0, 0, 1])
      expect(calc('amount < 1 or amount >= 1 or amount != 1')).toBe(0)
    })

    it('一段一段的函式遇到序列 → 每一段各算一次', () => {
      const s = [1, -2, 3]
      expect(calc('abs(s) + 1', { s })).toEqual([2, 3, 4])
      expect(calc('max(s, 0)', { s })).toEqual([1, 0, 3])
      expect(calc('if(s > 0, s, 0)', { s })).toEqual([1, 0, 3])
      expect(calc('within(s, -2, 1)', { s })).toEqual([1, 1, 0])
      expect(calc('-s', { s })).toEqual([-1, 2, -3])
    })

    it('視窗的函式 → 最近幾段，不夠幾段或幾段寫錯時沒有值', () => {
      const s = [1, 2, 3, 4]
      expect(calc('mean(s, 2)', { s })).toEqual([NaN, 1.5, 2.5, 3.5])
      expect(calc('mean(s)', { s })).toEqual([1, 1.5, 2, 2.5])
      expect(calc('total(s, 3)', { s })).toEqual([NaN, NaN, 6, 9])
      expect(calc('lowest(s, 2)', { s })).toEqual([NaN, 1, 2, 3])
      expect(calc('highest(s)', { s })).toEqual([1, 2, 3, 4])
      expect(calc('std(s, 2)', { s })).toEqual([NaN, 0.5, 0.5, 0.5])
      expect(calc('mean(s, 0)', { s })).toEqual([NaN, NaN, NaN, NaN])
      expect(calc('mean(t, 2)', { t: [1, NaN, 3, 4] })).toEqual([NaN, NaN, NaN, 3.5])
    })

    it('往前幾段的函式 → 往前沒有那一段時沒有值', () => {
      const s = [2, 4, 8]
      expect(calc('shift(s)', { s })).toEqual([NaN, 2, 4])
      expect(calc('diff(s, 2)', { s })).toEqual([NaN, NaN, 6])
      expect(calc('ratio(s)', { s })).toEqual([NaN, 1, 1])
      expect(calc('ratio(z)', { z: [0, 1] })).toEqual([NaN, NaN])
    })

    it('累計與條件的函式 → 第一段到這一段', () => {
      const c = [1, 0, 1, 1]
      expect(calc('cum(s)', { s: [1, NaN, 2] })).toEqual([1, 1, 3])
      expect(calc('times(c)', { c })).toEqual([1, 1, 2, 3])
      expect(calc('streak(c)', { c })).toEqual([1, 0, 1, 2])
      expect(calc('since(c)', { c: [0, 1, 0, 0] })).toEqual([NaN, 0, 1, 2])
      expect(calc('cross(a, b)', { a: [1, 3, 2, 5], b: [2, 2, 2, 2] })).toEqual([0, 1, 0, 1])
      expect(calc('above(a, 2)', { a: [1, 3] })).toEqual([0, 1])
      expect(calc('below(a, 2)', { a: [1, 3] })).toEqual([1, 0])
    })

    it('ema 與 wilder → 起點照填寫的，或第一個有值的那一段、前幾段的平均', () => {
      const s = [NaN, 2, 4, 6]
      expect(calc('ema(s, 3)', { s })).toEqual([NaN, 2, 3, 4.5])
      expect(calc('ema(s, 3, 0)', { s })).toEqual([NaN, 1, 2.5, 4.25])
      expect(calc('wilder(s, 2)', { s })).toEqual([NaN, NaN, 3, 4.5])
      expect(calc('wilder(s, 5)', { s })).toEqual([NaN, NaN, NaN, NaN])
    })
  })
})
