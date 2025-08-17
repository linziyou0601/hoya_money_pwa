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
 * 雲端儲存 API 介面
 */
export interface CloudStorageApi {
  uploadFile: (filename: string, payload: unknown) => Promise<Response>
  getFiles: (filename: string) => Promise<FileMeta[]>
  getFirstFile: (filename: string) => Promise<FileMeta | null>
  downloadFile: (fileId: string) => Promise<{
    content: unknown | null,
    status: number,
    errorText: string
  }>
  deleteFile: (fileId: string) => Promise<void>
}
