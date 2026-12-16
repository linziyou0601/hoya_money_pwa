/** hoya 開放介面的儲存空間：自訂的儲存的地方，每一個動作照服務的規格寫的方法與路徑問，讀、寫、留一份、列出與刪除備份，內容是 JSON；第一次問的時候讀網址根的 /.well-known/hoya；每一個請求前拿到可以用的金鑰或權杖，有時放在 Authorization 標頭。最新的一份交回的形狀不對時交回讀不出來；刪除一份備份是選擇性的能力，規格沒有寫時刪不掉 */

import type { Capability, CapabilityCall, CapabilityCalls } from '@/types/app'
import type { Backup, StorageSpace } from '@/types/file'

import { message, MessageError } from '@/utils/ledger/message'
import { isRecord, isText } from '@/utils/ledger/value'
import { callUrl } from '@/utils/pages/openApi'

import { capabilitiesOf } from '../discover'
import { offline, ok } from './shared'

/** 寫入時記號不符的回應 */
const CONFLICTS = [409, 412]

/**
 * hoya 開放介面的儲存空間。
 * @param url 服務的網址
 * @param token 拿到可以用的金鑰或 OAuth2 的權杖，不用驗證時交回沒有
 * @returns 儲存空間：每一個動作照服務的規格寫的方法與路徑問。讀最新的一份交回 { body, tag }，寫入帶著 { body, expected }，記號不符時服務回 409 或 412；留一份帶著 { body } 交回 { id }，列出由舊到新交回 { id, body }，刪除一份的路徑代進備份的識別
 */
export function hoyaSpace(url: string, token: () => Promise<string | undefined>): StorageSpace {
  // 服務的規格寫明的每一項能力怎麼呼叫：讀到的留著，讀不到或不合規格時沒有能力，下一次再讀
  let spec: Promise<CapabilityCalls> | undefined
  const callOf = async (capability: Capability): Promise<CapabilityCall | undefined> => {
    const calls = await (spec ??= capabilitiesOf(url, 'storage'))
    if (!Object.keys(calls).length) spec = undefined
    return calls[capability]
  }

  // 照規格寫的方法與路徑問，有金鑰或權杖時放在 Authorization 標頭，有內容時是 JSON，送不出去時拋出連不上；不用瀏覽器的快取。規格讀不到這一項能力時拋出讀取不到規格
  const ask = async (
    capability: Capability,
    init: { body?: unknown; id?: string } = {},
  ): Promise<Response> => {
    const call = await callOf(capability)
    if (!call) throw new MessageError(message('pages.openApi.unreadable'))
    const secret = await token()
    return fetch(callUrl(url, call.path, init.id === undefined ? {} : { id: init.id }), {
      cache: 'no-store',
      headers: {
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      method: call.method,
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    }).catch(offline)
  }
  return {
    drop: async (id) => {
      if (!(await callOf('drop'))) return false
      const response = await ask('drop', { id })
      if (response.status === 404) return false
      ok(response)
      return true
    },
    keep: async (body) => {
      const kept: unknown = await ok(await ask('keep', { body: { body } })).json()
      if (!isRecord(kept) || !isText(kept.id))
        throw new MessageError(message('file.stores.unreachable', { status: 200 }))
      return kept.id
    },
    list: async () => {
      const rows: unknown = await ok(await ask('list')).json()
      return (Array.isArray(rows) ? rows : []).flatMap((row: unknown): Backup[] =>
        isRecord(row) && isText(row.id) && isText(row.body) ? [{ body: row.body, id: row.id }] : [],
      )
    },
    read: async () => {
      const response = await ask('read')
      if (response.status === 404) return undefined
      const head: unknown = await ok(response)
        .json()
        .catch(() => undefined)
      if (!isRecord(head) || !isText(head.body) || !isText(head.tag))
        throw new MessageError(message('file.stores.malformed'))
      return { body: head.body, tag: head.tag }
    },
    write: async (body, expected) => {
      const response = await ask('write', { body: { body, expected } })
      if (CONFLICTS.includes(response.status)) return undefined
      const written: unknown = await ok(response).json()
      if (!isRecord(written) || !isText(written.tag))
        throw new MessageError(message('file.stores.unreachable', { status: response.status }))
      return { tag: written.tag }
    },
  }
}
