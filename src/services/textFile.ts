/** 字與檔的往來：把字放進剪貼簿、存成一個檔下載到這台裝置、選一個檔讀出它的檔名與裡面的字；轉移到另一台裝置的內容與匯出匯入的檔經它們帶走與讀進來 */

import type { PickedFile } from '@/types/app'

/** 存成的檔的格式 */
const TEXT_TYPE = 'text/plain'

/** 選檔時收的格式：轉移的內容與匯出的檔 */
const ACCEPT = `.txt,.json,${TEXT_TYPE},application/json`

/**
 * 把字放進剪貼簿。
 * @param text 字
 * @returns 放好時完成
 */
export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text)
}

/**
 * 把字存成一個檔，由瀏覽器下載到這台裝置。
 * @param name 檔名
 * @param text 字
 */
export function saveText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: TEXT_TYPE }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url))
}

/**
 * 請使用者選一個檔，讀出它的檔名與裡面的字。
 * @returns 檔名與檔裡的字，關掉選檔或沒有選時是沒有
 */
export function pickText(): Promise<PickedFile | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = ACCEPT
    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (!file) resolve(undefined)
      else void file.text().then((text) => resolve({ name: file.name, text }))
    })
    input.addEventListener('cancel', () => resolve(undefined))
    input.click()
  })
}
