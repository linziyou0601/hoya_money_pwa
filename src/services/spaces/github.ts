/** GitHub 的儲存空間：使用者自己的私有 repo 與 fine-grained 權杖，經 contents API 讀寫。最新的一份是 repo 根的 hoya-money.json，記號是它的 sha，寫入帶著讀到的 sha，不符時寫不進去；每一份備份是 backups 底下的一個檔，超過上限時刪掉最舊的 */

import type { Backup, StorageSpace } from '@/types/file'

import { message, MessageError } from '@/utils/ledger/message'
import { isRecord, isText } from '@/utils/ledger/value'

import { backupId, offline, ok, overflowOf, textFromBase64, textToBase64 } from './shared'

/** GitHub API 的網址 */
const API = 'https://api.github.com'

/** 最新的一份的路徑 */
const LATEST = 'hoya-money.json'

/** 備份的資料夾 */
const BACKUPS = 'backups'

/** 每一種寫入的 commit 訊息 */
const COMMITS = { drop: 'Drop a backup', keep: 'Keep a backup', write: 'Sync hoya-money.json' }

/** 寫入時記號不符的回應：sha 不符是 409，已經有檔案卻沒有帶 sha 是 422 */
const CONFLICTS = [409, 422]

/**
 * GitHub 的儲存空間。
 * @param repo repo 的擁有者與名稱，寫成 owner/name
 * @param token 拿到 fine-grained 權杖：要能讀寫那一個 repo 的內容
 * @returns 儲存空間：讀寫最新的一份，記號是 sha；留、列出與刪除備份，備份的識別是檔名去掉 .json
 */
export function githubSpace(repo: string, token: () => Promise<string | undefined>): StorageSpace {
  // 每一個請求前拿到權杖帶著，連同 API 的版本，有內容時是 JSON，送不出去時拋出連不上；GitHub 的回應可以快取一分鐘，不用瀏覽器的快取，寫完再讀時讀到新的 sha
  const ask = async (
    path: string,
    init: { method?: string; body?: unknown } = {},
  ): Promise<Response> =>
    fetch(`${API}/repos/${repo}/${path}`, {
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${(await token()) ?? ''}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      method: init.method ?? 'GET',
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    }).catch(offline)

  // 一個檔的內容與 sha：超過 1 MB 的檔 contents API 不帶內容，改由 blob 讀；沒有那個檔時是沒有
  const read = async (path: string): Promise<{ body: string; sha: string } | undefined> => {
    const response = await ask(`contents/${path}`)
    if (response.status === 404) return undefined
    const meta: unknown = await ok(response).json()
    if (!isRecord(meta) || !isText(meta.sha))
      throw new MessageError(message('file.stores.unreachable', { status: response.status }))
    if (meta.encoding === 'base64' && isText(meta.content) && meta.content !== '')
      return { body: textFromBase64(meta.content), sha: meta.sha }
    const blob: unknown = await ok(await ask(`git/blobs/${meta.sha}`)).json()
    const content = isRecord(blob) && isText(blob.content) ? blob.content : ''
    return { body: textFromBase64(content), sha: meta.sha }
  }

  // 備份的資料夾裡的每一個檔，照檔名由舊到新；還沒有資料夾時是空的
  const backups = async (): Promise<Array<{ id: string; sha: string }>> => {
    const response = await ask(`contents/${BACKUPS}`)
    if (response.status === 404) return []
    const rows: unknown = await ok(response).json()
    const files = (Array.isArray(rows) ? rows : []).flatMap((row: unknown) =>
      isRecord(row) && row.type === 'file' && isText(row.name) && isText(row.sha)
        ? row.name.endsWith('.json')
          ? [{ id: row.name.slice(0, -'.json'.length), sha: row.sha }]
          : []
        : [],
    )
    return files.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  }

  // 刪掉一份備份
  const remove = async (id: string, sha: string): Promise<void> => {
    ok(
      await ask(`contents/${BACKUPS}/${id}.json`, {
        body: { message: COMMITS.drop, sha },
        method: 'DELETE',
      }),
    )
  }
  return {
    drop: async (id) => {
      const found = (await backups()).find((b) => b.id === id)
      if (!found) return false
      await remove(found.id, found.sha)
      return true
    },
    keep: async (body) => {
      const id = backupId()
      ok(
        await ask(`contents/${BACKUPS}/${id}.json`, {
          body: { content: textToBase64(body), message: COMMITS.keep },
          method: 'PUT',
        }),
      )

      // 超過上限時刪掉最舊的幾份
      const all = await backups()
      const stale = new Set(overflowOf(all.map((b) => b.id)))
      for (const b of all.filter((x) => stale.has(x.id))) await remove(b.id, b.sha)
      return id
    },
    list: async () => {
      const all = await backups()
      const kept: Backup[] = []
      for (const b of all) {
        const file = await read(`${BACKUPS}/${b.id}.json`)
        if (file) kept.push({ body: file.body, id: b.id })
      }
      return kept
    },
    read: async () => {
      const file = await read(LATEST)
      return file && { body: file.body, tag: file.sha }
    },
    write: async (body, expected) => {
      const response = await ask(`contents/${LATEST}`, {
        body: {
          content: textToBase64(body),
          message: COMMITS.write,
          ...(expected === null ? {} : { sha: expected }),
        },
        method: 'PUT',
      })
      if (CONFLICTS.includes(response.status)) return undefined
      const done: unknown = await ok(response).json()
      const sha = isRecord(done) && isRecord(done.content) ? done.content.sha : undefined
      if (!isText(sha))
        throw new MessageError(message('file.stores.unreachable', { status: response.status }))
      return { tag: sha }
    },
  }
}
