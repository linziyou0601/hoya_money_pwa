/** server.ts 的測試：MCP 的用戶端經記憶體裡的傳輸接上，列得出每一個工具與它的參數，每一個工具對虛構的帳本跑一次，寫入之後重新打開讀得回來；經標準輸入輸出起得來、列得出工具、叫得動一個工具；起不來的原因照語系寫成一句 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { describe, expect, it } from 'vitest'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { spaceOf } from '@/__fixtures__/space'
import { WEBMCP_TOOLS } from '@/constants/webmcp'
import { fileOf } from '@/utils/file/saveFile'
import { message, MessageError } from '@/utils/ledger/message'
import { isRecord } from '@/utils/ledger/value'

import { hostOf } from '../host'
import { reasonOf, serve, serverOf } from '../server'

/** 虛構的帳本存成的檔 */
const FILE = JSON.stringify(fileOf(lensLedger()))

/** 這一刻：虛構的帳本的今天的當地中午 */
const CLOCK = (): Date => new Date('2026-12-07T04:00:00.000Z')

/**
 * 工具的回答裡的結果：第一段字讀成 JSON。
 * @param answer 回答
 * @returns 結果與有沒有標明出錯
 */
function resultOf(answer: unknown): { result: unknown; isError: unknown } {
  const content: unknown = isRecord(answer) ? answer.content : undefined
  const first: unknown = Array.isArray(content) ? content[0] : undefined
  const text = isRecord(first) && typeof first.text === 'string' ? first.text : 'null'
  return { isError: isRecord(answer) ? answer.isError : undefined, result: JSON.parse(text) }
}

/**
 * 一個值裡的一個欄位。
 * @param value 任何值
 * @param key 欄位
 * @returns 那一個欄位的值
 */
function field(value: unknown, key: string): unknown {
  return isRecord(value) ? value[key] : undefined
}

describe('server.ts', () => {
  describe('serverOf', () => {
    it('MCP 的用戶端 → 列得出每一個工具與它的參數；每一個工具對虛構的帳本跑一次，寫入之後重新打開讀得回來', async () => {
      const space = spaceOf({}, () => 0.5)
      await space.write(FILE, null)
      const server = serverOf(await hostOf(space, { clock: CLOCK, locale: 'zh-TW' }))
      const [near, far] = InMemoryTransport.createLinkedPair()
      const client = new Client({ name: 'test', version: '0' })
      await server.connect(far)
      await client.connect(near)
      const listed = await client.listTools()
      const call = async (name: string, input: Record<string, unknown> = {}): Promise<unknown> =>
        resultOf(await client.callTool({ arguments: input, name }))

      // 每一個工具跑一次
      const answers = {
        summary: await call(WEBMCP_TOOLS.summary.name),
        formats: await call(WEBMCP_TOOLS.formats.name),
        item: await call(WEBMCP_TOOLS.item.name, { id: 'USD', kind: 'unit' }),
        search: await call(WEBMCP_TOOLS.search.name, { text: '咖啡' }),
        rules: await call(WEBMCP_TOOLS.rules.name),
        lens: await call(WEBMCP_TOOLS.lens.name, { lens: '@netWorth' }),
        evaluate: await call(WEBMCP_TOOLS.evaluate.name, {
          lens: { in: 'TWD', take: 'sum(amount)', where: { under: ['food'] } },
        }),
        prices: await call(WEBMCP_TOOLS.prices.name, { unit: 'USD' }),
        entry: await call(WEBMCP_TOOLS.entry.name, {
          lines: [{ amount: 100, from: 'opening', to: 'bankA', unit: 'TWD' }],
          note: '代記',
        }),
        write: await call(WEBMCP_TOOLS.write.name, {
          body: { id: 'pets', name: '寵物', up: 'expense' },
          kind: 'node',
          op: 'add',
        }),
        realize: await call(WEBMCP_TOOLS.realize.name, { day: '2026-12-05', rule: 'salary' }),
        sync: await call(WEBMCP_TOOLS.sync.name),
        backup: await call(WEBMCP_TOOLS.backup.name),
        refused: await call(WEBMCP_TOOLS.write.name, { id: 'nowhere', kind: 'node', op: 'remove' }),
      }
      await client.close()

      // 重新打開：寫入的每一樣都在儲存空間的最新檔裡
      const again = (await hostOf(space, { clock: CLOCK, locale: 'zh-TW' })).view()?.env.ledger
      const entryId = field(field(answers.entry, 'result'), 'id')
      const realizedId = field(field(answers.realize, 'result'), 'id')
      expect([
        listed.tools.map((t) => t.name),
        listed.tools.find((t) => t.name === WEBMCP_TOOLS.entry.name)?.inputSchema.required,
        Object.values(answers).map((a) => field(a, 'isError')),
        field(field(answers.summary, 'result'), 'unit'),
        field(field(answers.search, 'result'), 'total'),
        field(field(answers.evaluate, 'result'), 'value'),
        field(field(answers.backup, 'result'), 'said'),
        again?.entries.find((e) => e.id === entryId)?.note,
        again?.entries.find((e) => e.id === realizedId)?.rule,
        again?.nodes.find((n) => n.id === 'pets')?.name,
      ]).toEqual([
        Object.values(WEBMCP_TOOLS).map((t) => t.name),
        ['lines'],
        [...Array.from({ length: 13 }, () => false), true],
        'TWD',
        4,
        2120,
        '備份了一份',
        '代記',
        'salary',
        '寵物',
      ])
    })
  })

  describe('serve', () => {
    it('標準輸入輸出 → 起得來、交回伺服器的名稱，列得出工具、叫得動一個工具；環境變數沒有設好時起不來', async () => {
      const root = await mkdtemp(join(tmpdir(), 'hoya-mcp-'))
      await writeFile(join(root, 'hoya-money.json'), FILE)
      const input = new PassThrough()
      const output = new PassThrough()
      const server = await serve({ HOYA_FOLDER: root }, input, output)

      // 一行一則 JSON-RPC 的訊息，照識別等回答
      let buffered = ''
      const answers = new Map<unknown, unknown>()
      output.on('data', (chunk: Buffer) => {
        buffered += chunk.toString('utf8')
        const lines = buffered.split('\n')
        buffered = lines.pop() ?? ''
        for (const line of lines.filter(Boolean)) {
          const parsed: unknown = JSON.parse(line)
          answers.set(field(parsed, 'id'), field(parsed, 'result'))
        }
      })
      const ask = async (id: number, method: string, params: unknown = {}): Promise<unknown> => {
        input.write(`${JSON.stringify({ id, jsonrpc: '2.0', method, params })}\n`)
        await expect.poll(() => answers.has(id), { timeout: 10_000 }).toBe(true)
        return answers.get(id)
      }

      // 打開、說好了、列出工具、叫一個工具
      const opened = await ask(1, 'initialize', {
        capabilities: {},
        clientInfo: { name: 'test', version: '0' },
        protocolVersion: '2025-06-18',
      })
      input.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`)
      const listed = await ask(2, 'tools/list')
      const summary = resultOf(
        await ask(3, 'tools/call', { arguments: {}, name: WEBMCP_TOOLS.summary.name }),
      )
      await server.close()
      await rm(root, { force: true, recursive: true })
      const tools = field(listed, 'tools')
      expect([
        field(field(opened, 'serverInfo'), 'name'),
        Array.isArray(tools) ? tools.length : 0,
        field(field(summary.result, 'entries'), 'count'),
      ]).toEqual(['hoya-money', Object.keys(WEBMCP_TOOLS).length, 32])
      await expect(serve({}, new PassThrough(), new PassThrough())).rejects.toThrow('HOYA_FOLDER')
    })
  })

  describe('reasonOf', () => {
    it('起不來的原因 → 帶著語系的字的照語系換成字，其餘的錯誤寫出它的訊息', () => {
      expect([
        reasonOf(new MessageError(message('file.unreadable'))),
        reasonOf(new Error('broken')),
        reasonOf('plain'),
      ]).toEqual([expect.not.stringContaining('file.unreadable'), 'broken', 'plain'])
    })
  })
})
