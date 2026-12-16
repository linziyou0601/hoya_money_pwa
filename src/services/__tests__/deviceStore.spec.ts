/** deviceStore.ts 的測試：讀回的值照形狀整理成那一筆，按否的那一刻要是世界時間的寫法；存的值原樣讀得回來；沒有存過時是空的；存下的那一份與憑證讀得回來；形狀不對的憑證與通不過讀檔的檔案不留 */

import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { fileOf } from '@/utils/file/saveFile'

import { deviceRecordOf, loadDevice, readDevice, saveDevice } from '../deviceStore'

/** 本機的那一份 */
const COPY = { file: fileOf(lensLedger(), {}, [], '手機'), synced: 'abc' }

/**
 * 直接在那一筆寫進任何值：模擬存壞了的資料。
 * @param value 要寫進去的值
 */
async function putRaw(value: unknown): Promise<void> {
  await saveDevice({ secrets: {} })
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('hoya-money')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  await new Promise<void>((resolve, reject) => {
    const request = database
      .transaction('device', 'readwrite')
      .objectStore('device')
      .put(value, 'record')
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
  database.close()
}

describe('deviceStore.ts', () => {
  // 每一個測試之前那一筆寫回空的
  beforeEach(async () => {
    await saveDevice({ secrets: {} })
  })

  describe('deviceRecordOf', () => {
    it('任何值 → 那一筆：一段字讀成空的；本機的那一份、憑證與選的地方照形狀留下，形狀不對的選的地方不留', () => {
      const secrets = { drive: { token: 't', until: '2027-01-01', who: 'me' }, github: 'ghp_x' }
      const target = { key: 'github', url: 'me/data' }
      expect([
        deviceRecordOf('record'),
        deviceRecordOf({ copy: COPY, secrets: { ...secrets, bad: 42 }, target }),
        deviceRecordOf({ secrets: {}, target: { url: 'me/data' } }),
      ]).toEqual([{ secrets: {} }, { copy: COPY, secrets, target }, { secrets: {} }])
    })

    it('本裝置的名稱與同步的狀態 → 名稱是字時留下；走了哪一條與上次同步的那一刻照形狀留下，形狀不對的不留', () => {
      const last = '2026-12-14T04:00:00.000Z'
      expect([
        deviceRecordOf({ name: 'Mac 1A2B', secrets: {}, sync: { last, route: 'upload' } }),
        deviceRecordOf({ name: 42, secrets: {}, sync: { last: '2026-12-14', route: 'gone' } }),
        deviceRecordOf({ secrets: {}, sync: 'same' }),
      ]).toEqual([
        { name: 'Mac 1A2B', secrets: {}, sync: { last, route: 'upload' } },
        { secrets: {}, sync: {} },
        { secrets: {} },
      ])
    })

    it('備份的提醒按否的那一刻 → 世界時間的寫法時留下，其餘不留', () => {
      const declined = '2026-12-14T04:00:00.000Z'
      expect([
        deviceRecordOf({ declined, secrets: {} }),
        deviceRecordOf({ declined: '2026-12-14', secrets: {} }),
      ]).toEqual([{ declined, secrets: {} }, { secrets: {} }])
    })
  })

  describe('readDevice', () => {
    it('存了形狀不對的值 → 原樣讀回，不檢查形狀', async () => {
      const value = { copy: { file: { format: 1 }, synced: 'abc' }, secrets: { bad: 42 } }
      await putRaw(value)
      expect(await readDevice()).toEqual(value)
    })
  })

  describe('loadDevice', () => {
    it('沒有存過 → 沒有本機的那一份，憑證是空的', async () => {
      expect(await loadDevice()).toEqual({ secrets: {} })
    })

    it('形狀不對的憑證 → 不留；檔案通不過讀檔的檢查 → 沒有本機的那一份', async () => {
      await putRaw({
        copy: { file: { format: 1 }, synced: 'abc' },
        secrets: { bad: 42, github: 'ghp_x', half: { token: 't' } },
      })
      expect(await loadDevice()).toEqual({ secrets: { github: 'ghp_x' } })
    })
  })

  describe('saveDevice', () => {
    it('存下本機的那一份與憑證，OAuth2 有更新用的權杖、不知道登入的人 → 讀回來相同', async () => {
      const secrets = {
        drive: { token: 't', until: '2027-01-01', who: 'me' },
        github: 'ghp_x',
        'hoya:a.example': { refresh: 'r', token: 't', until: '2027-01-01', who: '' },
      }
      await saveDevice({ copy: COPY, secrets })
      expect(await loadDevice()).toEqual({ copy: COPY, secrets })
    })
  })
})
