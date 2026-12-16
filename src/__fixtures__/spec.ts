/** 測試用的服務的規格：每一項能力照慣用的方法與路徑寫 */

import type { Capability, CapabilityCalls } from '@/types/app'

/** 每一項能力慣用的方法與路徑 */
const CALLS: Required<CapabilityCalls> = {
  bars: { method: 'GET', path: '/bars' },
  candidates: { method: 'GET', path: '/candidates' },
  drop: { method: 'DELETE', path: '/backups/{id}' },
  keep: { method: 'POST', path: '/backups' },
  list: { method: 'GET', path: '/backups' },
  price: { method: 'GET', path: '/price' },
  read: { method: 'GET', path: '/file' },
  write: { method: 'PUT', path: '/file' },
}

/**
 * 規格裡的 capabilities：列出的每一項能力照慣用的方法與路徑。
 * @param names 能力的名稱
 * @returns 每一項能力怎麼呼叫
 */
export function callsOf(...names: Capability[]): CapabilityCalls {
  return Object.fromEntries(names.map((name) => [name, CALLS[name]]))
}
