/** 讀服務的規格：照 hoya 開放介面，服務的規格是網址根的 /.well-known/hoya 的一份 JSON；網址寫錯、讀不到或回答讀不成 JSON 時是 null；規格寫明的每一項能力怎麼呼叫由它讀出來 */

import type { CapabilityCalls, SpecUse } from '@/types/app'

import { readSpec, specUrl } from '@/utils/pages/openApi'

/**
 * 讀服務的規格。
 * @param url 服務的規格的網址，填的網址寫錯時是 null
 * @returns 規格的內容，沒有讀到時是 null
 */
export async function discover(url: string | null): Promise<unknown> {
  if (url === null) return null
  try {
    const response = await fetch(url)
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

/**
 * 服務的規格寫明的每一項能力怎麼呼叫：讀不到或不合這一種用途的規格時沒有能力。
 * @param url 服務填的網址
 * @param use 資料源或儲存的地方
 * @returns 每一項能力的方法與路徑，沒有能力時是空的
 */
export async function capabilitiesOf(
  url: string | undefined,
  use: SpecUse,
): Promise<CapabilityCalls> {
  const read = readSpec(await discover(specUrl(url)), use)
  return 'problem' in read ? {} : read.capabilities
}
