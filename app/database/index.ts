import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import * as schema from './schemas'
import type { PgTransaction } from 'drizzle-orm/pg-core'

// 類型定義
type DrizzleDatabase = ReturnType<typeof drizzle>

// 全域資料庫實例
let db: DrizzleDatabase | null = null
let pglite: PGlite | null = null
let initPromise: Promise<DrizzleDatabase> | null = null

// 目前 DB 路徑（依使用者切換）
let currentDbPath: string | null = null
let currentUserKey: string | null = null

/**
 * 依據使用者 key 計算 DB 路徑
 * @param userKey 使用者 key
 * @returns DB 路徑
 */
function computeDatabasePath(userKey: string): string {
  const safeKey = userKey && userKey.trim() ? userKey.trim() : 'anon'
  return `idb://hoya-money-db:${safeKey}`
}

/**
 * 取得目前使用者 key
 * @returns 使用者 key
 */
export function getCurrentUserKey(): string {
  return currentUserKey ?? 'anon'
}

/**
 * 設定目前使用者的 DB 路徑
 * 若與現有不同，會關閉目前 DB，等待下次 getDatabase() 時重新初始化
 * @param userKey 使用者 key
 */
export function setDatabaseUserKey(userKey: string): void {
  const nextPath = computeDatabasePath(userKey)
  if (currentDbPath === nextPath) return

  currentUserKey = userKey
  currentDbPath = nextPath
  // 當切換使用者時，主動關閉既有連線，並重置初始化狀態
  if (pglite) {
    // 不 await，交由呼叫端在下一次 getDatabase() 重新建立
    // 但為了安全，還是同步重置狀態
    void pglite.close()
  }
  pglite = null
  db = null
  initPromise = null
}

/**
 * 初始化資料庫連接
 * 
 * @description 建立 PGlite 實例並初始化 Drizzle ORM
 * @returns Promise<DrizzleDatabase> 已初始化的資料庫實例
 * @throws {Error} 當資料庫初始化失敗時拋出錯誤
 * 
 * @example
 * ```typescript
 * try {
 *   const database = await initializeDatabase()
 *   console.log('資料庫初始化成功')
 * } catch (error) {
 *   console.error('資料庫初始化失敗:', error)
 * }
 * ```
 */
export async function initializeDatabase(): Promise<DrizzleDatabase> {
  if (db) return db

  try {
    // 在瀏覽器環境中使用 IndexedDB 持久化
    if (!currentDbPath) {
      // 預設匿名 DB
      currentDbPath = computeDatabasePath(currentUserKey ?? 'anon')
    }

    pglite = new PGlite(currentDbPath)

    // 等待 PGlite 初始化完成
    await pglite.waitReady

    // 建立 Drizzle ORM 實例
    db = drizzle(pglite, { schema })

    console.log('Database initialized successfully')
    return db
  } catch (error) {
    console.error('Failed to initialize database:', error)
    // 重置狀態以便重試
    pglite = null
    db = null
    initPromise = null
    throw error
  }
}

/**
 * 取得資料庫實例
 * 
 * @description 取得已初始化的資料庫實例，如果尚未初始化則自動初始化
 * @returns Promise<DrizzleDatabase> 資料庫實例
 * @throws {Error} 當資料庫初始化失敗時拋出錯誤
 * 
 * @example
 * ```typescript
 * const db = await getDatabase()
 * const users = await db.select().from(schema.users)
 * ```
 */
export async function getDatabase(): Promise<DrizzleDatabase> {
  if (db) {
    return db
  }
  
  // 如果正在初始化中，等待現有的初始化完成
  if (initPromise) {
    return initPromise
  }
  
  // 開始新的初始化
  initPromise = initializeDatabase()
  
  try {
    const result = await initPromise
    return result
  } catch (error) {
    // 初始化失敗時重置 Promise
    initPromise = null
    throw error
  }
}

/**
 * 關閉資料庫連接
 * 
 * @description 關閉 PGlite 連接並重置所有狀態
 * @returns Promise<void>
 * 
 * @example
 * ```typescript
 * await closeDatabase()
 * console.log('資料庫連接已關閉')
 * ```
 */
export async function closeDatabase(): Promise<void> {
  if (pglite) {
    await pglite.close()
    pglite = null
    db = null
    initPromise = null
  }
}

/**
 * 執行 SQL 命令 (用於 migration)
 * 
 * @description 在資料庫上執行原始 SQL 命令
 * @template T 返回結果的類型
 * @param sql - 要執行的 SQL 命令字串
 * @returns Promise<T> 執行結果
 * @throws {Error} 當資料庫未初始化或 SQL 執行失敗時拋出錯誤
 * 
 * @example
 * ```typescript
 * const result = await executeSql<any>('SELECT version()')
 * console.log('PostgreSQL 版本:', result)
 * ```
 */
export async function executeSql<T>(sql: string): Promise<T> {
  await getDatabase()
  if (!pglite) {
    throw new Error('Database not initialized')
  }
  return pglite.exec(sql) as unknown as Promise<T>
}

/**
 * 刪除資料庫
 * 
 * @description 刪除 IndexedDB 資料庫
 * @returns Promise，刪除完成後 resolve
 */ 
export async function deleteDatabase(): Promise<void> {
  // 刪除 IndexedDB 資料庫（盡力而為）
  const deleteDbByName = async (name: string): Promise<void> => {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(name)
      req.onsuccess = () => resolve()
      req.onerror = () => resolve()
      req.onblocked = () => resolve()
    })
  }

  const deleted = new Set<string>()
  // 優先使用 databases() 枚舉
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyIDB = indexedDB as any
  if (typeof anyIDB?.databases === 'function') {
    try {
      const dbs = await anyIDB.databases()
      for (const info of dbs ?? []) {
        const name = info?.name as string | undefined
        if (name && name.includes('hoya-money-db')) {
          if (!deleted.has(name)) {
            await deleteDbByName(name)
            deleted.add(name)
          }
        }
      }
    } catch (e) {
      console.warn('Enumerate indexedDB.databases failed:', e)
    }
  }

  // 後備：嘗試刪除可能的名稱
  try {
    const currentKey = getCurrentUserKey()
    const candidates = [
      `hoya-money-db:${currentKey}`,
      'hoya-money-db:anon',
    ]
    for (const name of candidates) {
      if (!deleted.has(name)) {
        await deleteDbByName(name)
        deleted.add(name)
      }
    }
  } catch (e) {
    console.warn('Delete fallback DB names failed:', e)
  }
}

/**
 * 匯出 schema 以供其他模組使用
 */
export { schema }

/**
 * 資料庫類型定義
 */
export type Database = NonNullable<typeof db>

/**
 * Drizzle 資料庫類型
 */
export type { DrizzleDatabase }