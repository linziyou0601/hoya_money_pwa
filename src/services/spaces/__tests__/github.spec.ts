/** github.ts 的測試：模擬的 contents API；最新的一份照 sha 寫入，sha 不符或該帶沒帶時寫不進去，大的檔由 blob 讀；備份留得下、照先後列出、刪得掉，超過上限時最舊的刪掉；請求送不出去時是連不上 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BACKUP_LIMIT } from '@/constants/storage'
import { MessageError } from '@/utils/ledger/message'

import { githubSpace } from '../github'
import { textFromBase64, textToBase64 } from '../shared'

/** repo 裡的每一個檔：路徑 → 內容與 sha */
const files = new Map<string, { body: string; sha: string }>()

/** 要用 blob 讀的大檔的路徑 */
const large = new Set<string>()

/** 每一個請求帶的 Authorization 標頭 */
const auths: string[] = []

/** 下一個 sha 的序號 */
let serial = 0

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
 * 模擬的 contents API：照方法與路徑讀寫 repo 裡的檔。
 * @param url 網址
 * @param init 方法、標頭與內容
 * @returns 回應
 */
async function github(url: string, init: RequestInit = {}): Promise<Response> {
  auths.push(new Headers(init.headers).get('Authorization') ?? '')
  const path = new URL(url).pathname.replace(/^\/repos\/me\/data\//, '')
  const sent: unknown = init.body ? JSON.parse(String(init.body)) : {}
  const body =
    typeof sent === 'object' && sent !== null ? Object.fromEntries(Object.entries(sent)) : {}
  if (path.startsWith('git/blobs/')) {
    const sha = path.slice('git/blobs/'.length)
    const file = [...files.values()].find((f) => f.sha === sha)
    return file ? reply(200, { content: textToBase64(file.body) }) : reply(404)
  }
  const name = path.replace(/^contents\//, '')
  const file = files.get(name)
  switch (init.method) {
    case 'PUT': {
      if (file ? body.sha !== file.sha : body.sha !== undefined) return reply(file ? 409 : 422)
      if (file && body.sha === undefined) return reply(422)
      const next = { body: textFromBase64(String(body.content)), sha: `sha${++serial}` }
      files.set(name, next)
      return reply(file ? 200 : 201, { content: { sha: next.sha } })
    }
    case 'DELETE':
      if (!file) return reply(404)
      if (body.sha !== file.sha) return reply(409)
      files.delete(name)
      return reply(200)
    default: {
      if (file)
        return large.has(name)
          ? reply(200, { content: '', encoding: 'none', sha: file.sha, type: 'file' })
          : reply(200, { content: textToBase64(file.body), encoding: 'base64', sha: file.sha })
      const inside = [...files.entries()].filter(([p]) => p.startsWith(`${name}/`))
      if (!inside.length) return reply(404)
      return reply(
        200,
        inside.map(([p, f]) => ({ name: p.slice(name.length + 1), sha: f.sha, type: 'file' })),
      )
    }
  }
}

describe('github.ts', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', github)
  })

  // 換回真的 fetch 與時間，清掉模擬的檔
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
    files.clear()
    large.clear()
    auths.length = 0
  })

  describe('githubSpace', () => {
    it('最新的一份 → 還沒有時是沒有；帶著讀到的 sha 寫得進去，舊的 sha 寫不進去；請求帶著權杖', async () => {
      const space = githubSpace('me/data', async () => 'pat')
      const empty = await space.read()
      const first = await space.write('a', null)
      const stale = await space.write('b', null)
      const second = await space.write('c', first?.tag ?? null)
      const head = await space.read()
      expect([empty, stale, head, second?.tag === first?.tag, new Set(auths)]).toEqual([
        undefined,
        undefined,
        { body: 'c', tag: second?.tag },
        false,
        new Set(['Bearer pat']),
      ])
    })

    it('超過 contents API 帶內容的大小的檔 → 由 blob 讀出內容', async () => {
      files.set('hoya-money.json', { body: '{"big":true}', sha: 'sha-big' })
      large.add('hoya-money.json')
      expect(await githubSpace('me/data', async () => 'pat').read()).toEqual({
        body: '{"big":true}',
        tag: 'sha-big',
      })
    })

    it('備份 → 留下、照留的先後列出、刪掉一份；沒有那一份時刪不掉；超過上限時刪掉最舊的', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      const space = githubSpace('me/data', async () => 'pat')
      const ids: string[] = []
      for (let i = 0; i <= BACKUP_LIMIT; i++) {
        vi.setSystemTime(Date.UTC(2026, 11, 14, 3, 0, i))
        ids.push(await space.keep(`k${i}`))
      }
      const listed = await space.list()
      const dropped = await space.drop(ids.at(-1) ?? '')
      const again = await space.drop(ids.at(-1) ?? '')
      expect([
        listed.length,
        listed[0]?.body,
        listed.at(-1)?.body,
        dropped,
        again,
        (await space.list()).length,
      ]).toEqual([BACKUP_LIMIT, 'k1', `k${BACKUP_LIMIT}`, true, false, BACKUP_LIMIT - 1])
    })

    it('請求送不出去 → 交回連不上，請人檢查網路', async () => {
      vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))
      const failed = await githubSpace('me/data', async () => 'pat').list().catch((e: unknown) => e)
      expect(failed instanceof MessageError ? failed.detail : failed).toEqual({
        key: 'file.stores.offline',
      })
    })
  })
})
