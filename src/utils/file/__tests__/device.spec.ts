/** device.ts 的測試：裝置存下來的樣子、還沒同步的修改、寫入、存下來再讀回來、備份與還原、備份的列出與刪除 */

import { describe, expect, it } from 'vitest'

import type { StorageSpace } from '@/types/file'

import examples from '@/__fixtures__/examples.json'
import { say } from '@/__fixtures__/say'
import { type SimulatedSpace, spaceOf } from '@/__fixtures__/space'
import { entryOf, opened, wentOf, writeOk } from '@/__fixtures__/syncPlay'
import { WRITE_LEDGER } from '@/__fixtures__/writeLedger'
import { add, update } from '@/utils/write/write'

import { backup, deviceFrom, deviceOf, isDirty, restore, storedOf, write } from '../device'
import { hashOf, stable } from '../hash'
import { fileOf } from '../saveFile'
import { syncNow } from '../sync'

/** 保存與同步的例子 */
const X = examples.examples6

/** 起點的帳本：規則的例子加上寫入的例子的單位與鏡頭 */
const GENESIS = WRITE_LEDGER

/** 兩台裝置的名稱 */
const [PHONE = '', DESK = ''] = X.devices

/**
 * 最新檔是起點的帳本的儲存空間。
 * @returns 儲存空間
 */
async function spaceWithGenesis(): Promise<SimulatedSpace> {
  const space = spaceOf()
  await space.write(JSON.stringify(fileOf(GENESIS)), null)
  return space
}

describe('device.ts', () => {
  describe('deviceOf', () => {
    it('剛建立的裝置 → 沒有還沒同步的，檔案記著裝置的名稱，記下來的市場是空的', () => {
      const device = deviceOf(PHONE, GENESIS)
      expect([isDirty(device), device.file.device, device.file.market]).toEqual([false, PHONE, []])
    })
  })

  describe('isDirty', () => {
    it('記了一筆 → 存的雜湊沒有動，和現在的不同，所以有還沒同步的', () => {
      const device = deviceOf(PHONE, GENESIS)
      writeOk(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐', 120)))
      expect([storedOf(device).synced === hashOf(GENESIS, {}), isDirty(device)]).toEqual([
        true,
        true,
      ])
    })

    it('只修改科目的順序 → 本機有改：手機上傳、電腦採用遠端，電腦的那一個科目帶著同一個 rank，檔案讀得出來', async () => {
      const space = await spaceWithGenesis()
      const phone = deviceOf(PHONE, GENESIS)
      const desk = deviceOf(DESK, GENESIS)
      const node = GENESIS.nodes.find((n) => n.up)
      writeOk(phone, update(phone.file.ledger, 'node', { ...node, rank: 2.5 }))
      const dirty = isDirty(phone)
      const went = [await syncNow(phone, space), await syncNow(desk, space)].map(wentOf)
      const rank = desk.file.ledger.nodes.find((n) => n.id === node?.id)?.rank
      expect([dirty, ...went, rank, opened(space.peek()?.body).format]).toEqual([
        true,
        '上傳',
        '採用遠端',
        2.5,
        1,
      ])
    })

    it('只換掉記下來的市場 → 沒有還沒同步的修改', () => {
      const device = deviceOf(PHONE, GENESIS)
      const market = [
        { market: 'fiat', quote: { market: 'fiat', symbol: 'TWD' }, symbol: 'USD', values: [] },
      ]
      device.file = { ...device.file, market }
      expect(isDirty(device)).toBe(false)
    })
  })

  describe('write', () => {
    it('寫入成功並交進狀態 → 帳本與狀態一起換掉，交回同一個結果', () => {
      const device = deviceOf(PHONE, GENESIS)
      const result = add(device.file.ledger, 'entry', entryOf('m1', '午餐'))
      const state = { era: ['甲'] }
      expect(write(device, result, state)).toBe(result)
      expect([
        'ledger' in result && device.file.ledger === result.ledger,
        device.file.state,
      ]).toEqual([true, state])
    })

    it('寫入有問題 → 裝置的檔案不動', () => {
      const device = deviceOf(PHONE, GENESIS)
      const before = device.file
      write(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐', 0.5)), { era: ['甲'] })
      expect(device.file).toBe(before)
    })
  })

  describe('storedOf', () => {
    it('剛同步完的裝置存下來 → 帳本的檔案與上一次同步時的雜湊，格式是 1，沒有還沒同步的', () => {
      const device = deviceOf(PHONE, GENESIS)
      const stored = storedOf(device)
      expect([Object.keys(stored), stored.file.format, isDirty(device)]).toEqual([
        X.local.keys,
        1,
        false,
      ])
    })

    it('存下來之後再記一筆 → 存下來的那一份不動', () => {
      const device = deviceOf(PHONE, GENESIS)
      const stored = storedOf(device)
      writeOk(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐')))
      expect(stored.file.ledger).toBe(GENESIS)
    })
  })

  describe('deviceFrom', () => {
    it('記了一筆之後存下來再讀回來 → 帳本相同，仍然有還沒同步的；照常同步之後那一筆上傳', async () => {
      const space = await spaceWithGenesis()
      const device = deviceOf(PHONE, GENESIS)
      writeOk(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐', 120)))
      const back = deviceFrom(PHONE, structuredClone(storedOf(device)))
      if ('problem' in back) throw new Error(say(back.problem))
      const same = stable(back.file.ledger) === stable(device.file.ledger)
      const dirty = isDirty(back)
      const went = wentOf(await syncNow(back, space))
      const sent = opened(space.peek()?.body).ledger.entries.some((e) => e.id === 'm1')
      expect([same, dirty, went, sent, isDirty(back)]).toEqual([true, true, '上傳', true, false])
    })

    it('本機存的檔案的格式比應用程式新 → 交回問題，不讀取', () => {
      const device = deviceOf(PHONE, GENESIS)
      const newer = { ...storedOf(device).file, format: 2 }
      const back = deviceFrom(PHONE, { file: newer, synced: device.synced })
      expect('problem' in back && say(back.problem)).toBe(X.local.problem)
    })

    it('其他裝置寫的檔案 → 讀回來的裝置記著這一台的名稱', () => {
      const stored = { file: fileOf(GENESIS, {}, [], DESK), synced: hashOf(GENESIS, {}) }
      const back = deviceFrom(PHONE, stored)
      expect('file' in back && back.file.device).toBe(PHONE)
    })
  })

  describe('backup', () => {
    it('備份 → 記著本裝置的名稱，讀回來和本機相同', () => {
      const device = deviceOf(PHONE, GENESIS, { era: ['甲'] })
      const file = opened(backup(device))
      expect([file.device, stable(file.ledger), file.state]).toEqual([
        PHONE,
        stable(GENESIS),
        { era: ['甲'] },
      ])
    })

    it('儲存空間留下備份再刪除其中一份 → 留一份交回識別，列出照留的順序，刪除之後列不出、備份少一份，刪不存在的交回 false', async () => {
      const space = spaceOf({}, () => 0.5)
      const a = await space.keep('{"format":1}')
      const b = await space.keep('{"format":1,"x":2}')
      const listed = (await space.list()).map((x) => x.id)
      const dropped = await space.drop(a)
      const again = await space.drop(a)
      const left = (await space.list()).map((x) => x.id)
      expect([listed, dropped, left, space.kept.length, again]).toEqual([
        [a, b],
        true,
        [b],
        1,
        false,
      ])
    })
  })

  describe('restore', () => {
    it('還原一份備份 → 現在的這一份先存成備份，再整份換掉本機，名稱與上一次同步時的雜湊不動', async () => {
      const space = spaceOf()
      const device = deviceOf(PHONE, GENESIS)
      const text = backup(device)
      writeOk(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐')))
      const before = backup(device)
      const synced = device.synced
      await restore(device, text, space)
      expect([space.kept, stable(device.file.ledger), device.file.device, device.synced]).toEqual([
        [before],
        stable(GENESIS),
        PHONE,
        synced,
      ])
    })

    it('還原一份讀不出來的檔案 → 交回問題，裝置不動，不存備份', async () => {
      const space = spaceOf()
      const device = deviceOf(PHONE, GENESIS)
      const before = device.file
      const back = await restore(device, '{"format":1}', space)
      expect(['problem' in back && say(back.problem), device.file, space.kept]).toEqual([
        '無法讀取這個檔案',
        before,
        [],
      ])
    })

    it('還原一份格式比應用程式新的備份 → 交回問題，裝置不動，不存備份', async () => {
      const space = spaceOf()
      const device = deviceOf(PHONE, GENESIS)
      const before = device.file
      const text = JSON.stringify({ ...fileOf(GENESIS), format: 2 })
      const back = await restore(device, text, space)
      expect(['problem' in back && say(back.problem), device.file, space.kept]).toEqual([
        X.local.problem,
        before,
        [],
      ])
    })

    it('存備份的當中本機又記了一筆 → 再存一次，最後一份備份含有那一筆', async () => {
      const real = spaceOf()
      const device = deviceOf(PHONE, GENESIS)
      const text = backup(device)
      writeOk(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐')))
      let first = true
      const space: StorageSpace = {
        ...real,
        keep: async (body) => {
          if (first) writeOk(device, add(device.file.ledger, 'entry', entryOf('m2', '咖啡')))
          first = false
          return real.keep(body)
        },
      }
      await restore(device, text, space)
      const ids = real.kept.map((t) => opened(t).ledger.entries.some((e) => e.id === 'm2'))
      expect([ids, stable(device.file.ledger)]).toEqual([[false, true], stable(GENESIS)])
    })
  })
})
