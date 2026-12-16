/** 語系的選擇：畫面的選擇之一，存在本裝置那一筆的檔案的狀態裡，隨著檔案同步；網站的每一頁在讀帳本之前就要語系，讀的時候只看那一個值 */

import type { Locale } from '@/types/message'

import { LOCALES } from '@/locales'
import { isRecord } from '@/utils/ledger/value'

import { loadDevice, readDevice, saveDevice } from './deviceStore'

/** 本裝置那一筆裡由外往內到選的語系的每一個鍵 */
const PATH = ['copy', 'file', 'state', 'screen', 'locale']

/**
 * 讀本裝置那一筆選的語系。
 * @returns 語系；沒有存過、讀不出來、沒有選過或選的是支援以外的值時是沒有
 */
export async function loadLocale(): Promise<Locale | undefined> {
  let value = await readDevice().catch(() => undefined)
  for (const key of PATH) value = isRecord(value) ? value[key] : undefined
  return LOCALES.find((locale) => locale === value)
}

/**
 * 語系寫進本裝置那一筆的畫面的選擇，隨著檔案同步；本裝置還沒有存過帳本時不寫。
 * @param locale 語系
 * @returns 寫完時完成
 */
export async function saveLocale(locale: Locale): Promise<void> {
  const record = await loadDevice()
  const copy = record.copy
  if (!copy) return
  const { file } = copy
  const screen = { ...file.state.screen, locale }
  await saveDevice({
    ...record,
    copy: { ...copy, file: { ...file, state: { ...file.state, screen } } },
  })
}
