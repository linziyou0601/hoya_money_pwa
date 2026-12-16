/** ledger.ts 的測試：上限以內的整數與倍精度的浮點數一對一 */

import { describe, expect, it } from 'vitest'

import { MAX_DECIMALS, MINOR_LIMIT } from '../ledger'

describe('ledger.ts', () => {
  it('最小單位的上限 → 在安全的整數以內，加一仍然精確', () => {
    expect(MINOR_LIMIT).toBeLessThan(Number.MAX_SAFE_INTEGER)
    expect(MINOR_LIMIT + 1 - MINOR_LIMIT).toBe(1)
  })

  it('小數位數的上限 → 10 的那麼多次方在最小單位的上限以內', () => {
    expect(10 ** MAX_DECIMALS).toBeLessThanOrEqual(MINOR_LIMIT)
  })
})
