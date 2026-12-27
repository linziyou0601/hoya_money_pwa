/** formula.ts 的測試：每一個函式的參數的種類，與語系裡的說明和參數的名稱對得上，四則的符號是全形 */

import { describe, expect, it } from 'vitest'

import { i18n, LOCALES } from '@/locales'

import { SERIES, SIGNATURES, SIGNS } from '../formula'

/**
 * 一個函式要有幾個參數的名稱：不含可以再接的那一個。
 * @param name 函式的名稱
 * @returns 參數的名稱的個數
 */
function namedParams(name: string): number {
  return (SIGNATURES[name] ?? []).filter((x) => x !== '+').length
}

describe('formula.ts', () => {
  it('每一個參數 → 種類是 n、s、w、d 其中一個，後面可以加 ?', () => {
    for (const kinds of Object.values(SIGNATURES)) {
      for (const kind of kinds) expect(kind).toMatch(/^(\+|[nswd]\??)$/)
    }
  })

  it('可以再接的標記 → 只在最後，前面有參數', () => {
    const open = Object.values(SIGNATURES).filter((kinds) => kinds.includes('+'))
    expect(open.length).toBeGreaterThan(0)
    for (const kinds of open) {
      expect(kinds.indexOf('+')).toBe(kinds.length - 1)
      expect(kinds.length).toBeGreaterThan(1)
    }
  })

  it('選填的參數 → 接在必填的後面', () => {
    for (const kinds of Object.values(SIGNATURES)) {
      const requiredAfterOptional = kinds.some(
        (kind, i) =>
          !kind.endsWith('?') && kind !== '+' && kinds.slice(0, i).some((x) => x.endsWith('?')),
      )
      expect(requiredAfterOptional).toBe(false)
    }
  })

  it('只用來指名的字串 → 只有 aim、asif 與 result 要', () => {
    const named = Object.entries(SIGNATURES)
      .filter(([, kinds]) => kinds.includes('s'))
      .map(([name]) => name)
    expect(named.sort()).toEqual(['aim', 'asif', 'result'])
  })

  it('每一個函式 → 每一個語系有說明，參數的名稱和參數的個數相同', () => {
    for (const locale of LOCALES) {
      for (const name of Object.keys(SIGNATURES)) {
        expect(i18n.global.te(`formula.${name}.says`, locale)).toBe(true)
        for (let i = 1; i <= namedParams(name); i++) {
          expect(i18n.global.te(`formula.${name}.param${i}`, locale)).toBe(true)
        }
        expect(i18n.global.te(`formula.${name}.param${namedParams(name) + 1}`, locale)).toBe(false)
      }
    }
  })

  it('序列的函式 → 都有參數的種類，不重複，第一個參數是數值', () => {
    expect(new Set(SERIES).size).toBe(SERIES.length)
    for (const name of SERIES) expect(SIGNATURES[name]?.[0]).toBe('n')
  })

  it('合計的函式 → 不在序列的函式裡', () => {
    for (const name of ['sum', 'quantity', 'count', 'entries', 'balance', 'worth', 'cost']) {
      expect(SERIES).not.toContain(name)
    }
  })

  it('四則的符號 → 半形的運算子各對到全形的乘、除、減、加', () => {
    const points = Object.entries(SIGNS).map(([key, sign]) => [key, sign.codePointAt(0)])
    expect(points).toEqual([
      ['*', 0xd7],
      ['+', 0xff0b],
      ['-', 0xff0d],
      ['/', 0xf7],
    ])
    expect(SIGNS['+'].normalize('NFKC')).toBe('+')
    expect(SIGNS['-'].normalize('NFKC')).toBe('-')
  })
})
