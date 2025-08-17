import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    getFirestore,
    query,
    serverTimestamp,
    Timestamp,
    where,
} from 'firebase/firestore'
import type { CloudStorageApi, FileMeta } from '~/types/cloudStorage'
import { ensureFirebaseApp } from './useFirebase'

/**
 * Firestore 檔案文件介面
 */
type FirestoreFileDoc = {
  name: string
  payload: unknown
  size?: number
  modifiedAt?: Timestamp | Date | string | null
}

/**
 * Firestore 版雲端儲存 API
 *
 * - 資料結構：users/{uid}/appDataFiles/{fileDoc}
 * - 欄位：name, payload, modifiedAt, size
 */
export function useFirestoreApi(): CloudStorageApi {
  const { authUser } = useAuth()
  const config = useRuntimeConfig()
  const cloudEnv = (config.public.CLOUD_ENV as string | undefined)?.trim()

  /**
   * 取得 Firestore 實例
   * 
   * @returns Firestore 實例
   */
  const _getDb = () => getFirestore(ensureFirebaseApp())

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
   * 取得 collection 實例
   * 
   * @returns collection 實例
   */
  const _collectionRef = () => {
    const uid = _getUidOrThrow()
    const basePath = cloudEnv
      ? `env/${cloudEnv}/users/${uid}/appDataFiles`
      : `env/local/users/${uid}/appDataFiles`
    return collection(_getDb(), basePath)
  }

  /**
   * 計算 payload 大小
   * 
   * @param payload - 要計算大小的 payload
   * @returns payload 大小
   */
  const _computeSizeBytes = (payload: unknown): number => {
    try {
      const json = JSON.stringify(payload)
      if (typeof TextEncoder !== 'undefined') {
        return new TextEncoder().encode(json).length
      }
      return json.length
    } catch {
      return 0
    }
  }

  /**
   * 將 Timestamp 轉換為 ISO 字串
   * 
   * @param ts - 要轉換的 Timestamp
   * @returns ISO 字串
   */
  const _toIsoString = (ts: Timestamp | Date | string | undefined): string => {
    if (!ts) return new Date().toISOString()
    if (ts instanceof Timestamp) return ts.toDate().toISOString()
    if (ts instanceof Date) return ts.toISOString()
    return new Date(ts).toISOString()
  }

  /**
   * 上傳檔案
   * @param filename - 檔案名稱
   * @param payload - 檔案的內容
   * @returns 上傳的 Response
   */
  const uploadFile = async (filename: string, payload: unknown): Promise<Response> => {
    try {
      const size = _computeSizeBytes(payload)
      await addDoc(_collectionRef(), {
        name: filename,
        payload,
        size,
        modifiedAt: serverTimestamp(),
      })
      return new Response('', { status: 200 })
    } catch (e) {
      const message = (e as Error)?.message || 'upload_failed'
      return new Response(message, { status: 500 })
    }
  }

  /**
   * 取得檔案列表
   * @param filename - 檔案名稱
   * @returns 檔案列表
   */
  const getFiles = async (filename: string): Promise<FileMeta[]> => {
    const q = query(_collectionRef(), where('name', '==', filename))
    const snap = await getDocs(q)
    const items = snap.docs.map((d) => {
      const data = d.data() as FirestoreFileDoc
      const sizeVal = data?.size
      const meta: FileMeta = {
        id: d.id,
        name: data?.name || filename,
        modifiedTime: _toIsoString(data?.modifiedAt ?? undefined),
        size: typeof sizeVal === 'number' ? String(sizeVal) : (sizeVal || '0'),
      }
      return meta
    })
    // 與 Drive 行為一致：在前端排序由新到舊
    return items.sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime())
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
   * @param fileId - 檔案 id
   * @returns 下載的內容、狀態、錯誤訊息
   */
  const downloadFile = async (fileId: string): Promise<{
    content: unknown | null,
    status: number,
    errorText: string
  }> => {
    try {
      const ref = doc(_collectionRef(), fileId)
      const snap = await getDoc(ref)
      if (!snap.exists()) {
        return { content: null, status: 404, errorText: 'not_found' }
      }
      const data = snap.data() as FirestoreFileDoc
      return { content: data?.payload ?? null, status: 200, errorText: '' }
    } catch (e) {
      const message = (e as Error)?.message || 'download_failed'
      return { content: null, status: 500, errorText: message }
    }
  }

  /**
   * 刪除備份檔案
   * 
   * @param fileId - 要刪除的備份檔案的 id
   * @returns 無回傳值
   */
  const deleteFile = async (fileId: string): Promise<void> => {
    try {
      const ref = doc(_collectionRef(), fileId)
      await deleteDoc(ref)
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


