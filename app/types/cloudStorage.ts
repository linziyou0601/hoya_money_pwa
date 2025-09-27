/**
 * 使用者資訊介面
 */
export interface AuthUserLite {
  /** 使用者唯一識別碼 */
  uid: string
  /** 電子信箱 */
  email: string
  /** 顯示名稱 */
  displayName?: string
  /** 個人照片網址 */
  photoURL?: string
}

/**
 * 檔案 metadata 介面
 */
export interface FileMeta {
  id: string
  name: string
  modifiedTime: string
  size: string
}

/**
 * 檔案上傳結果介面
 */
export interface FileUploadResult {
  meta?: FileMeta
  success: boolean
  errorText: string
}

/**
 * 雲端儲存 API 介面
 */
export interface CloudStorageApi {
  uploadFile: (filename: string, payload: unknown) => Promise<FileUploadResult>
  getFiles: (filename: string) => Promise<FileMeta[]>
  getFirstFile: (filename: string) => Promise<FileMeta | null>
  downloadFile: (fileId: string) => Promise<{
    content: unknown | null,
    status: number,
    errorText: string
  }>
  deleteFile: (fileId: string) => Promise<void>
}
