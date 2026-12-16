/** 給 AI 代理的工具：參數的寫法、工具的定義與做的事，與工具讀寫的應用程式 */

import type { AppEvent, From, ScreenView } from './app'

/** 參數的寫法：JSON Schema 用到的那幾個鍵，型別寫成物件的字面，MCP 的套件收得下 */
export type ToolSchema = {
  /** 值的種類 */
  type?: 'array' | 'boolean' | 'integer' | 'number' | 'object' | 'string'
  /** 說明 */
  description?: string
  /** 物件的每一個鍵 */
  properties?: Record<string, ToolSchema>
  /** 物件必填的鍵 */
  required?: string[]
  /** 清單的每一個 */
  items?: ToolSchema
  /** 清單至少幾個 */
  minItems?: number
  /** 可以填的字 */
  enum?: string[]
  /** 數字的下限 */
  minimum?: number
  /** 數字的上限 */
  maximum?: number
}

/** 工具的提示：只讀，與交回的字裡有使用者寫的 */
export interface ToolHints {
  /** 只讀，不改帳本 */
  readOnlyHint: boolean
  /** 交回的字裡有使用者寫的 */
  untrustedContentHint: boolean
}

/** 工具的定義：名稱、說明、參數與提示，給 AI 看的寫英文 */
export interface ToolSpec {
  /** 名稱 */
  name: string
  /** 說明 */
  description: string
  /** 參數 */
  inputSchema: ToolSchema
  /** 提示 */
  annotations: ToolHints
}

/** 一個工具：定義與做的事 */
export interface AgentTool extends ToolSpec {
  /** 照參數做，交回結果或給人看的問題 */
  execute: (input: unknown) => Promise<Record<string, unknown>>
}

/** 工具讀寫的應用程式：瀏覽器裡是應用程式的 store，本地的 MCP 伺服器是它自己的那一份 */
export interface ToolApp {
  /** 現在的畫面，還沒打開時是沒有 */
  view: () => ScreenView | undefined
  /** 送出一個事件，做完時完成 */
  send: (e: AppEvent, where: From) => Promise<void>
}
