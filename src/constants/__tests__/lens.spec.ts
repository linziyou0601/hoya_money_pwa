/** lens.ts 的測試：鏡頭的寫法的清單彼此一致，參數的種類和算式的函式對得上 */

import { describe, expect, it } from 'vitest'

import { SIGNATURES } from '../formula'
import {
  AGG_NAMES,
  BUDGET_TEST,
  BY_KEYS,
  BY_NAMES,
  CUT_KEYS,
  GRAINS,
  LENS_KEYS,
  LINE_KINDS,
  SEVERITY,
  SOURCES,
  SPEC,
  WHERES,
} from '../lens'

/** 參數的種類：每一種有一個檢查的寫法 */
const PARAM_KINDS = [
  'int',
  'num',
  'bool',
  'text',
  'day',
  'grain',
  'kind',
  'rrule',
  'show',
  'node',
  'unit',
  'rule',
  'tag',
  'lensIn',
  'lens',
  'unitOf',
]

describe('lens.ts', () => {
  it('每一份清單 → 沒有重複的項目', () => {
    for (const list of [
      LENS_KEYS,
      SOURCES,
      GRAINS,
      LINE_KINDS,
      CUT_KEYS,
      SEVERITY,
      AGG_NAMES,
      Object.keys(SPEC.where),
      Object.keys(SPEC.range),
      BY_KEYS,
    ]) {
      expect(new Set(list).size).toBe(list.length)
    }
  })

  it('鏡頭的鍵 → 不含識別、名稱與徽章，它們不由規格的清單檢查', () => {
    expect(LENS_KEYS).not.toContain('id')
    expect(LENS_KEYS).not.toContain('name')
    expect(LENS_KEYS).not.toContain('badge')
    expect(LENS_KEYS).toContain('take')
  })

  it('日曆的粒度 → 由小到大，從日開始', () => {
    expect(GRAINS).toEqual(['day', 'week', 'month', 'year'])
  })

  it('分段的鍵 → 是日曆的粒度加上 every 與 entry，且都是分組的鍵', () => {
    expect(CUT_KEYS).toEqual([...GRAINS, 'every', 'entry'])
    for (const key of CUT_KEYS) expect(BY_KEYS).toContain(key)
  })

  it('等級 → 由重到輕，不含 neutral', () => {
    expect(SEVERITY[0]).toBe('critical')
    expect(SEVERITY.at(-1)).toBe('good')
    expect(SEVERITY).not.toContain('neutral')
  })

  it('預算的判定 → 等級由重到輕，最後一條一律成立', () => {
    const levels = BUDGET_TEST.map(([, level]) => level)
    expect(levels).toEqual(SEVERITY.filter((level) => levels.includes(level)))
    expect(BUDGET_TEST.at(-1)?.[0]).toBe('1')
  })

  it('共用的篩選 → 每一種的內容照它的名稱，每一次呼叫交出新的物件', () => {
    expect(Object.fromEntries(Object.entries(WHERES).map(([key, make]) => [key, make()]))).toEqual({
      exchange: { all: [{ held: true }, { kinds: ['exchange'] }] },
      flow: { all: [{ held: true }, { kinds: ['inflow', 'outflow'] }] },
      held: { held: true },
      income: { all: [{ held: false }, { kinds: ['inflow'] }] },
      pnl: { all: [{ held: false }, { kinds: ['inflow', 'outflow'] }] },
      spend: { all: [{ held: false }, { kinds: ['outflow'] }] },
    })
    for (const make of Object.values(WHERES)) expect(make()).not.toBe(make())
  })

  it('合計的函式 → 每一個都有參數的種類', () => {
    for (const name of AGG_NAMES) expect(SIGNATURES).toHaveProperty(name)
  })

  it('分組的鍵 → 由規格的表推出，順序相同', () => {
    expect(BY_KEYS).toEqual(Object.keys(SPEC.by))
  })

  it('分組的名稱 → 加上 every 等於規格裡分組的每一個鍵', () => {
    expect([...BY_NAMES, 'every'].sort()).toEqual([...BY_KEYS].sort())
  })

  it('篩選的鍵 → 不含 all、any、not，它們只組合別的鍵', () => {
    for (const key of ['all', 'any', 'not']) expect(Object.keys(SPEC.where)).not.toContain(key)
    expect(Object.keys(SPEC.where)).toContain('under')
  })

  it('每一個參數 → 種類是檢查的寫法有的', () => {
    const kinds = [
      ...Object.values(SPEC.where).flat(),
      ...Object.values(SPEC.range).flatMap((x) => Object.values(x)),
      ...Object.values(SPEC.by).flatMap((x) =>
        typeof x === 'string' ? [x] : x === null ? [] : Object.values(x),
      ),
      ...Object.values(SPEC.call).flatMap((x) => x.map(([, kind]) => kind)),
    ]
    expect(kinds.length).toBeGreaterThan(0)
    for (const kind of kinds) expect(PARAM_KINDS).toContain(kind)
  })

  it('算式裡指名的參數 → 函式存在，第幾個參數在它的參數以內', () => {
    for (const [name, points] of Object.entries(SPEC.call)) {
      const signature = SIGNATURES[name]
      expect(signature).toBeDefined()
      for (const [at] of points) expect(at).toBeLessThan(signature?.length ?? 0)
    }
  })

  it('指到別的東西的算式參數 → 函式的那個參數是字串或單位的字串', () => {
    expect(SIGNATURES.result?.[0]).toBe('s')
    expect(SIGNATURES.aim?.[0]).toBe('s')
    expect(SIGNATURES.asif?.[2]).toBe('s')
  })
})
