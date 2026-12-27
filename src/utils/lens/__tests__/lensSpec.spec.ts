/** lensSpec.ts 的測試：分組的鍵的名稱、參數、指到與讀取的東西、寫法的檢查、讀回自己的鏡頭、帶參數的鏡頭 */

import { describe, expect, it } from 'vitest'

import type { ByKey, Lens } from '@/types/lens'

import examples from '@/__fixtures__/examples.json'
import { say } from '@/__fixtures__/say'
import {
  BAD_LENS,
  EXAMPLE_LENSES,
  EXTRA_LENSES,
  lensLedger,
  lensMarket,
  TZ,
  USER_LENSES,
} from '@/__fixtures__/smallLedger'
import { AGG_NAMES, BY_KEYS, LENS_KEYS, SPEC } from '@/constants/lens'
import { bookOf } from '@/utils/ledger/book'
import { MessageError } from '@/utils/ledger/message'

import {
  checkLens,
  cyclesOf,
  hasParams,
  isCutKey,
  isLensShape,
  isSource,
  isSystemLens,
  keyName,
  paramsOf,
  pointsOf,
  readsOf,
  refsOf,
  sourcesOf,
  withParams,
} from '../lensSpec'

/** 鏡頭的例子 */
const X = examples.examples3

/** 小帳本的書 */
const BOOK = bookOf(lensLedger(), TZ, lensMarket())

/** Object.prototype 上的名字 */
const PROTO = [
  'constructor',
  'toString',
  'valueOf',
  'hasOwnProperty',
  '__proto__',
  '__defineGetter__',
]

/** 週期的寫法：日曆的粒度與幾種 every */
const EVERY = [
  { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2016-01-01' },
  { rrule: 'FREQ=MONTHLY;BYMONTHDAY=16', since: '2016-01-16' },
  { rrule: 'FREQ=MONTHLY;BYMONTHDAY=25', since: '2021-09-25' },
  { rrule: 'FREQ=WEEKLY;BYDAY=MO', since: '2016-01-04' },
  { rrule: 'FREQ=WEEKLY;INTERVAL=2', since: '2026-10-05' },
  { rrule: 'FREQ=YEARLY', since: '2016-01-01' },
  { rrule: 'FREQ=YEARLY;BYMONTH=5;BYMONTHDAY=1', since: '2020-05-01' },
]

/** 分段的鍵：日曆的粒度與每一種 every */
const CUTS: ByKey[] = ['day', 'week', 'month', 'year', ...EVERY.map((every) => ({ every }))]

/**
 * 一個鏡頭：識別、名稱與單位，其餘照給的。
 * @param rest 其餘的欄位
 * @returns 鏡頭
 */
function lensOf(rest: Partial<Lens>): Lens {
  return { id: 'c', in: 'TWD', name: 'c', take: 'count()', ...rest }
}

/**
 * 寫法不對的鏡頭：照 JSON 讀進來。
 * @param json 鏡頭的 JSON
 * @returns 鏡頭
 */
function odd(json: string): Lens {
  return JSON.parse(json)
}

/**
 * 檢查交回的第一個問題的字。
 * @param lens 鏡頭
 * @returns 第一個問題，通過時是「通過」
 */
function firstProblem(lens: Lens): string {
  const first = checkLens(lens)[0]
  return first ? say(first) : '通過'
}

describe('lensSpec.ts', () => {
  describe('isSource', () => {
    it('事實的來源的名稱 → true，鏡頭的識別與其他的值 → false', () => {
      expect(['lines', 'dues', 'bars', 'results'].map(isSource)).toEqual([true, true, true, true])
      expect(['@netWorth', 'line', 1, undefined].map(isSource)).toEqual([
        false,
        false,
        false,
        false,
      ])
    })
  })

  describe('isLensShape', () => {
    it('識別、名稱與單位是字串，take 是算式或名稱對算式 → true', () => {
      expect(isLensShape({ id: 'a', name: 'A', in: 'TWD', take: 'sum(amount)' })).toBe(true)
      expect(isLensShape({ id: 'a', name: 'A', in: 'TWD', take: { x: 'sum(amount)' } })).toBe(true)
    })

    it('少了欄位、欄位的型別不對或一筆資料以外的值 → false', () => {
      expect(
        [
          { id: 'a', name: 'A', take: 'sum(amount)' },
          { id: 1, name: 'A', in: 'TWD', take: 'sum(amount)' },
          { id: 'a', name: 'A', in: 'TWD', take: 1 },
          'a',
        ].map(isLensShape),
      ).toEqual([false, false, false, false])
    })
  })

  describe('keyName', () => {
    it('沒有參數的鍵 → 它自己，有參數的鍵 → 它唯一的鍵', () => {
      expect(['node', 'month', { level: 1 }, { every: EVERY[0] }].map(keyName)).toEqual([
        'node',
        'month',
        'level',
        'every',
      ])
    })

    it('寫法不對的值 → 那個值寫成的字', () => {
      expect([null, 5, {}].map(keyName)).toEqual(['null', '5', ''])
    })
  })

  describe('isCutKey', () => {
    it('日曆的粒度、每一期與每一筆交易 → 分段的鍵，帶參數的鍵看它唯一的鍵', () => {
      expect(
        ['month', 'entry', { every: EVERY[0] }, 'node', { level: 1 }, null].map(isCutKey),
      ).toEqual([true, true, true, false, false, false])
    })
  })

  describe('sourcesOf', () => {
    it('沒有填寫 → 明細，一個值 → 只有它的清單，清單 → 它自己', () => {
      expect([undefined, 'dues', ['lines', 'dues']].map(sourcesOf)).toEqual([
        ['lines'],
        ['dues'],
        ['lines', 'dues'],
      ])
    })
  })

  describe('paramsOf', () => {
    it('來源、篩選、期間、分組與算式裡指名的參數 → 寫在哪裡、哪一種、寫了什麼', () => {
      const lens = lensOf({
        by: [{ level: 2 }, { every: { rrule: 'FREQ=MONTHLY', since: '2026-01-01' } }],
        from: 'base',
        range: { last: { n: 3, unit: 'month' } },
        take: 'result("nw") + asif(1, "2026-01-01", "USD")',
        where: { all: [{ under: ['bank'] }, { not: { held: true } }], amount: [1, 2] },
      })
      const { parts, problems } = paramsOf(lens)
      expect(problems).toEqual([])
      expect(parts.map((p) => [say(p.at), p.kind, p.value])).toEqual([
        ['from', 'lens', 'base'],
        ['篩選的 under', 'node', 'bank'],
        ['篩選的 held', 'bool', true],
        ['篩選的 amount', 'num', 1],
        ['篩選的 amount', 'num', 2],
        ['期間的 last 的 n', 'int', 3],
        ['期間的 last 的 unit', 'grain', 'month'],
        ['分組的 level', 'int', 2],
        ['分組的 every 的 rrule', 'rrule', 'FREQ=MONTHLY'],
        ['分組的 every 的 since', 'day', '2026-01-01'],
        ['result 的第 1 個參數', 'lens', 'nw'],
        ['asif 的第 3 個參數', 'unitOf', 'USD'],
      ])
    })

    it('還沒給的參數 → 略過', () => {
      const where = { amount: ['$lo', '$hi'], held: '$held', under: '$nodes' }
      expect(paramsOf(odd(JSON.stringify({ ...lensOf({}), where }))).parts).toEqual([
        expect.objectContaining({ kind: 'num', value: '$lo' }),
        expect.objectContaining({ kind: 'num', value: '$hi' }),
      ])
    })

    it('寫法不在定義裡 → 交出問題', () => {
      const cases: Array<[string, string]> = [
        ['{"where":[]}', '篩選必須是一筆資料'],
        ['{"where":{"all":{}}}', '篩選的 all 必須是清單'],
        ['{"where":{"color":["red"]}}', '篩選的鍵不在清單：color'],
        ['{"where":{"under":"bank"}}', '篩選的 under 必須是清單'],
        ['{"where":{"amount":[1]}}', '篩選的 amount 必須是 2 個一組的清單'],
        ['{"range":{"every":{}}}', '期間的種類不在清單：every'],
        ['{"range":{"last":{},"next":{}}}', '期間的種類不在清單：last'],
        [
          '{"range":{"span":{"since":"2026-02-01","until":"2026-01-01"}}}',
          '期間的起點不能晚於終點',
        ],
        ['{"by":"month"}', '分組的鍵必須是清單'],
        ['{"by":["every"]}', '分組的鍵不在清單：every'],
        ['{"by":["color"]}', '分組的鍵不在清單：color'],
        ['{"by":[{"level":1,"node":1}]}', '分組的鍵不在清單：{"level":1,"node":1}'],
        ['{"by":[{"every":{"rrule":"FREQ=DAILY"}}]}', 'every 要有 rrule 與 since'],
      ]
      for (const [json, want] of cases) {
        const lens = odd(JSON.stringify({ ...lensOf({}), ...JSON.parse(json) }))
        expect([json, paramsOf(lens).problems.map(say)]).toEqual([json, [want]])
      }
    })
  })

  describe('pointsOf', () => {
    it('單位、篩選、來源、期間與算式 → 指到的東西、取用或比對', () => {
      const lens = lensOf({
        from: 'base',
        range: { after: { lens: 'check', n: 30, unit: 'day' } },
        take: 'result("nw") + asif(1, "2026-01-01", "USD")',
        where: {
          all: [{ under: ['bank'] }, { units: ['ACME'] }, { lenses: ['seen'] }, { tags: ['旅行'] }],
        },
      })
      expect(pointsOf(lens)).toEqual([
        { how: 'take', id: 'TWD', what: 'unit' },
        { how: 'take', id: 'base', what: 'lens' },
        { how: 'match', id: 'bank', what: 'node' },
        { how: 'match', id: 'ACME', what: 'unit' },
        { how: 'match', id: 'seen', what: 'lens' },
        { how: 'match', id: '旅行', what: 'tag' },
        { how: 'take', id: 'check', what: 'lens' },
        { how: 'take', id: 'nw', what: 'lens' },
        { how: 'take', id: 'USD', what: 'unit' },
      ])
    })

    it('還沒給的參數與空的字 → 不算指到', () => {
      expect(pointsOf(lensOf({ where: { under: ['$node', ''] } }))).toEqual([
        { how: 'take', id: 'TWD', what: 'unit' },
      ])
    })
  })

  describe('readsOf', () => {
    it('from、result 與期間的 after → 讀的鏡頭，不重複', () => {
      const lens = lensOf({
        from: 'base',
        range: { after: { lens: 'check', n: 30, unit: 'day' } },
        take: { a: 'result("nw")', b: 'result("nw") * 2' },
        where: { lenses: ['seen'] },
      })
      expect(readsOf(lens)).toEqual(['base', 'check', 'nw'])
    })
  })

  describe('refsOf', () => {
    it('算式裡的 result 與 aim → 指名的鏡頭，from 與 after 不算', () => {
      const lens = lensOf({
        from: 'base',
        range: { after: { lens: 'check', n: 30, unit: 'day' } },
        take: { a: 'result("nw")', b: 'result("out") / aim("plan")' },
        test: [['result("nw") > 0', 'good']],
      })
      expect(refsOf(lens)).toEqual(['nw', 'out', 'plan'])
    })
  })

  describe('checkLens', () => {
    it('鏡頭的鍵、篩選的鍵、期間的種類、分組的鍵與合計的函式 → 和清單上的相同，每一個都通過檢查', () => {
      const lists = examples.lists3
      expect([
        LENS_KEYS,
        Object.keys(SPEC.where),
        Object.keys(SPEC.range),
        BY_KEYS,
        AGG_NAMES,
      ]).toEqual([lists.keys, lists.where, lists.range, lists.by, lists.agg])
      expect(
        checkLens(odd(JSON.stringify({ ...lensOf({}), aim: 1, show: 'number', test: [] }))),
      ).toEqual([])
    })

    it('例子的鏡頭與補測的鏡頭 → 欄位與名稱都通過檢查', () => {
      for (const x of [...X.lenses, ...X.extra]) {
        const lens = odd(JSON.stringify(x.lens))
        expect([lens.id, checkLens(lens)]).toEqual([lens.id, []])
      }
    })

    it('小帳本的例子的鏡頭、使用者的鏡頭與另外看的鏡頭 → 通過檢查，寫了多個分段的鍵的除外', () => {
      for (const lens of [...EXAMPLE_LENSES, ...USER_LENSES, ...EXTRA_LENSES]) {
        const want = lens.id === 'z_everyday' ? ['分段的鍵只能有一個'] : []
        expect([lens.id, checkLens(lens).map(say)]).toEqual([lens.id, want])
      }
    })

    it('清單以外的欄位與篩選的鍵、沒有括號的函式與不在清單的名稱 → 每一個都指出來', () => {
      expect(checkLens(BAD_LENS).map(say)).toEqual([
        '不能有這個欄位：foo',
        '篩選的鍵不在清單：memo',
        '名稱不在清單：worth，位置 14',
        '名稱不在清單：bogus，位置 22',
      ])
    })

    it('分段的鍵寫了多個 → 交回問題', () => {
      for (const a of CUTS)
        for (const c of CUTS) {
          if (a === c) continue
          expect(checkLens(lensOf({ by: [a, c] })).map(say)).toContain('分段的鍵只能有一個')
        }
    })

    it('期間裡寫 every → 期間的種類不在清單', () => {
      const lens = odd(JSON.stringify({ ...lensOf({}), range: { every: EVERY[0] } }))
      expect(checkLens(lens).map(say)).toContain('期間的種類不在清單：every')
    })

    it('result 讀的鏡頭的值相除 → 通過檢查', () => {
      expect(checkLens(lensOf({ take: 'result("nw") / result("out")' }))).toEqual([])
    })

    it('Object.prototype 上的名字當成函式或名稱 → 名稱不在清單', () => {
      for (const n of PROTO) {
        expect(firstProblem(lensOf({ take: `${n}(1)` }))).toBe(`名稱不在清單：${n}，位置 0`)
        expect(firstProblem(lensOf({ take: n }))).toBe(`名稱不在清單：${n}，位置 0`)
      }
    })

    it('參數個數不符與用在別的地方的函式 → 算式的檢查交出的問題', () => {
      const then = (f: string): Lens => lensOf({ take: { w: 'worth()' }, then: [{ x: f }] })
      expect(firstProblem(lensOf({ take: 'pow(2)' }))).toBe('pow 的參數個數不符：pow(底、次方)')
      expect(firstProblem(then('sum(w)'))).toBe('合計只能用在 take 與 test：sum')
      expect(firstProblem(then('pow(w, 0.5)'))).toBe('通過')
      expect(firstProblem(lensOf({ take: '1 +' }))).toBe('無法解析算式，提早結束：1 +')
    })

    it('then 用後面才有的欄、test 用每一欄與 value → 照位置判斷', () => {
      const lens = lensOf({
        take: { a: 'sum(amount)' },
        test: [['a > b and value > 0 and amount > aim', 'good']],
        then: [{ b: 'a + c' }, { c: 'b * 2' }],
      })
      expect(checkLens(lens).map(say)).toEqual(['名稱不在清單：c，位置 4'])
    })

    it('參數的寫法不對 → 寫出位置、種類與寫的值', () => {
      const lens = odd(
        JSON.stringify({
          ...lensOf({}),
          by: [{ every: { rrule: 'FREQ=HOURLY', since: '2026-02-30' } }],
          range: { last: { n: 0, unit: 'hour' } },
          where: { all: [{ held: 'yes' }, { kinds: ['spend'] }, { text: [''] }] },
        }),
      )
      expect(checkLens(lens).map(say)).toEqual([
        '篩選的 held 必須是是或否："yes"',
        '篩選的 kinds 必須是種類 inflow、outflow、transfer、exchange、regroup 的其中一個："spend"',
        '篩選的 text 必須是有字的字串：""',
        '期間的 last 的 n 必須是介於 1 到 9999 的整數：0',
        '期間的 last 的 unit 必須是粒度 day、week、month、year 的其中一個："hour"',
        '分組的 every 的 rrule 必須是以日、週、月、年為單位的週期："FREQ=HOURLY"',
        '分組的 every 的 since 必須是日期："2026-02-30"',
      ])
    })

    it('沒有填寫的參數 → 寫出沒有填寫', () => {
      const lens = odd(JSON.stringify({ ...lensOf({}), range: { last: { unit: 'day' } } }))
      expect(checkLens(lens).map(say)).toEqual([
        '期間的 last 的 n 必須是介於 1 到 9999 的整數：沒有填寫',
      ])
    })

    it('欄位的寫法不對 → 每一個欄位各指出來', () => {
      const lens = odd(
        JSON.stringify({
          aim: 'x',
          from: ['lines', 'a', 'b'],
          id: 'c',
          in: 'TWD',
          name: 'c',
          show: '',
          take: [],
          test: [['1']],
          then: [{}],
        }),
      )
      expect(checkLens(lens).map(say)).toEqual([
        'from 寫鏡頭的識別時只能寫一個',
        'take 必須是一句算式，或名稱對算式',
        'then 必須是名稱對算式的清單',
        'test 必須是 [條件, 等級] 的清單',
        'aim 必須是數字，或對照表',
        'show 必須是有字的字串',
        '等級不在清單：undefined',
      ])
      expect(
        checkLens(odd('{"id":"c","name":"c","in":"TWD","from":[],"take":"1"}')).map(say),
      ).toEqual(['from 必須是來源的名稱或鏡頭的識別'])
    })

    it('等級不在清單 → 交回問題，neutral 在清單裡', () => {
      const lens = odd(
        JSON.stringify(lensOf({ test: [['1', 'neutral']] })).replace('neutral', 'bad'),
      )
      expect(checkLens(lens).map(say)).toEqual(['等級不在清單：bad'])
      expect(checkLens(lensOf({ test: [['1', 'neutral']] }))).toEqual([])
    })
  })

  describe('cyclesOf', () => {
    it('互相讀的鏡頭 → 每一個都指出來', () => {
      const loop = [
        lensOf({ id: 'x', take: 'result("y")' }),
        lensOf({ id: 'y', take: 'result("x")' }),
      ]
      expect(cyclesOf(BOOK, loop).map(say)).toEqual(['鏡頭讀取了自己：x', '鏡頭讀取了自己：y'])
    })

    it('讀別的鏡頭的結果時挑到自己或互相挑到 → 指出來，例子的鏡頭都沒有被指出', () => {
      const loops: Lens[] = [
        lensOf({ from: 'results', id: 'loopSelf', show: 'loop', where: { shows: ['loop'] } }),
        lensOf({ from: 'results', id: 'loopA', show: 'number', where: { lenses: ['loopB'] } }),
        lensOf({ from: 'results', id: 'loopB', show: 'number', where: { lenses: ['loopA'] } }),
      ]
      expect(cyclesOf(BOOK, [...EXAMPLE_LENSES, ...USER_LENSES, ...loops]).map(say)).toEqual([
        '鏡頭讀取了自己：loopSelf',
        '鏡頭讀取了自己：loopA',
        '鏡頭讀取了自己：loopB',
      ])
    })

    it('沿用一個來源是 results 的鏡頭 → 兩邊的篩選都成立的才算讀到', () => {
      const base = lensOf({ from: 'results', id: 'base', where: { shows: ['goal'] } })
      const reader = lensOf({
        from: 'base',
        id: 'reader',
        show: 'task',
        where: { shows: ['task'] },
      })
      expect(cyclesOf(BOOK, [base, reader])).toEqual([])
      const picked = lensOf({
        from: 'base',
        id: 'picked',
        show: 'goal',
        where: { lenses: ['picked'] },
      })
      expect(cyclesOf(BOOK, [base, picked]).map(say)).toEqual([
        '鏡頭讀取了自己：base',
        '鏡頭讀取了自己：picked',
      ])
    })

    it('只看指定的鏡頭 → 其餘的不指出', () => {
      const loop = [
        lensOf({ id: 'x', take: 'result("y")' }),
        lensOf({ id: 'y', take: 'result("x")' }),
      ]
      expect(cyclesOf(BOOK, loop, loop.slice(1)).map(say)).toEqual(['鏡頭讀取了自己：y'])
    })
  })

  describe('hasParams', () => {
    it('任何一層有 $ 開頭的字 → 有參數', () => {
      expect(hasParams(EXAMPLE_LENSES.find((l) => l.id === 'ledgerView'))).toBe(true)
      expect(hasParams({ a: [{ b: '$x' }] })).toBe(true)
      expect(hasParams(EXAMPLE_LENSES.find((l) => l.id === 'netWorth'))).toBe(false)
    })
  })

  describe('isSystemLens', () => {
    it('以 @ 開頭的識別 → 系統鏡頭；自己的識別 → 自己的鏡頭', () => {
      expect(['@net_worth', 'out', 'a@b'].map(isSystemLens)).toEqual([true, false, false])
    })
  })

  describe('withParams', () => {
    it('$ 開頭的字 → 換成參數裡同名的值，其餘照舊', () => {
      const lens = lensOf({
        aim: '$aim',
        where: { all: [{ under: ['$node'] }, { held: '$held' }] },
      })
      expect(withParams(lens, { aim: 100, held: true, node: 'bank' })).toEqual({
        ...lens,
        aim: 100,
        where: { all: [{ under: ['bank'] }, { held: true }] },
      })
    })

    it('代進去之後 take 換成別的形狀 → 原來的鏡頭', () => {
      const lens = odd(JSON.stringify({ ...lensOf({}), take: '$f' }))
      expect(withParams(lens, { f: 5 })).toBe(lens)
      expect(withParams(lens, { f: 'count()' }).take).toBe('count()')
    })

    it('參數裡沒有那一個名稱 → 拋出錯誤', () => {
      const lens = lensOf({ where: { under: ['$node'] } })
      expect(() => withParams(lens, { constructor: 'x' })).toThrow(MessageError)
      expect(() => withParams(lens, {})).toThrow(
        expect.objectContaining({
          detail: { key: 'problems.paramMissing', params: { name: '$node' } },
        }),
      )
    })
  })
})
