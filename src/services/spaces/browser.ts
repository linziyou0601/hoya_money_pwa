/** 這個瀏覽器的儲存空間：IndexedDB 的一個資料庫，最新的一份與每一份備份各一個 object store；還沒選儲存的地方時同步與備份存在這裡，備份的識別照字的順序排和留下的先後相同，超過上限時刪掉最舊的 */

import type { Backup, StorageHead, StorageSpace } from '@/types/file'

import { isRecord, isText } from '@/utils/ledger/value'

import { committed, done, openDatabase } from '../indexedDb'
import { backupId, overflowOf } from './shared'

/** 資料庫的名稱 */
const DATABASE = 'hoya-money-space'

/** 最新的一份的 object store */
const HEAD = 'head'

/** 每一份備份的 object store：鍵是備份的識別 */
const KEPT = 'kept'

/** 最新的一份的鍵 */
const LATEST = 'latest'

/**
 * 打開資料庫：第一次時建好最新的一份與備份的 object store。
 * @returns 資料庫
 */
function open(): Promise<IDBDatabase> {
  return openDatabase(DATABASE, [HEAD, KEPT])
}

/**
 * 讀回的最新的一份：內容與記號都是字。
 * @param value 讀回的值
 * @returns 是最新的一份時是 true
 */
function isHead(value: unknown): value is StorageHead {
  return isRecord(value) && isText(value.body) && isText(value.tag)
}

/**
 * 這個瀏覽器的儲存空間。
 * @returns 儲存空間：讀寫最新的一份，記號不符時寫不進去；留、列出與刪除備份，備份的識別寫著留下的那一刻
 */
export function browserSpace(): StorageSpace {
  return {
    drop: async (id) => {
      const batch = (await open()).transaction(KEPT, 'readwrite')
      const store = batch.objectStore(KEPT)
      const found = (await done(store.count(id))) > 0
      if (found) store.delete(id)
      await committed(batch)
      return found
    },
    keep: async (body) => {
      const batch = (await open()).transaction(KEPT, 'readwrite')
      const store = batch.objectStore(KEPT)
      const id = backupId()
      await done(store.add({ body }, id))

      // 超過上限時刪掉最舊的幾份
      const keys = await done(store.getAllKeys())
      for (const stale of overflowOf(keys.map(String))) store.delete(stale)
      await committed(batch)
      return id
    },
    list: async () => {
      const store = (await open()).transaction(KEPT).objectStore(KEPT)
      const [keys, values] = await Promise.all([done(store.getAllKeys()), done(store.getAll())])
      return keys.flatMap((key, i): Backup[] => {
        const value: unknown = values[i]
        return isRecord(value) && isText(value.body) ? [{ body: value.body, id: String(key) }] : []
      })
    },
    read: async () => {
      const value: unknown = await done(
        (await open()).transaction(HEAD).objectStore(HEAD).get(LATEST),
      )
      return isHead(value) ? value : undefined
    },
    write: async (body, expected) => {
      const batch = (await open()).transaction(HEAD, 'readwrite')
      const store = batch.objectStore(HEAD)
      const value: unknown = await done(store.get(LATEST))
      const current = isHead(value) ? value.tag : null
      if (current !== expected) return undefined
      const head: StorageHead = { body, tag: crypto.randomUUID() }
      store.put(head, LATEST)
      await committed(batch)
      return { tag: head.tag }
    },
  }
}
