/** space.ts 的測試：本機的資料夾經本機的檔案的儲存空間讀寫最新的一份與備份，記號不符時寫不進去；資料夾的 handle 照瀏覽器的寫法取、新增、列出、刪除與比對；環境變數照設定接上讀寫的地方，沒有設好時拋出怎麼設 */

import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { fileSpace } from '@/services/spaces/file'
import { sha256 } from '@/utils/file/hash'

import { folderOf, spaceFrom } from '../space'

/** 每一個測試自己的資料夾 */
let root = ''

describe('space.ts', () => {
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'hoya-mcp-'))
  })
  afterEach(async () => {
    await rm(root, { force: true, recursive: true })
  })

  describe('folderOf', () => {
    it('本機的資料夾交給本機的檔案的儲存空間 → 最新的一份照內容的雜湊寫入，記號不符時寫不進去；備份留得下、照先後列出、刪得掉', async () => {
      const space = fileSpace(async () => folderOf(root))
      const empty = await space.read()
      const first = await space.write('a', null)
      const stale = await space.write('b', null)
      const second = await space.write('b', first?.tag ?? '')
      const kept = await space.keep('backup')
      const listed = await space.list()
      expect([
        empty,
        first,
        stale,
        second,
        await space.read(),
        await readFile(join(root, 'hoya-money.json'), 'utf8'),
        listed.map((b) => [b.id, b.body]),
        await space.drop(kept),
        await space.list(),
        await space.drop(kept),
      ]).toEqual([
        undefined,
        { tag: sha256('a') },
        undefined,
        { tag: sha256('b') },
        { body: 'b', tag: sha256('b') },
        'b',
        [[kept, 'backup']],
        true,
        [],
        false,
      ])
    })

    it('資料夾的 handle → 子資料夾與檔照名稱取，要的時候新增，找不到時拋出 NotFoundError；列出裡面的每一個；同一個路徑是同一個，下層的路徑照名稱排', async () => {
      await mkdir(join(root, 'sub'))
      await writeFile(join(root, 'sub', 'x.json'), 'x')
      const folder = folderOf(root)
      const sub = await folder.getDirectoryHandle('sub')
      const file = await sub.getFileHandle('x.json')
      const made = await folder.getFileHandle('y.json', { create: true })
      const names: string[] = []
      for await (const [name] of folder.entries()) names.push(name)
      const lost = await folder
        .getFileHandle('z.json')
        .catch((error: unknown) => error instanceof DOMException && error.name)
      const blank = await (await made.getFile()).text()
      await folder.removeEntry('y.json')
      expect([
        await (await file.getFile()).text(),
        blank,
        names.sort(),
        lost,
        await file.isSameEntry(await sub.getFileHandle('x.json')),
        await folder.resolve(file),
        await sub.resolve(folder),
        await made.getFile().catch((error: unknown) => error instanceof DOMException && error.name),
      ]).toEqual([
        'x',
        '',
        ['sub', 'y.json'],
        'NotFoundError',
        true,
        ['sub', 'x.json'],
        null,
        'NotFoundError',
      ])
    })
  })

  describe('spaceFrom', () => {
    it('環境變數 → 有資料夾時接上本機的資料夾，有 repo 與權杖時接上 GitHub；資料夾不存在或沒有設好時拋出怎麼設', async () => {
      await writeFile(join(root, 'hoya-money.json'), 'saved')
      const github = spaceFrom({ HOYA_GITHUB_REPO: 'someone/ledger', HOYA_GITHUB_TOKEN: 'token' })
      expect([
        (await spaceFrom({ HOYA_FOLDER: root }).read())?.body,
        Object.keys(github).sort(),
      ]).toEqual(['saved', ['drop', 'keep', 'list', 'read', 'write']])
      expect(() => spaceFrom({ HOYA_FOLDER: join(root, 'nothing') })).toThrow('HOYA_FOLDER')
      expect(() => spaceFrom({ HOYA_GITHUB_REPO: 'someone/ledger' })).toThrow('HOYA_GITHUB_TOKEN')
    })
  })
})
