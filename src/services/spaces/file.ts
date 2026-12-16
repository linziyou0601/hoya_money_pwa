/** 本機的檔案：File System Access API 選一個資料夾，最新的一份是裡面的 hoya-money.json，每一份備份是 backups 子資料夾裡的一個檔，超過上限時刪掉最舊的。資料夾的 handle 存在 IndexedDB，重新打開時要再取得讀寫的權限；最新的一份的記號是內容的雜湊，寫入前先比對，不符時寫不進去 */

import type { Backup, StorageSpace } from '@/types/file'

import { sha256 } from '@/utils/file/hash'
import { message, MessageError } from '@/utils/ledger/message'
import { isRecord } from '@/utils/ledger/value'

import { done, openDatabase } from '../indexedDb'
import { backupId, overflowOf } from './shared'

/** 存資料夾的 handle 的資料庫 */
const DATABASE = 'hoya-money-folder'

/** handle 的 object store */
const STORE = 'folder'

/** handle 的鍵 */
const KEY = 'folder'

/** 最新的一份的檔名 */
const LATEST = 'hoya-money.json'

/** 備份的子資料夾 */
const BACKUPS = 'backups'

/** 備份的副檔名 */
const EXTENSION = '.json'

/** 要的權限：讀寫 */
const READ_WRITE = { mode: 'readwrite' }

/**
 * 打開資料庫：第一次時建好 object store。
 * @returns 資料庫
 */
function open(): Promise<IDBDatabase> {
  return openDatabase(DATABASE, [STORE])
}

/**
 * 一個值是資料夾的 handle。
 * @param value 任何值
 * @returns 是資料夾的 handle 時是 true
 */
function isFolder(value: unknown): value is FileSystemDirectoryHandle {
  return isRecord(value) && value.kind === 'directory' && typeof value.getFileHandle === 'function'
}

/**
 * 呼叫一個物件上的方法：瀏覽器有那個方法時呼叫，沒有時是沒有。
 * @param target 物件
 * @param name 方法的名稱
 * @param args 參數
 * @returns 方法交回的值，沒有那個方法時是沒有
 */
async function call(target: object, name: string, args: unknown[]): Promise<unknown> {
  const method: unknown = Reflect.get(target, name)
  return typeof method === 'function' ? await Reflect.apply(method, target, args) : undefined
}

/**
 * 確認讀寫的權限：還沒給時向使用者要一次，要權限得在使用者按下的那一刻。
 * @param folder 資料夾
 * @returns 有讀寫的權限時是 true
 */
async function granted(folder: FileSystemDirectoryHandle): Promise<boolean> {
  const state = await call(folder, 'queryPermission', [READ_WRITE])
  if (state === 'granted' || state === undefined) return true
  return (await call(folder, 'requestPermission', [READ_WRITE])) === 'granted'
}

/**
 * 存下的資料夾，可以讀寫時用它；沒有存過時請使用者選一個再存下。
 * @returns 可以讀寫的資料夾
 * @throws {MessageError} 沒有選資料夾或沒有給讀寫的權限時
 */
async function savedFolder(): Promise<FileSystemDirectoryHandle> {
  const database = await open()
  const saved: unknown = await done(database.transaction(STORE).objectStore(STORE).get(KEY))
  if (isFolder(saved) && (await granted(saved))) return saved

  // 沒有存過或權限被拒絕：請使用者選一個資料夾，關掉挑選時當成沒有選
  const picked = await call(globalThis, 'showDirectoryPicker', [
    { id: 'hoya-money', ...READ_WRITE },
  ]).catch(() => undefined)
  if (!isFolder(picked) || !(await granted(picked)))
    throw new MessageError(message('file.stores.noFolder'))
  await done(database.transaction(STORE, 'readwrite').objectStore(STORE).put(picked, KEY))
  return picked
}

/**
 * 讀一個檔的內容。
 * @param folder 資料夾
 * @param name 檔名
 * @returns 內容，沒有那個檔時是沒有
 * @throws {DOMException} 讀不了那個檔時，沒有那個檔以外的原因
 */
async function readText(
  folder: FileSystemDirectoryHandle,
  name: string,
): Promise<string | undefined> {
  try {
    return await (await (await folder.getFileHandle(name)).getFile()).text()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return undefined
    throw error
  }
}

/**
 * 寫一個檔，沒有時新增。
 * @param folder 資料夾
 * @param name 檔名
 * @param body 內容
 * @returns 寫完時完成
 */
async function writeText(
  folder: FileSystemDirectoryHandle,
  name: string,
  body: string,
): Promise<void> {
  const stream = await (await folder.getFileHandle(name, { create: true })).createWritable()
  await stream.write(body)
  await stream.close()
}

/**
 * 備份的子資料夾裡的每一份的識別，照檔名由舊到新。
 * @param backups 備份的子資料夾
 * @returns 每一份的識別：檔名去掉副檔名
 */
async function backupIds(backups: FileSystemDirectoryHandle): Promise<string[]> {
  const ids: string[] = []
  for await (const [name, handle] of backups.entries())
    if (handle.kind === 'file' && name.endsWith(EXTENSION))
      ids.push(name.slice(0, -EXTENSION.length))
  return ids.sort()
}

/**
 * 瀏覽器能不能選資料夾：不能時內建的儲存的地方不列本機的檔案。
 * @returns 有 File System Access API 的資料夾挑選時是 true
 */
export function canPickFolder(): boolean {
  return typeof Reflect.get(globalThis, 'showDirectoryPicker') === 'function'
}

/**
 * 本機的檔案的儲存空間。
 * @param folder 取得可以讀寫的資料夾，預設是存下的那一個，沒有存過時請使用者選
 * @returns 儲存空間：讀寫最新的一份，記號是內容的雜湊；留、列出與刪除備份，備份的識別是檔名去掉副檔名
 */
export function fileSpace(
  folder: () => Promise<FileSystemDirectoryHandle> = savedFolder,
): StorageSpace {
  // 備份的子資料夾，沒有時新增
  const backups = async (): Promise<FileSystemDirectoryHandle> =>
    (await folder()).getDirectoryHandle(BACKUPS, { create: true })
  return {
    drop: async (id) => {
      const dir = await backups()
      if (!(await backupIds(dir)).includes(id)) return false
      await dir.removeEntry(`${id}${EXTENSION}`)
      return true
    },
    keep: async (body) => {
      const dir = await backups()
      const id = backupId()
      await writeText(dir, `${id}${EXTENSION}`, body)

      // 超過上限時刪掉最舊的幾份
      for (const stale of overflowOf(await backupIds(dir)))
        await dir.removeEntry(`${stale}${EXTENSION}`)
      return id
    },
    list: async () => {
      const dir = await backups()
      const kept: Backup[] = []
      for (const id of await backupIds(dir)) {
        const body = await readText(dir, `${id}${EXTENSION}`)
        if (body !== undefined) kept.push({ body, id })
      }
      return kept
    },
    read: async () => {
      const body = await readText(await folder(), LATEST)
      return body === undefined ? undefined : { body, tag: sha256(body) }
    },
    write: async (body, expected) => {
      const dir = await folder()
      const current = await readText(dir, LATEST)
      if ((current === undefined ? null : sha256(current)) !== expected) return undefined
      await writeText(dir, LATEST, body)
      return { tag: sha256(body) }
    },
  }
}
