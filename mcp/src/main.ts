/** 本地的 MCP 伺服器的入口：照環境變數接上讀寫的地方，經標準輸入輸出和 AI 代理往來；起不來時把原因寫在標準錯誤 */

import { reasonOf, serve } from './server'

// 接上標準輸入輸出，起不來時寫出原因
serve(process.env, process.stdin, process.stdout).catch((error: unknown) => {
  process.stderr.write(`${reasonOf(error)}\n`)
  process.exitCode = 1
})
