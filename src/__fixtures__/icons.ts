/** 測試用的圖示資料：fetch 換成交回 repo 裡那一個圖示集的檔 */

import { vi } from 'vitest'

import hoyaRaw from '@/assets/icons/hoya.json?raw'
import hoyaUrl from '@/assets/icons/hoya.json?url'
import phosphorRaw from '@/assets/icons/phosphor.json?raw'
import phosphorUrl from '@/assets/icons/phosphor.json?url'

/** 圖示集的網址 → 檔的內容 */
const FILES: Record<string, string> = { [hoyaUrl]: hoyaRaw, [phosphorUrl]: phosphorRaw }

/**
 * fetch 換成交回圖示集的檔，其餘的網址是 404。
 */
export function stubIconFetch(): void {
  vi.stubGlobal('fetch', async (url: string) => {
    const body = FILES[url]
    return body === undefined ? new Response('', { status: 404 }) : new Response(body)
  })
}
