/** indexedDb.ts 的測試：打開資料庫時建好每一個 object store，同一個資料庫只打開一次；請求完成時交出結果，一批讀寫寫完時完成，中止時交回錯誤；刪掉每一個資料庫之後再打開是空的 */

import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'

import { committed, done, dropAll, openDatabase } from '../indexedDb'

describe('indexedDb.ts', () => {
  describe('openDatabase', () => {
    it('第一次打開 → 建好每一個 object store；再打開同一個 → 同一次打開的結果', async () => {
      const first = openDatabase('hoya-test-open', ['a', 'b'])
      const database = await first
      expect([
        [...database.objectStoreNames],
        openDatabase('hoya-test-open', ['a']) === first,
      ]).toEqual([['a', 'b'], true])
    })
  })

  describe('done', () => {
    it('寫進去再讀 → 讀到寫的值；沒有那個鍵 → 沒有', async () => {
      const database = await openDatabase('hoya-test-done', ['s'])
      await done(database.transaction('s', 'readwrite').objectStore('s').put('v', 'k'))
      const store = database.transaction('s').objectStore('s')
      expect([await done(store.get('k')), await done(store.get('x'))]).toEqual(['v', undefined])
    })
  })

  describe('committed', () => {
    it('一批寫完 → 完成；中止 → 交回錯誤', async () => {
      const database = await openDatabase('hoya-test-commit', ['s'])
      const batch = database.transaction('s', 'readwrite')
      batch.objectStore('s').put('v', 'k')
      const aborted = database.transaction('s', 'readwrite')
      const failing = committed(aborted).then(
        () => 'complete',
        () => 'aborted',
      )
      aborted.abort()
      expect([await committed(batch), await failing]).toEqual([undefined, 'aborted'])
    })
  })

  describe('dropAll', () => {
    it('打開過的每一個資料庫都寫了一筆 → 刪掉之後沒有資料庫，再打開是新的一次、讀不到寫過的', async () => {
      const first = openDatabase('hoya-test-drop-a', ['s'])
      const second = await openDatabase('hoya-test-drop-b', ['s'])
      await done((await first).transaction('s', 'readwrite').objectStore('s').put('v', 'k'))
      await done(second.transaction('s', 'readwrite').objectStore('s').put('v', 'k'))
      await dropAll()
      const again = openDatabase('hoya-test-drop-a', ['s'])
      const read = await done((await again).transaction('s').objectStore('s').get('k'))
      const names = (await indexedDB.databases()).map((d) => d.name)
      expect([again === first, read, names]).toEqual([false, undefined, ['hoya-test-drop-a']])
    })
  })
})
