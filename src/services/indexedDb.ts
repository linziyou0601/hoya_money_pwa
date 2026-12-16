/** IndexedDB 的共用寫法：打開一個資料庫並建好要的 object store，同一個資料庫只打開一次；等一個請求完成、等一批讀寫寫完；刪掉這個網站在本裝置的每一個資料庫。裝置上存的、這個瀏覽器的儲存空間與本機的檔案的資料夾都用它 */

/** 打開的資料庫：資料庫的名稱 → 打開的那一次，之後共用 */
const OPENED = new Map<string, Promise<IDBDatabase>>()

/**
 * 打開一個資料庫：第一次時建好每一個 object store，之後共用同一次打開的結果。
 * @param name 資料庫的名稱
 * @param stores 每一個 object store 的名稱
 * @returns 資料庫
 */
export function openDatabase(name: string, stores: string[]): Promise<IDBDatabase> {
  const known = OPENED.get(name)
  if (known) return known
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      const names = request.result.objectStoreNames
      for (const store of stores)
        if (!names.contains(store)) request.result.createObjectStore(store)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  OPENED.set(name, opening)
  return opening
}

/**
 * 等一個請求完成。
 * @param request 請求
 * @returns 請求的結果
 */
export function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/**
 * 等一批讀寫寫完。
 * @param batch 一批讀寫
 * @returns 寫完時完成
 */
export function committed(batch: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    batch.oncomplete = () => resolve()
    batch.onerror = () => reject(batch.error)
    batch.onabort = () => reject(batch.error)
  })
}

/**
 * 刪掉這個網站在本裝置的每一個資料庫：先關上這一頁打開的，再一個一個刪除；別的分頁還開著時，刪除排在它們關上之後。
 * @returns 刪完或排好時完成
 */
export async function dropAll(): Promise<void> {
  // 關上這一頁打開的，之後再打開時重新建立
  const opened = [...OPENED.values()]
  OPENED.clear()
  for (const database of await Promise.allSettled(opened))
    if (database.status === 'fulfilled') database.value.close()

  // 每一個資料庫
  const names = (await indexedDB.databases()).flatMap((d) => (d.name ? [d.name] : []))
  await Promise.all(
    names.map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const request = indexedDB.deleteDatabase(name)
          request.onsuccess = () => resolve()
          request.onblocked = () => resolve()
          request.onerror = () => reject(request.error)
        }),
    ),
  )
}
