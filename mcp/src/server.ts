/** 本地的 MCP 伺服器：給 AI 代理的每一個工具照瀏覽器的 WebMCP 的那一份登記，參數的 JSON Schema 交給 MCP 的套件；叫工具之前先同步，一次做一個；經標準輸入輸出和 AI 代理往來 */

import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { Readable, Writable } from 'node:stream'

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

import type { ToolApp } from '@/types/tool'

import { sayOf } from '@/services/appConfig'
import { toolsOf } from '@/services/webmcp'
import { MessageError } from '@/utils/ledger/message'

import { hostOf } from './host'
import { spaceFrom } from './space'

/** 伺服器告訴 AI 代理的名稱 */
const NAME = 'hoya-money'

/**
 * 工具交回的結果寫成 MCP 的回答：結果寫成 JSON 的字，有問題時標明出錯。
 * @param result 工具交回的結果
 * @returns 回答
 */
function answerOf(result: Record<string, unknown>): CallToolResult {
  return {
    content: [{ text: JSON.stringify(result), type: 'text' }],
    isError: 'problems' in result,
  }
}

/**
 * 接上一個應用程式的 MCP 伺服器：每一個工具照定義登記，叫工具之前先同步，前一個做完才做下一個。
 * @param app 應用程式
 * @returns MCP 伺服器，還沒接上傳輸
 */
export function serverOf(app: ToolApp): McpServer {
  const server = new McpServer({ name: NAME, version: import.meta.env.APP_VERSION })
  let queue: Promise<unknown> = Promise.resolve()
  for (const tool of toolsOf(app)) {
    const config = {
      annotations: tool.annotations,
      description: tool.description,
      inputSchema: z.fromJSONSchema(tool.inputSchema),
    }
    server.registerTool(tool.name, config, (input) => {
      const done = queue.then(async () => {
        await app.send({ type: 'sync' }, 'agent')
        return answerOf(await tool.execute(input))
      })
      queue = done.catch(() => undefined)
      return done
    })
  }
  return server
}

/**
 * 照環境變數接上讀寫的地方，打開本地的應用程式，經交進來的輸入輸出和 AI 代理往來。
 * @param vars 環境變數
 * @param input 收 AI 代理的訊息
 * @param output 寫給 AI 代理的訊息
 * @returns 接上傳輸的 MCP 伺服器
 */
export async function serve(
  vars: Record<string, string | undefined>,
  input: Readable,
  output: Writable,
): Promise<McpServer> {
  const server = serverOf(await hostOf(spaceFrom(vars)))
  await server.connect(new StdioServerTransport(input, output))
  return server
}

/**
 * 起不來的原因寫成一句：帶著語系的字的錯誤照語系換成字。
 * @param error 錯誤
 * @returns 一句
 */
export function reasonOf(error: unknown): string {
  if (error instanceof MessageError) return sayOf()(error.detail)
  return error instanceof Error ? error.message : String(error)
}
