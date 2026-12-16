/** shared.ts 的測試：備份的識別照字的順序排和留下的先後相同、讀得回留下的那一刻，請求送不出去與回應不成功時拋出連不上，超過上限時交出最舊的幾份，位元組與字和 base64 來回相同 */

import { describe, expect, it } from 'vitest'

import { BACKUP_LIMIT } from '@/constants/storage'
import { MessageError } from '@/utils/ledger/message'

import {
  backupAt,
  backupId,
  fromBase64,
  offline,
  ok,
  overflowOf,
  textFromBase64,
  textToBase64,
  toBase64,
} from '../shared'

describe('shared.ts', () => {
  describe('backupId', () => {
    it('先後留下的備份 → 照字的順序排是留下的先後，只有英文、數字與 -', () => {
      const early = backupId(new Date('2026-12-14T03:00:00.000Z'))
      const late = backupId(new Date('2026-12-14T03:00:00.001Z'))
      expect([early < late, /^[\w-]+$/.test(early)]).toEqual([true, true])
    })
  })

  describe('backupAt', () => {
    it('backupId 寫的識別 → 讀回留下的那一刻；別的寫法 → 沒有', () => {
      const at = new Date('2026-12-14T03:04:05.678Z')
      expect([
        backupAt(backupId(at)),
        backupAt('42'),
        backupAt('2026-13-99T99-99-99-999Z-x'),
      ]).toEqual([at.toISOString(), undefined, undefined])
    })
  })

  describe('offline', () => {
    it('接在送不出去的請求後面 → 拋出連不上，請人檢查網路', async () => {
      const failed = await Promise.reject(new TypeError('Failed to fetch'))
        .catch(offline)
        .catch((e: unknown) => e)
      expect(failed instanceof MessageError ? failed.detail : failed).toEqual({
        key: 'file.stores.offline',
      })
    })
  })

  describe('ok', () => {
    it('成功的回應 → 原樣交回；不成功的回應 → 拋出連不上，帶著狀態碼', () => {
      const good = new Response('{}', { status: 200 })
      const bad = new Response('', { status: 503 })
      expect([
        ok(good) === good,
        (() => {
          try {
            return ok(bad)
          } catch (error) {
            return error instanceof MessageError ? error.detail : error
          }
        })(),
      ]).toEqual([true, { key: 'file.stores.unreachable', params: { status: 503 } }])
    })
  })

  describe('overflowOf', () => {
    it('沒有超過上限 → 空的；超過上限 → 最舊的那幾份', () => {
      const ids = Array.from(
        { length: BACKUP_LIMIT + 2 },
        (_, i) => `b${String(i).padStart(3, '0')}`,
      )
      expect([overflowOf(ids.slice(0, BACKUP_LIMIT)), overflowOf(ids)]).toEqual([
        [],
        ['b000', 'b001'],
      ])
    })
  })

  describe('toBase64', () => {
    it('位元組 → 標準的 base64', () => {
      expect(toBase64(new Uint8Array([104, 111, 121, 97]))).toBe('aG95YQ==')
    })
  })

  describe('fromBase64', () => {
    it('帶著換行的 base64 → 略過換行讀回位元組；很長的位元組來回相同', () => {
      const long = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256)
      expect([[...fromBase64('aG95\nYQ==')], fromBase64(toBase64(long))]).toEqual([
        [104, 111, 121, 97],
        long,
      ])
    })
  })

  describe('textToBase64', () => {
    it('中文的字 → 以 UTF-8 寫成 base64', () => {
      expect(textToBase64('帳本')).toBe('5biz5pys')
    })
  })

  describe('textFromBase64', () => {
    it('寫成 base64 的字 → 讀回相同的字', () => {
      expect(textFromBase64(textToBase64('記一筆 hoya'))).toBe('記一筆 hoya')
    })
  })
})
