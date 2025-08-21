import type { FileMeta } from "~/types/cloudStorage";
import { gzip, ungzip } from 'pako'

const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart'
const DRIVE_LIST_URL = 'https://www.googleapis.com/drive/v3/files'
const DRIVE_DOWNLOAD_URL = (id: string) => `https://www.googleapis.com/drive/v3/files/${id}?alt=media`
const DRIVE_DELETE_URL = (id: string) => `https://www.googleapis.com/drive/v3/files/${id}`

/**
 * Google Drive API 封裝
 *
 * - 統一管理 Drive access token 的取得/快取/過期處理/重試
 * - 提供 driveFetch 作為已授權的 fetch 介面
 */
export function useDriveApi() {
  const { accessToken, authUser, signInWithGoogle } = useAuth()

  let tokenPromise: Promise<string> | null = null

  /**
   * 確保可用的 Drive Access Token
   *
   * @param options.interactive 是否可互動（允許彈窗授權）
   * @param options.force 是否強制重新取得 token
   * @returns 可用的 Drive Access Token
   */
  const _ensureDriveAccessToken = async (options?: { interactive?: boolean; force?: boolean }): Promise<string> => {
    const interactive = options?.interactive ?? false
    const force = options?.force ?? false

    if (!force && accessToken.value) return accessToken.value

    if (!tokenPromise) {
      tokenPromise = (async () => {
        if (!accessToken.value) {
          if (!authUser.value) throw new Error('auth.not_signed_in')
          // TODO: if (!interactive) throw new Error('auth.no_drive_token_non_interactive')
          await signInWithGoogle({ forceConsent: interactive || force })
        }
        if (!accessToken.value) throw new Error('auth.no_drive_token')
        return accessToken.value
      })().finally(() => { tokenPromise = null })
    }

    return await tokenPromise
  }

  /**
   * 已帶授權頭的 fetch
   *
   * @param options.interactive 無 token 或授權過期時是否互動取 token
   * @param options.retryOnAuthError 收到 401/403 時是否重試一次
   * @returns 已帶授權頭的 fetch，若重試一次仍失敗則拋出錯誤
   */
  const _driveFetch = async (
    url: string,
    init?: RequestInit,
    options?: { interactive?: boolean; retryOnAuthError?: boolean }
  ): Promise<Response> => {
    const interactive = options?.interactive ?? false
    const retryOnAuthError = options?.retryOnAuthError ?? true

    let token = await _ensureDriveAccessToken({ interactive })
    const headers = new Headers(init?.headers || {})
    headers.set('Authorization', `Bearer ${token}`)

    let res = await fetch(url, { ...init, headers })
    if (!token && (res.status === 401 || res.status === 403) && retryOnAuthError) {
      token = await _ensureDriveAccessToken({ interactive: true, force: true })
      headers.set('Authorization', `Bearer ${token}`)
      res = await fetch(url, { ...init, headers })
    }
    return res
  }

  /**
   * 上傳檔案
   * @param filename - 檔案名稱
   * @param payload - 檔案的內容
   * @returns 上傳的 Response
   */
  const uploadFile = async (filename: string, payload: unknown): Promise<Response> => {
    // 建立檔案的 metadata（標記 gzip 與 JSON）
    const metadata = {
      name: filename,
      parents: ['appDataFolder'],
      mimeType: 'application/json',
    }

    // 將 payload 壓縮為 gzip bytes
    const json = JSON.stringify(payload)
    const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(json) : new Uint8Array([])
    const gz = gzip(bytes)

    // multipart/related with binary second part
    const boundary = `----formBoundary${Date.now()}${Math.random().toString(36)}`
    const preamble = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json',
      'Content-Encoding: gzip',
      '',
    ].join('\r\n')
    const closing = `\r\n--${boundary}--`

    const preBytes = new TextEncoder().encode(preamble)
    const closeBytes = new TextEncoder().encode(closing)
    const bodyBytes = new Uint8Array(preBytes.length + gz.length + closeBytes.length)
    bodyBytes.set(preBytes, 0)
    bodyBytes.set(gz, preBytes.length)
    bodyBytes.set(closeBytes, preBytes.length + gz.length)

    return await _driveFetch(DRIVE_UPLOAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: bodyBytes as unknown as BodyInit,
    });
  }

  /**
   * 取得檔案列表
   * @param filename - 檔案名稱
   * @returns 檔案列表
   */
  const getFiles = async (filename: string): Promise<FileMeta[]> => {
    const q = encodeURIComponent(`name='${filename}' and 'appDataFolder' in parents and trashed=false`)
    const res = await _driveFetch(`${DRIVE_LIST_URL}?spaces=appDataFolder&q=${q}&fields=files(id,name,size,modifiedTime)`, {})

    if (!res.ok) {
      console.error('Failed to list files:', res.status, await res.text())
      return [];
    }
    // 排序為從新到舊
    const data = await res.json()
    return (data.files ?? [])
      .sort((a: FileMeta, b: FileMeta) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime())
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
    const resp = await _driveFetch(DRIVE_DOWNLOAD_URL(fileId), {})
    if (!resp.ok) {
      return { content: null, status: resp.status, errorText: await resp.text() }
    }
    const buf = new Uint8Array(await resp.arrayBuffer())
    // 先嘗試當作純文字 JSON
    try {
      const text = typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(buf) : ''
      return { content: JSON.parse(text), status: resp.status, errorText: '' }
    } catch {
      // 失敗則嘗試解 gzip
      try {
        const inflated = ungzip(buf)
        const text = typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(inflated) : ''
        return { content: JSON.parse(text), status: resp.status, errorText: '' }
      } catch (e) {
        return { content: null, status: 500, errorText: (e as Error)?.message || 'download_failed' }
      }
    }
  }

  /**
   * 刪除備份檔案
   * 
   * @param fileId - 要刪除的備份檔案的 id
   * @returns 無回傳值
   */
  const deleteFile = async (fileId: string): Promise<void> => {
    const res = await _driveFetch(DRIVE_DELETE_URL(fileId), {
      method: 'DELETE',
    })

    if (!res.ok) {
      const errorText = await res.text()
      console.warn('Failed to delete existing file:', res.status, errorText)
      // 不拋出錯誤，繼續建立新檔案
    }
  }

  return {
    uploadFile,
    getFiles,
    getFirstFile,
    downloadFile,
    deleteFile
  }
}


