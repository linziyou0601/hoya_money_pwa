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
import { ungzip } from 'pako'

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
   * 取得 appDataFiles 基礎路徑
   *
   * @returns 基礎路徑
   */
  const _getBasePath = (): string => {
    const uid = _getUidOrThrow()
    return cloudEnv
      ? `env/${cloudEnv}/users/${uid}/appDataFiles`
      : `env/local/users/${uid}/appDataFiles`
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
   * 從 fullPath 提取檔案名稱
   *
   * @param fullPath - 完整路徑
   * @returns 檔案名稱（最後一段斜線後的內容）
   */
  const _extractFileName = (fullPath: string): string => {
    return fullPath.split('/').pop() || ''
  }

  /**
   * 建立 FileMeta 物件
   *
   * @param params - 建立參數（`customMetadata` 為 Firebase Storage 原生形狀，由本函式抽出對外欄位）
   * @returns FileMeta 物件
   */
  const _buildFileMeta = (params: {
    id: string
    modifiedTime: string
    size: number
    generation?: string
    customMetadata?: Record<string, string> | null
  }): FileMeta => ({
    id: params.id,
    name: _extractFileName(params.id),
    modifiedTime: new Date(params.modifiedTime).toISOString(),
    size: String(params.size),
    version: params.generation,
    contentHash: params.customMetadata?.contentHash,
  })

  /**
   * 上傳檔案
   *
   * @param filepath - 完整檔案路徑（相對於 appDataFiles/）
   * @param payload - 檔案的內容
   * @param options.version - 樂觀鎖：若且唯若檔案上傳時 version 與遠端 version 相同，才會上傳成功
   * @param options.contentHash - 內容雜湊，會寫入 customMetadata 供 getFileMeta(s) 取回
   * @returns 上傳結果，包含 metadata 和成功狀態
   */
  const uploadFile = async (
    filepath: string,
    payload: unknown,
    options?: { version?: string, contentHash?: string }
  ): Promise<FileUploadResult> => {
    try {
      const fullPath = `${_getBasePath()}/${filepath}`
      const objRef = storageRef(_getStorage(), fullPath)

      // 準備上傳 metadata
      const uploadMetadata = {
        contentType: 'application/json; charset=utf-8',
        contentEncoding: 'gzip',
        customMetadata: {
          // 透過 Rule，將 ifGenerationMatch 與現存檔案的 generation 比對，若相同則上傳成功，否則上傳失敗
          // 如果為 0 表示啟用樂觀鎖，但是是第一次上傳
          // 如果為 >0 表示啟用樂觀鎖，並且是更新檔案
          // 如果為 '' 表示不啟用樂觀鎖
          ifGenerationMatch: options?.version ?? '',
          // 寫入內容雜湊；caller 透過比對 hash 判定「遠端與本地內容是否一致」，
          // 內容一致時可直接認領為已同步，避免不必要的重複上傳
          ...(options?.contentHash ? { contentHash: options.contentHash } : {}),
        } as Record<string, string>,
      }

      // 上傳檔案
      const json = JSON.stringify(payload)
      const stream = new Blob([json]).stream();
      const compressedStream = stream.pipeThrough(new CompressionStream('gzip'));
      const compressedResponse = await new Response(compressedStream).blob();
      const res = await uploadBytes(objRef, compressedResponse, uploadMetadata);

      // 回傳結果
      const meta = res.metadata
      const modifiedISO = (meta.updated || meta.timeCreated) ?? new Date().toISOString()
      return {
        meta: _buildFileMeta({
          id: res.ref.fullPath,
          modifiedTime: modifiedISO,
          size: meta.size || 0,
          generation: meta.generation,
          customMetadata: meta.customMetadata,
        }),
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
   * 取得資料夾內所有檔案的 metadata
   * 
   * 在下載和解析時，其 metadata 格式結構如下：
   * ```
   * {
   *   "name": "env/local/users/{userUID}/appDataFiles/hoya_money_sync_head_v2/sync_head.json",
   *   "bucket": "hoya-money-app.firebasestorage.app",
   *   "generation": "1766289357462499",
   *   "metageneration": "1",
   *   "contentType": "application/json; charset=utf-8",
   *   "timeCreated": "2025-12-21T03:55:57.465Z",
   *   "updated": "2025-12-21T03:55:57.465Z",
   *   "storageClass": "REGIONAL",
   *   "size": "1157934",
   *   "md5Hash": "Aogvw6tt9SkGrt6pebH5Ug==",
   *   "contentEncoding": "gzip",
   *   "contentDisposition": "inline; filename*=utf-8''sync_head.json",
   *   "crc32c": "LSMElQ==",
   *   "etag": "COO3483kzZEDEAE=",
   *   "downloadTokens": "92a8a9b1-f027-4b52-9fbc-e56ff1e96aec"
   * }
   * ```
   *
   * @param folderPath - 資料夾路徑（相對於 appDataFiles/）
   * @returns 檔案 metadata 列表，按修改時間由新到舊排序
   */
  const getFileMetas = async (folderPath: string): Promise<FileMeta[]> => {
    const fullPath = `${_getBasePath()}/${folderPath}`
    const folderRef = storageRef(_getStorage(), fullPath)
    const listed = await listAll(folderRef)

    const metas = await Promise.all(
      listed.items.map(async (item) => {
        const md = await getMetadata(item)
        const modifiedISO = (md.updated || md.timeCreated) ?? new Date().toISOString()
        return _buildFileMeta({
          id: item.fullPath,
          modifiedTime: modifiedISO,
          size: md.size || 0,
          generation: md.generation,
          customMetadata: md.customMetadata,
        })
      })
    )

    return metas.sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime())
  }

  /**
   * 取得單個檔案的 metadata
   *
   * @param filepath - 檔案路徑（相對於 appDataFiles/）
   * @returns 檔案 metadata，若不存在則回傳 null
   */
  const getFileMeta = async (filepath: string): Promise<FileMeta | null> => {
    try {
      const fullPath = `${_getBasePath()}/${filepath}`
      const objRef = storageRef(_getStorage(), fullPath)
      const md = await getMetadata(objRef)
      const modifiedISO = (md.updated || md.timeCreated) ?? new Date().toISOString()
      return _buildFileMeta({
        id: fullPath,
        modifiedTime: modifiedISO,
        size: md.size || 0,
        generation: md.generation,
        customMetadata: md.customMetadata,
      })
    } catch (e) {
      console.warn('getFileMeta failed:', filepath, e)
      return null
    }
  }

  /**
   * 下載檔案
   *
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
    getFileMetas,
    getFileMeta,
    downloadFile,
    deleteFile,
  }
}
