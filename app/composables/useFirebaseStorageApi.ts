import {
  deleteObject,
  getBytes,
  getMetadata,
  getStorage,
  listAll,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage'
import type { CloudStorageApi, FileMeta, FileUploadResult } from '~/types/cloudStorage'
import { ensureFirebaseApp } from './useFirebase'
import { gzip, ungzip } from 'pako'

/**
 * Firebase Storage 版雲端儲存 API
 *
 * - 物件路徑：users/{uid}/appDataFiles/{filename}/{epochMillis}.json
 * - metadata：使用 Storage 內建 metadata（size、updated/timeCreated）
 */
export function useFirebaseStorageApi(): CloudStorageApi {
  const { authUser } = useAuth()
  const config = useRuntimeConfig()
  const cloudEnv = (config.public.CLOUD_ENV as string | undefined)?.trim()

  /**
   * 取得 Storage 實例
   * 
   * @returns Storage 實例
   */
  const _getStorage = () => getStorage(ensureFirebaseApp())

  /**
   * 取得使用者 UID
   * 
   * @returns 使用者 UID
   */
  const _getUidOrThrow = (): string => {
    const uid = authUser.value?.uid
    if (!uid) throw new Error('auth.not_signed_in')
    return uid
  }

  /**
   * 取得檔案所在資料夾路徑
   * 
   * @param filename - 檔案名稱
   * @returns 資料夾路徑
   */
  const _getFolderPath = (filename: string): string => {
    const uid = _getUidOrThrow()
    const base = cloudEnv
      ? `env/${cloudEnv}/users/${uid}/appDataFiles`
      : `env/local/users/${uid}/appDataFiles`
    return `${base}/${filename}`
  }

  /**
   * 將 ArrayBuffer 轉字串
   * 
   * @param buf - ArrayBuffer
   * @returns 字串
   */
  const _arrayBufferToString = (buf: ArrayBuffer | ArrayBufferLike | Uint8Array): string => {
    const view = buf instanceof Uint8Array ? buf : new Uint8Array(buf as ArrayBufferLike)
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder().decode(view)
    }
    // 簡化回退：不支援舊環境
    let s = ''
    for (let i = 0; i < view.length; i++) s += String.fromCharCode(view[i]!)
    return decodeURIComponent(escape(s))
  }

  /**
   * 將字串轉 Uint8Array
   * 
   * @param text - 字串
   * @returns Uint8Array
   */
  const _stringToUint8 = (text: string): Uint8Array => {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(text)
    }
    // 簡化回退
    const arr = new Uint8Array(text.length)
    for (let i = 0; i < text.length; i++) arr[i] = text.charCodeAt(i) & 0xff
    return arr
  }

  /**
   * 上傳檔案
   * @param filename - 檔案名稱
   * @param payload - 檔案的內容
   * @returns 上傳的 Response
   */
  const uploadFile = async (filename: string, payload: unknown): Promise<FileUploadResult> => {
    try {
      const folder = _getFolderPath(filename)
      const objectKey = `${Date.now()}.json`
      const objRef = storageRef(_getStorage(), `${folder}/${objectKey}`)
      const json = JSON.stringify(payload)
      const gzBytes = gzip(_stringToUint8(json))
      const res = await uploadBytes(objRef, gzBytes, {
        contentType: 'application/json; charset=utf-8',
        contentEncoding: 'gzip',
      })
      const meta = res.metadata;
      return {
        meta: {
          id: res.ref.fullPath,
          name: filename,
          modifiedTime: new Date(meta.updated || meta.timeCreated).toISOString(),
          size: String(meta.size || 0),
        },
        success: true,
        errorText: ''
      }
    } catch (e) {
      const message = (e as Error)?.message || 'upload_failed'
      return {
        success: false,
        errorText: message
      }
    }
  }

  /**
   * 取得檔案列表
   * @param filename - 檔案名稱
   * @returns 檔案列表
   */
  const getFiles = async (filename: string): Promise<FileMeta[]> => {
    const folder = _getFolderPath(filename)
    const folderRef = storageRef(_getStorage(), folder)
    const listed = await listAll(folderRef)

    const metas = await Promise.all(
      listed.items.map(async (item) => {
        const md = await getMetadata(item)
        const modifiedISO = (md.updated || md.timeCreated) ?? new Date().toISOString()
        const meta: FileMeta = {
          id: item.fullPath,
          name: filename,
          modifiedTime: new Date(modifiedISO).toISOString(),
          size: String(md.size || 0),
        }
        return meta
      })
    )

    // 與其他實作一致：前端排序由新到舊
    return metas.sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime())
  }

  /**
   * 取得第一筆檔案
   * @param filename - 檔案名稱
   * @returns 第一筆檔案
   */
  const getFirstFile = async (filename: string): Promise<FileMeta | null> => {
    const files = await getFiles(filename)
    return files?.[0] ?? null
  }

  /**
   * 下載檔案
   * @param fileId - 檔案 id（Storage 物件 fullPath）
   * @returns 下載的內容、狀態、錯誤訊息
   */
  const downloadFile = async (fileId: string): Promise<{
    content: unknown | null,
    status: number,
    errorText: string
  }> => {
    try {
      const objRef = storageRef(_getStorage(), fileId)
      const bytes = await getBytes(objRef)
      // 先嘗試以純文字 JSON 解析（相容舊檔）
      try {
        const text = _arrayBufferToString(bytes)
        const content = JSON.parse(text)
        return { content, status: 200, errorText: '' }
      } catch {
        // 若失敗再嘗試解 gzip 後解析
        try {
          const inflated = ungzip(new Uint8Array(bytes))
          const text = typeof TextDecoder !== 'undefined'
            ? new TextDecoder().decode(inflated)
            : _arrayBufferToString(inflated.buffer)
          const content = JSON.parse(text)
          return { content, status: 200, errorText: '' }
        } catch (e) {
          console.warn('ungzip parse failed', e)
          return { content: null, status: 500, errorText: (e as Error)?.message || 'download_failed' }
        }
      }
    } catch (e) {
      console.warn('downloadFile failed', e)
      const message = (e as Error)?.message || 'download_failed'
      return { content: null, status: 500, errorText: message }
    }
  }

  /**
   * 刪除備份檔案
   * 
   * @param fileId - 要刪除的備份檔案的 id（Storage 物件 fullPath）
   * @returns 無回傳值
   */
  const deleteFile = async (fileId: string): Promise<void> => {
    try {
      const objRef = storageRef(_getStorage(), fileId)
      await deleteObject(objRef)
    } catch (e) {
      console.warn('delete failed', e)
    }
  }

  return {
    uploadFile,
    getFiles,
    getFirstFile,
    downloadFile,
    deleteFile,
  }
}


