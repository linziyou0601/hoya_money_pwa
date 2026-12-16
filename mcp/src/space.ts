/** 本地的 MCP 伺服器讀寫的地方：照環境變數接上應用程式既有的儲存空間。本機的資料夾經 Node 的檔案系統寫成瀏覽器選的資料夾的樣子，交給本機的檔案的儲存空間；GitHub 的私有 repo 交給 GitHub 的儲存空間，權杖由環境變數給。最新的一份、記號的比對與備份都照應用程式的那一份 */

import { statSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'

import type { StorageSpace } from '@/types/file'

import { fileSpace } from '@/services/spaces/file'
import { githubSpace } from '@/services/spaces/github'

/** 讀寫的地方的環境變數：本機的資料夾，或 GitHub 的 repo 與權杖 */
const VARS = {
  folder: 'HOYA_FOLDER',
  repo: 'HOYA_GITHUB_REPO',
  token: 'HOYA_GITHUB_TOKEN',
}

/** 環境變數沒有設好時的說明 */
const USAGE = `Set ${VARS.folder} to the folder that keeps hoya-money.json, or set ${VARS.repo} to a private GitHub repo written as owner/name and ${VARS.token} to a fine-grained token that can read and write its contents.`

/** 每一個 handle 指到的路徑：比對同一個檔或資料夾與找下層的路徑時讀 */
const PATHS = new WeakMap<FileSystemHandle, string>()

/**
 * 找不到那一個檔或資料夾的錯誤，和瀏覽器的相同。
 * @param name 名稱
 * @returns 錯誤
 */
function notFound(name: string): DOMException {
  return new DOMException(name, 'NotFoundError')
}

/**
 * 檔與資料夾弄錯的錯誤，和瀏覽器的相同。
 * @param name 名稱
 * @returns 錯誤
 */
function mismatch(name: string): DOMException {
  return new DOMException(name, 'TypeMismatchError')
}

/**
 * 一個路徑上是什麼。
 * @param path 路徑
 * @returns 檔或資料夾，沒有東西時是沒有
 */
async function kindAt(path: string): Promise<FileSystemHandleKind | undefined> {
  const found = await stat(path).catch(() => undefined)
  return found?.isDirectory() ? 'directory' : found?.isFile() ? 'file' : undefined
}

/**
 * 本機的一個檔的 handle：讀出內容是字，檔不見了時拋出 NotFoundError；寫入時整個換掉，寫入的是字以外的東西時拋出錯誤。
 * @param path 檔的路徑
 * @returns 檔的 handle
 */
function fileAt(path: string): FileSystemFileHandle {
  const name = basename(path)
  const handle: FileSystemFileHandle = {
    createWritable: async () =>
      Object.assign(new WritableStream(), {
        seek: async () => undefined,
        truncate: async () => undefined,
        write: async (data: FileSystemWriteChunkType) => {
          if (typeof data !== 'string') throw mismatch(name)
          await writeFile(path, data)
        },
      }),
    getFile: async () => {
      const text = await readFile(path, 'utf8').catch(() => undefined)
      if (text === undefined) throw notFound(name)
      return new File([text], name)
    },
    isSameEntry: async (other) => PATHS.get(other) === path,
    kind: 'file',
    name,
  }
  PATHS.set(handle, path)
  return handle
}

/**
 * 本機的一個資料夾寫成瀏覽器選的資料夾的樣子：檔與子資料夾照名稱找，要的時候新增，找不到時拋出 NotFoundError。
 * @param path 資料夾的路徑
 * @returns 資料夾的 handle
 */
export function folderOf(path: string): FileSystemDirectoryHandle {
  // 裡面的每一個檔與子資料夾
  async function* entries(): AsyncGenerator<
    [string, FileSystemDirectoryHandle | FileSystemFileHandle],
    undefined
  > {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const full = join(path, entry.name)
      if (entry.isDirectory()) yield [entry.name, folderOf(full)]
      else if (entry.isFile()) yield [entry.name, fileAt(full)]
    }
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

  // 資料夾：取一個子資料夾或檔，沒有時照要不要新增，刪除一個，下層的路徑由路徑算
  const handle: FileSystemDirectoryHandle = {
    [Symbol.asyncIterator]: entries,
    entries,
    getDirectoryHandle: async (name, options) => {
      const full = join(path, name)
      const kind = await kindAt(full)
      if (kind === 'file') throw mismatch(name)
      if (!kind && !options?.create) throw notFound(name)
      if (!kind) await mkdir(full)
      return folderOf(full)
    },
    getFileHandle: async (name, options) => {
      const full = join(path, name)
      const kind = await kindAt(full)
      if (kind === 'directory') throw mismatch(name)
      if (!kind && !options?.create) throw notFound(name)
      if (!kind) await writeFile(full, '')
      return fileAt(full)
    },
    isSameEntry: async (other) => PATHS.get(other) === path,
    keys,
    kind: 'directory',
    name: basename(path),
    removeEntry: async (name, options) => {
      const full = join(path, name)
      if (!(await kindAt(full))) throw notFound(name)
      await rm(full, { recursive: options?.recursive ?? false })
    },
    resolve: async (other) => {
      const target = PATHS.get(other)
      const rest = target === undefined ? '..' : relative(path, target)
      if (rest.startsWith('..') || isAbsolute(rest)) return null
      return rest === '' ? [] : rest.split(sep)
    },
    values,
  }
  PATHS.set(handle, path)
  return handle
}

/**
 * 照環境變數接上讀寫的地方：有資料夾時是本機的檔案，有 repo 與權杖時是 GitHub。
 * @param vars 環境變數
 * @returns 儲存空間
 * @throws {Error} 資料夾不存在，或環境變數沒有設好時，寫出怎麼設
 */
export function spaceFrom(vars: Record<string, string | undefined>): StorageSpace {
  const folder = vars[VARS.folder]
  const repo = vars[VARS.repo]
  const token = vars[VARS.token]
  if (folder) {
    const path = resolve(folder)
    if (!statSync(path, { throwIfNoEntry: false })?.isDirectory())
      throw new Error(`${VARS.folder} is not a folder: ${path}. ${USAGE}`)
    return fileSpace(async () => folderOf(path))
  }
  if (repo && token) return githubSpace(repo, async () => token)
  throw new Error(USAGE)
}
