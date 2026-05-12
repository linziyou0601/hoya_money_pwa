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
  /** 檔案在雲端儲存的唯一識別（完整路徑） */
  id: string
  /** 檔案名稱（不含路徑） */
  name: string
  /** 雲端最後修改時間（ISO 字串，server-set） */
  modifiedTime: string
  /** 檔案大小（位元組，字串表示以避免大數精度問題） */
  size: string
  /** 樂觀鎖用的版本識別（如 Firebase Storage 的 generation） */
  version?: string
  /** 內容雜湊（client-set，用於判定遠端與本地內容是否一致） */
  contentHash?: string
}

/**
 * 檔案上傳結果介面
 */
export interface FileUploadResult {
  /** 上傳成功時的檔案 metadata；失敗時為 undefined */
  meta?: FileMeta
  /** 是否上傳成功 */
  success: boolean
  /** 失敗原因或錯誤訊息；成功時為空字串 */
  errorText: string
}

/**
 * 雲端儲存 API 介面
 */
export interface CloudStorageApi {
  /**
   * 上傳檔案
   *
   * @param filepath - 完整檔案路徑（相對於 appDataFiles/）
   * @param payload - 檔案的內容
   * @param options.version - 樂觀鎖：若且唯若檔案上傳時 version 與遠端 version 相同，才會上傳成功
   * @param options.contentHash - 內容雜湊，會隨檔案保存並可在 getFileMeta(s) 取回
   * @returns 上傳結果，包含 metadata 和成功狀態
   */
  uploadFile: (filepath: string, payload: unknown, options?: {
    version?: string
    contentHash?: string
  }) => Promise<FileUploadResult>

  /**
   * 取得資料夾內所有檔案的 metadata
   *
   * @param folderPath - 資料夾路徑（相對於 appDataFiles/）
   * @returns 檔案 metadata 列表，按修改時間由新到舊排序
   */
  getFileMetas: (folderPath: string) => Promise<FileMeta[]>

  /**
   * 取得單個檔案的 metadata
   *
   * @param filepath - 檔案路徑（相對於 appDataFiles/）
   * @returns 檔案 metadata，若不存在則回傳 null
   */
  getFileMeta: (filepath: string) => Promise<FileMeta | null>

  /**
   * 下載檔案
   *
   * @param fileId - 檔案 id（Storage 物件 fullPath）
   * @returns 下載的內容、狀態、錯誤訊息
   */
  downloadFile: (fileId: string) => Promise<{
    content: unknown | null,
    status: number,
    errorText: string
  }>

  /**
   * 刪除備份檔案
   * 
   * @param fileId - 要刪除的備份檔案的 id（Storage 物件 fullPath）
   * @returns 無回傳值
   */
  deleteFile: (fileId: string) => Promise<void>

}
