/** host.ts 的測試：模擬的儲存空間放虛構的帳本，打開時採用它，寫入之後同步，記的是 AI 代理；儲存空間是空的時上傳一本新的帳；其他裝置改了時採用它，兩邊都修改了時採用其他裝置的版本、自己的那一份存成備份；讀不到儲存空間或最新檔讀不出來時起不來 */

import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { Ledger } from '@/types/ledger'

import { say } from '@/__fixtures__/say'
import { lensLedger } from '@/__fixtures__/smallLedger'
import { type SimulatedSpace, spaceOf } from '@/__fixtures__/space'
import { fileOf, readFile } from '@/utils/file/saveFile'
import { message, MessageError } from '@/utils/ledger/message'

import { hostOf } from '../host'

/** AI 代理記一筆的寫入 */
const WRITE: AppEvent = {
  action: {
    body: {
      at: '2026-12-07T01:00:00.000Z',
      lines: [{ amount: 100, from: 'opening', to: 'bankA', unit: 'TWD' }],
      note: '代記',
    },
    kind: 'entry',
    write: 'add',
  },
  type: 'write',
}

/** 這一刻：虛構的帳本的今天的當地中午 */
const CLOCK = (): Date => new Date('2026-12-07T04:00:00.000Z')

/**
 * 其他裝置寫進儲存空間的帳本：虛構的帳本多一筆備註是那一句的交易。
 * @param space 儲存空間
 * @param note 多的那一筆的備註
 */
async function phoneWrites(space: SimulatedSpace, note: string): Promise<void> {
  const ledger = lensLedger()
  ledger.entries.push({
    at: '2026-12-07T02:00:00.000Z',
    id: note,
    lines: [{ amount: 50, from: 'cashTWD', to: 'food', unit: 'TWD' }],
    note,
  })
  await space.write(JSON.stringify(fileOf(ledger, {}, [], '手機')), space.peek()?.tag ?? null)
}

/**
 * 儲存空間的最新檔的帳本與寫它的裝置。
 * @param space 儲存空間
 * @returns 帳本與裝置，讀不出來時是沒有
 */
function headOf(space: SimulatedSpace): { ledger: Ledger; device?: string } | undefined {
  const head = space.peek()
  const read = head ? readFile(head.body) : undefined
  return read && 'file' in read ? read.file : undefined
}

describe('host.ts', () => {
  describe('hostOf', () => {
    it('儲存空間有虛構的帳本 → 打開時採用它；寫入之後同步，最新檔含新的那一筆，記的是 AI 代理', async () => {
      const space = spaceOf({}, () => 0.5)
      await space.write(JSON.stringify(fileOf(lensLedger())), null)
      const app = await hostOf(space, { clock: CLOCK, locale: 'zh-TW' })
      const before = app.view()?.env.ledger.entries.length
      await app.send(WRITE, 'agent')
      expect([
        before,
        headOf(space)?.ledger.entries.at(-1)?.note,
        headOf(space)?.device,
        app.view()?.toast?.name,
      ]).toEqual([32, '代記', 'AI 代理', '上傳到儲存的地方了'])
    })

    it('儲存空間是空的 → 打開時上傳一本新的帳；再打開時已經是最新的，照常起來', async () => {
      const space = spaceOf({}, () => 0.5)
      const app = await hostOf(space, { clock: CLOCK, locale: 'zh-TW' })
      const again = await hostOf(space, { clock: CLOCK, locale: 'zh-TW' })
      expect([
        headOf(space)?.ledger,
        headOf(space)?.ledger.unit,
        again.view()?.env.ledger,
        again.view()?.toast?.name,
      ]).toEqual([app.view()?.env.ledger, 'TWD', app.view()?.env.ledger, '已經是最新的'])
    })

    it('其他裝置改了 → 下一次同步採用它；兩邊都修改了 → 採用其他裝置的版本，自己的那一份存成備份', async () => {
      const space = spaceOf({}, () => 0.5)
      await space.write(JSON.stringify(fileOf(lensLedger())), null)
      const app = await hostOf(space, { clock: CLOCK, locale: 'zh-TW' })
      await phoneWrites(space, '早餐')
      await app.send({ type: 'sync' }, 'agent')
      const adopted = app.view()?.env.ledger.entries.at(-1)?.note
      await phoneWrites(space, '午餐')
      await app.send(WRITE, 'agent')
      const notes = app.view()?.env.ledger.entries.map((e) => e.note)
      expect([
        adopted,
        notes?.includes('午餐'),
        notes?.includes('代記'),
        space.kept.at(-1)?.includes('代記'),
        app.view()?.toast?.name,
      ]).toEqual(['早餐', true, false, true, '採用了其他裝置的版本'])
    })

    it('讀不到儲存空間、最新檔讀不出來 → 起不來，拋出應用程式說的話', async () => {
      const unreachable = {
        ...spaceOf(),
        read: async () => {
          throw new MessageError(message('file.stores.unreachable', { status: 401 }))
        },
      }
      const broken = spaceOf()
      await broken.write('{', null)
      await expect(hostOf(unreachable, { clock: CLOCK, locale: 'zh-TW' })).rejects.toThrow('401')
      await expect(hostOf(broken, { clock: CLOCK, locale: 'zh-TW' })).rejects.toThrow(
        say(message('file.unreadable')),
      )
    })
  })
})
