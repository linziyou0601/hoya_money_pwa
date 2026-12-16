/** write.ts 的測試：帳本的鍵、每一種東西的清單與欄位和型別一致，一週的七天與週期的頻率 */

import { describe, expect, it } from 'vitest'

import type { Badge, Entry, Ledger, LedgerNode, LedgerSettings, Line } from '@/types/ledger'
import type { Phase, PricingStep, Rule, Source, TemplateLine, Unit } from '@/types/ledger'
import type { Lens } from '@/types/lens'

import { FIELDS, KINDS, LEDGER_KEYS, REPEATS, SETTINGS, WEEK } from '../write'

/** 每一種東西的樣本：每一個欄位都有的，與只有必填欄位的；欄位少了或多了型別檢查就編譯不過 */
const SAMPLES = {
  badge: {
    full: {
      base: 'circle',
      main: 'ph:coins',
      hue: 'blue',
      secondary: 'red',
      trim: 'ring',
    } satisfies Required<Badge>,
    least: { main: 'ph:coins', hue: 'blue' } satisfies Badge,
  },
  entry: {
    full: { id: 'e', at: '', note: '', rule: 'r', lines: [] } satisfies Required<Entry>,
    least: { id: 'e', at: '', note: '', lines: [] } satisfies Entry,
  },
  ledger: {
    full: { unit: 'TWD', week: 'MO', level: 1 } satisfies Required<LedgerSettings>,
    least: { unit: 'TWD', week: 'MO', level: 1 } satisfies LedgerSettings,
  },
  lens: {
    full: {
      id: '@a',
      name: 'a',
      from: 'lines',
      where: {},
      range: { all: {} },
      in: 'TWD',
      by: [],
      take: 'sum(amount)',
      then: [],
      aim: 1,
      test: [],
      show: 'a',
      badge: { main: 'ph:coins', hue: 'blue' },
    } satisfies Required<Lens>,
    least: { id: '@a', name: 'a', in: 'TWD', take: 'sum(amount)' } satisfies Lens,
  },
  line: {
    full: {
      from: 'a',
      to: 'b',
      amount: 1,
      unit: 'TWD',
      toAmount: 1,
      toUnit: 'TWD',
      on: '2026-01-01',
      tags: [],
    } satisfies Required<Line>,
    least: { from: 'a', to: 'b', amount: 1, unit: 'TWD' } satisfies Line,
  },
  node: {
    full: {
      id: 'n',
      name: 'n',
      up: null,
      rank: 1,
      worth: 1,
      hidden: false,
      unit: 'TWD',
      note: '',
      badge: { main: 'ph:coins', hue: 'blue' },
    } satisfies Required<LedgerNode>,
    least: { id: 'n', name: 'n', up: null } satisfies LedgerNode,
  },
  phase: {
    full: {
      since: '2026-01-01',
      rrule: 'FREQ=MONTHLY',
      lines: [],
      vars: [],
      note: '',
    } satisfies Required<Phase>,
    least: { since: '2026-01-01', lines: [] } satisfies Phase,
  },
  pricing: {
    full: { since: '2026-01-01', value: 1, quote: 'TWD' } satisfies Required<PricingStep>,
    least: { value: 1, quote: 'TWD' } satisfies PricingStep,
  },
  rule: {
    full: {
      id: 'r',
      name: 'r',
      until: '2026-12-31',
      phases: [],
      badge: { main: 'ph:coins', hue: 'blue' },
    } satisfies Required<Rule>,
    least: { id: 'r', name: 'r', phases: [] } satisfies Rule,
  },
  source: {
    full: {
      key: 'k',
      on: true,
      rank: 1,
      url: '',
      markets: [{ key: 'jp', name: 'Tokyo', symbol: '[0-9]{4}' }],
    } satisfies Required<Source>,
    least: { key: 'k', on: true, rank: 1 } satisfies Source,
  },
  template: {
    full: {
      from: 'a',
      to: 'b',
      amount: 1,
      unit: 'TWD',
      tags: [],
      name: 'x',
    } satisfies Required<TemplateLine>,
    least: { from: 'a', to: 'b', amount: 1, unit: 'TWD' } satisfies TemplateLine,
  },
  unit: {
    full: {
      code: 'U',
      name: 'U',
      decimals: 0,
      market: 'fiat',
      symbol: 'U',
      pricing: [],
    } satisfies Required<Unit>,
    least: { code: 'U', name: 'U', decimals: 0 } satisfies Unit,
  },
}

/**
 * 一種東西的欄位。
 * @param shape 東西的名稱
 * @returns 欄位；名稱不在表裡時是空的
 */
function shapeFieldsOf(shape: string): string[] {
  return Object.entries(FIELDS).find(([name]) => name === shape)?.[1] ?? []
}

describe('write.ts', () => {
  it('帳本的鍵 → 和帳本的欄位相同，不重複', () => {
    const full: Required<Ledger> = {
      unit: 'TWD',
      week: 'MO',
      level: 1,
      nodes: [],
      units: [],
      sources: [],
      entries: [],
      rules: [],
      lenses: [],
    }
    expect([...LEDGER_KEYS].sort()).toEqual(Object.keys(full).sort())
    expect(new Set(LEDGER_KEYS).size).toBe(LEDGER_KEYS.length)
  })

  it('每一種東西的欄位 → 和型別的欄位相同，選填的結尾有 ?', () => {
    expect(Object.keys(FIELDS).sort()).toEqual(Object.keys(SAMPLES).sort())
    for (const [shape, sample] of Object.entries(SAMPLES)) {
      const required = new Set(Object.keys(sample.least))
      const expected = Object.keys(sample.full).map((k) => (required.has(k) ? k : `${k}?`))
      expect([...shapeFieldsOf(shape)].sort()).toEqual(expected.sort())
    }
  })

  it('每一種東西的清單 → 是帳本裡的清單，各不相同，不含設定', () => {
    const lists = Object.values(KINDS).map((x) => x.list)
    expect(new Set(lists).size).toBe(lists.length)
    for (const list of lists) {
      expect(LEDGER_KEYS).toContain(list)
      expect(SETTINGS).not.toContain(list)
    }
  })

  it('識別的欄位 → 是那一種東西的必填欄位', () => {
    for (const [kind, { key }] of Object.entries(KINDS)) {
      expect(shapeFieldsOf(kind)).toContain(key)
    }
  })

  it('設定 → 是帳本的欄位，和設定的欄位相同', () => {
    expect([...SETTINGS]).toEqual(FIELDS.ledger)
    for (const key of SETTINGS) expect(LEDGER_KEYS).toContain(key)
  })

  it('帳本的鍵 → 是設定加上每一種東西的清單', () => {
    const lists = Object.values(KINDS).map((x) => x.list)
    expect([...LEDGER_KEYS].sort()).toEqual([...SETTINGS, ...lists].sort())
  })

  it('一週的七天 → 不重複，由週一開始', () => {
    expect(new Set(WEEK).size).toBe(WEEK.length)
    expect(WEEK[0]).toBe('MO')
    expect(WEEK.at(-1)).toBe('SU')
  })

  it('週期的頻率 → 由短到長，不含不重複', () => {
    expect(REPEATS).toEqual(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'])
  })
})
