/** hoya.ts 的測試：模擬的自訂服務；最新的一份照記號寫入，服務回記號不符時寫不進去；備份留得下、列得出來，規格有刪除時刪得掉、沒有時刪不掉；有金鑰時放在 Authorization 標頭，服務回錯與請求送不出去時交回連不上，最新的一份形狀不對時交回讀不出來；規格寫自己的方法與路徑時照它問，規格讀不到時交回讀取不到規格 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { CapabilityCalls } from '@/types/app'

import { callsOf } from '@/__fixtures__/spec'
import { MessageError } from '@/utils/ledger/message'

import { hoyaSpace } from '../hoya'

/** 每一個請求的方法、路徑與 Authorization 標頭 */
const asked: string[] = []

/**
 * 一個 JSON 的回應。
 * @param status 狀態碼
 * @param body 內容
 * @returns 回應
 */
function reply(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status })
}

/**
 * 模擬的自訂服務：記著最新的一份與每一份備份，照規格的路徑回答。
 * @param capabilities 服務的規格寫的能力
 */
function stubService(capabilities: CapabilityCalls): void {
  let head: { body: string; tag: string } | undefined
  const kept: Array<{ id: string; body: string }> = []
  vi.stubGlobal('fetch', async (to: URL | string, init: RequestInit = {}) => {
    const url = new URL(to)
    const method = init.method ?? 'GET'
    asked.push(`${method} ${url.pathname} ${new Headers(init.headers).get('Authorization')}`)
    const sent: unknown = init.body ? JSON.parse(String(init.body)) : {}
    const body =
      typeof sent === 'object' && sent !== null ? Object.fromEntries(Object.entries(sent)) : {}
    if (url.pathname === '/.well-known/hoya') return reply(200, { capabilities, hoya: 1 })
    if (url.pathname === '/file') {
      if (method === 'GET') return head ? reply(200, head) : reply(404)
      if ((head?.tag ?? null) !== body.expected) return reply(409)
      head = { body: String(body.body), tag: `t${kept.length}${Date.now()}${Math.random()}` }
      return reply(200, { tag: head.tag })
    }
    if (url.pathname === '/backups')
      if (method === 'POST') {
        kept.push({ body: String(body.body), id: `b${kept.length}` })
        return reply(201, { id: `b${kept.length - 1}` })
      } else return reply(200, kept)
    const at = kept.findIndex((b) => url.pathname === `/backups/${b.id}`)
    if (at < 0) return reply(404)
    kept.splice(at, 1)
    return reply(200)
  })
}

/**
 * 只回答規格的服務：規格以外的請求交給給的回答，每一個請求記下來。
 * @param capabilities 服務的規格寫的能力
 * @param answer 規格以外的請求怎麼回答
 */
function behind(
  capabilities: CapabilityCalls,
  answer: (url: URL, method: string) => Promise<Response> | Response,
): void {
  vi.stubGlobal('fetch', async (to: URL | string, init: RequestInit = {}) => {
    const url = new URL(to)
    const method = init.method ?? 'GET'
    asked.push(`${method} ${url.pathname} ${new Headers(init.headers).get('Authorization')}`)
    return url.pathname === '/.well-known/hoya'
      ? reply(200, { capabilities, hoya: 1 })
      : answer(url, method)
  })
}

describe('hoya.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('hoyaSpace', () => {
    it('最新的一份 → 還沒有時是沒有；帶著讀到的記號寫得進去，舊的記號寫不進去；規格先讀一次，金鑰放在 Authorization 標頭', async () => {
      stubService(callsOf('keep', 'list', 'read', 'write'))
      const space = hoyaSpace('https://files.example/app', async () => 'key')
      const empty = await space.read()
      const first = await space.write('a', null)
      const stale = await space.write('b', null)
      const second = await space.write('c', first?.tag ?? null)
      expect([
        empty,
        stale,
        (await space.read())?.body,
        second?.tag === first?.tag,
        asked.slice(0, 2),
      ]).toEqual([
        undefined,
        undefined,
        'c',
        false,
        ['GET /.well-known/hoya null', 'GET /file Bearer key'],
      ])
    })

    it('規格有刪除 → 備份留下、照先後列出、刪掉一份；沒有那一份時刪不掉', async () => {
      stubService(callsOf('drop', 'keep', 'list', 'read', 'write'))
      const space = hoyaSpace('https://files.example', async () => undefined)
      const first = await space.keep('k0')
      await space.keep('k1')
      const listed = await space.list()
      const dropped = await space.drop(first)
      const again = await space.drop(first)
      expect([listed, dropped, again, await space.list()]).toEqual([
        [
          { body: 'k0', id: 'b0' },
          { body: 'k1', id: 'b1' },
        ],
        true,
        false,
        [{ body: 'k1', id: 'b1' }],
      ])
    })

    it('規格沒有刪除 → 刪不掉，也不問服務', async () => {
      stubService(callsOf('keep', 'list', 'read', 'write'))
      const space = hoyaSpace('https://files.example', async () => undefined)
      const id = await space.keep('k0')
      expect([await space.drop(id), asked.some((a) => a.startsWith('DELETE'))]).toEqual([
        false,
        false,
      ])
    })

    it('規格寫自己的方法與路徑 → 每一個動作照它寫的問，備份的識別代進路徑', async () => {
      const capabilities = {
        drop: { method: 'POST', path: '/v2/snapshots/{id}/remove' },
        keep: { method: 'PUT', path: '/v2/snapshots' },
        list: { method: 'GET', path: '/v2/snapshots' },
        read: { method: 'GET', path: '/v2/latest' },
        write: { method: 'POST', path: '/v2/latest' },
      }
      behind(capabilities, (url, method) =>
        method === 'PUT'
          ? reply(201, { id: 'b 1' })
          : url.pathname === '/v2/latest'
            ? reply(404)
            : reply(200, []),
      )
      const space = hoyaSpace('https://files.example', async () => 'k1')
      await space.read()
      await space.write('a', null).catch(() => undefined)
      await space.list()
      await space.drop(await space.keep('k0'))
      expect(asked.filter((a) => !a.includes('well-known'))).toEqual([
        'GET /v2/latest Bearer k1',
        'POST /v2/latest Bearer k1',
        'GET /v2/snapshots Bearer k1',
        'PUT /v2/snapshots Bearer k1',
        'POST /v2/snapshots/b%201/remove Bearer k1',
      ])
    })

    it('服務的規格讀不到 → 交回讀取不到規格；之後讀得到了 → 照常問', async () => {
      let up = false
      vi.stubGlobal('fetch', async (to: URL | string) =>
        !up
          ? reply(503)
          : new URL(to).pathname === '/.well-known/hoya'
            ? reply(200, { capabilities: callsOf('keep', 'list', 'read', 'write'), hoya: 1 })
            : reply(200, []),
      )
      const space = hoyaSpace('https://files.example', async () => undefined)
      const failed = await space.list().catch((e: unknown) => e)
      up = true
      expect([failed instanceof MessageError ? failed.detail : failed, await space.list()]).toEqual(
        [{ key: 'pages.openApi.unreadable' }, []],
      )
    })

    it('服務回錯 → 交回連不上與狀態碼', async () => {
      behind(callsOf('keep', 'list', 'read', 'write'), () => reply(500))
      const failed = await hoyaSpace('https://files.example', async () => undefined)
        .list()
        .catch((e: unknown) => e)
      expect(failed instanceof MessageError ? failed.detail : undefined).toEqual({
        key: 'file.stores.unreachable',
        params: { status: 500 },
      })
    })

    it('請求送不出去 → 交回連不上，請人檢查網路', async () => {
      behind(callsOf('keep', 'list', 'read', 'write'), () =>
        Promise.reject(new TypeError('Failed to fetch')),
      )
      const failed = await hoyaSpace('https://files.example', async () => undefined)
        .list()
        .catch((e: unknown) => e)
      expect(failed instanceof MessageError ? failed.detail : failed).toEqual({
        key: 'file.stores.offline',
      })
    })

    it('讀最新的一份回 200 但少了記號，或內容是一段普通的字 → 交回讀不出來的問題', async () => {
      const bodies = [JSON.stringify({ body: 'a' }), 'not json']
      behind(
        callsOf('keep', 'list', 'read', 'write'),
        () => new Response(bodies.shift(), { status: 200 }),
      )
      const space = hoyaSpace('https://files.example', async () => undefined)
      const keyOf = (e: unknown): unknown => (e instanceof MessageError ? e.detail.key : e)
      expect([await space.read().catch(keyOf), await space.read().catch(keyOf)]).toEqual([
        'file.stores.malformed',
        'file.stores.malformed',
      ])
    })
  })
})
