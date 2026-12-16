/** browser.ts 的測試：最新的一份照記號寫入，記號不符時寫不進去；備份留得下、列得出來、刪得掉，超過上限時最舊的刪掉，識別讀得出留下的那一刻 */

import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BACKUP_LIMIT } from '@/constants/storage'

import { browserSpace } from '../browser'
import { backupAt } from '../shared'

describe('browser.ts', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  describe('browserSpace', () => {
    it('最新的一份 → 還沒有時是沒有；帶著讀到的記號寫得進去，舊的記號寫不進去', async () => {
      const space = browserSpace()
      const empty = await space.read()
      const first = await space.write('a', null)
      const stale = await space.write('b', null)
      const second = await space.write('c', first?.tag ?? null)
      expect([empty, stale, (await space.read())?.body, second?.tag === first?.tag]).toEqual([
        undefined,
        undefined,
        'c',
        false,
      ])
    })

    it('備份 → 留下、照留的先後列出、刪掉一份；沒有那一份時刪不掉；超過上限時刪掉最舊的；識別寫著留下的那一刻', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      const space = browserSpace()
      const ids: string[] = []
      for (let i = 0; i <= BACKUP_LIMIT; i++) {
        vi.setSystemTime(Date.UTC(2026, 11, 14, 3, 0, i))
        ids.push(await space.keep(`k${i}`))
      }
      const listed = await space.list()
      const dropped = await space.drop(ids.at(-1) ?? '')
      const again = await space.drop(ids.at(-1) ?? '')
      expect([
        listed.length,
        listed[0]?.body,
        listed.at(-1)?.body,
        dropped,
        again,
        (await space.list()).length,
      ]).toEqual([BACKUP_LIMIT, 'k1', `k${BACKUP_LIMIT}`, true, false, BACKUP_LIMIT - 1])
      expect(backupAt(ids[0] ?? '')).toBe('2026-12-14T03:00:00.000Z')
    })
  })
})
