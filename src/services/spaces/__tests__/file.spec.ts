/** file.ts 的測試：記憶體裡的資料夾代替使用者選的資料夾；最新的一份照內容的雜湊寫入，記號不符時寫不進去；備份留得下、照先後列出、刪得掉，超過上限時最舊的刪掉；沒有資料夾或沒有給權限時交回問題 */

import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BACKUP_LIMIT } from '@/constants/storage'
import { sha256 } from '@/utils/file/hash'
import { MessageError } from '@/utils/ledger/message'

import { canPickFolder, fileSpace } from '../file'

/**
 * 記憶體裡的資料夾：每一個檔的內容與每一個子資料夾，找不到時和瀏覽器一樣拋出 NotFoundError。
 * @param name 資料夾的名稱
 * @param permission 讀寫的權限的狀態，沒有時資料夾沒有權限的方法
 * @returns 資料夾
 */
function memoryFolder(name = 'root', permission?: string): FileSystemDirectoryHandle {
  const texts = new Map<string, string>()
  const folders = new Map<string, FileSystemDirectoryHandle>()
  const missing = (): DOMException => new DOMException(name, 'NotFoundError')

  // 一個檔：讀出內容，寫的時候整個換掉
  const fileOf = (file: string): FileSystemFileHandle => ({
    createWritable: async () =>
      Object.assign(new WritableStream(), {
        seek: async () => undefined,
        truncate: async () => undefined,
        write: async (data: FileSystemWriteChunkType) => {
          texts.set(file, typeof data === 'string' ? data : '')
        },
      }),
    getFile: async () => new File([texts.get(file) ?? ''], file),
    isSameEntry: async () => false,
    kind: 'file',
    name: file,
  })

  // 裡面的每一個檔與子資料夾
  async function* entries(): AsyncGenerator<
    [string, FileSystemDirectoryHandle | FileSystemFileHandle],
    undefined
  > {
    for (const file of texts.keys()) yield [file, fileOf(file)]
    for (const entry of folders) yield entry
  }
  async function* keys(): AsyncGenerator<string, undefined> {
    for await (const [key] of entries()) yield key
  }
  async function* values(): AsyncGenerator<
    FileSystemDirectoryHandle | FileSystemFileHandle,
    undefined
  > {
    for await (const [, handle] of entries()) yield handle
  }
  const folder: FileSystemDirectoryHandle = {
    [Symbol.asyncIterator]: entries,
    entries,
    getDirectoryHandle: async (key, options) => {
      const found = folders.get(key) ?? (options?.create ? memoryFolder(key) : undefined)
      if (!found) throw missing()
      folders.set(key, found)
      return found
    },
    getFileHandle: async (file, options) => {
      if (!texts.has(file) && !options?.create) throw missing()
      if (!texts.has(file)) texts.set(file, '')
      return fileOf(file)
    },
    isSameEntry: async () => false,
    keys,
    kind: 'directory',
    name,
    removeEntry: async (file) => {
      if (!texts.delete(file)) throw missing()
    },
    resolve: async () => null,
    values,
  }
  return permission === undefined
    ? folder
    : Object.assign(folder, {
        queryPermission: async () => permission,
        requestPermission: async () => permission,
      })
}

describe('file.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  describe('canPickFolder', () => {
    it('瀏覽器沒有資料夾的挑選 → false；有 → true', () => {
      const without = canPickFolder()
      vi.stubGlobal('showDirectoryPicker', async () => memoryFolder())
      expect([without, canPickFolder()]).toEqual([false, true])
    })
  })

  describe('fileSpace', () => {
    it('最新的一份 → 還沒有時是沒有；帶著讀到的記號寫得進去，舊的記號寫不進去；記號是內容的雜湊', async () => {
      const root = memoryFolder()
      const space = fileSpace(async () => root)
      const empty = await space.read()
      const first = await space.write('a', null)
      const stale = await space.write('b', null)
      const second = await space.write('c', first?.tag ?? null)
      expect([empty, stale, await space.read(), second?.tag === first?.tag]).toEqual([
        undefined,
        undefined,
        { body: 'c', tag: sha256('c') },
        false,
      ])
    })

    it('備份 → 留下、照留的先後列出、刪掉一份；沒有那一份時刪不掉；超過上限時刪掉最舊的', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      const root = memoryFolder()
      const space = fileSpace(async () => root)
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
    })

    it('沒有存過資料夾、瀏覽器不能選 → 交回沒有資料夾的問題；選了資料夾卻不給權限 → 同一個問題', async () => {
      const space = fileSpace()
      const none = await space.read().catch((e: unknown) => e)
      vi.stubGlobal('showDirectoryPicker', async () => memoryFolder('picked', 'denied'))
      const denied = await space.read().catch((e: unknown) => e)
      expect(
        [none, denied].map((e) => (e instanceof MessageError ? e.detail.key : undefined)),
      ).toEqual(['file.stores.noFolder', 'file.stores.noFolder'])
    })
  })
})
