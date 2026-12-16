/** webmcp.ts 的測試：每一個工具的名稱不重複、照 MCP 的寫法，說明是英文，參數是 JSON Schema 的物件，必填的參數都有寫，讀的工具標明只讀；參數的上限照預設與上限的那一份；鏡頭的寫法用到的每一種參數都有說明 */

import { describe, expect, it } from 'vitest'

import type { ToolSchema } from '@/types/tool'

import { SPEC } from '@/constants/lens'
import { ITEM_KINDS } from '@/constants/write'

import { WEBMCP_LIMITS, WEBMCP_PARAM_KINDS, WEBMCP_TOOLS } from '../webmcp'

/**
 * 一份寫法裡的每一個參數的種類：字是一個，清單與物件一層一層讀。
 * @param spec 寫法的一部分
 * @returns 每一個種類
 */
function kindsIn(spec: unknown): string[] {
  if (typeof spec === 'string') return [spec]
  if (Array.isArray(spec)) return spec.flatMap(kindsIn)
  return typeof spec === 'object' && spec !== null ? Object.values(spec).flatMap(kindsIn) : []
}

/**
 * 一個參數的寫法。
 * @param schema 工具的參數
 * @param key 參數的名稱
 * @returns 那一個參數的寫法，沒有時是沒有
 */
function propOf(schema: ToolSchema, key: string): ToolSchema | undefined {
  return schema.properties?.[key]
}

describe('webmcp.ts', () => {
  it('每一個工具 → 名稱不重複、只有小寫英文與底線；說明沒有中日韓的字', () => {
    const tools = Object.values(WEBMCP_TOOLS)
    expect([
      new Set(tools.map((t) => t.name)).size,
      tools.every((t) => /^[a-z]+(?:_[a-z]+)*$/.test(t.name)),
      tools.some((t) => /[぀-ヿ㐀-鿿가-힯]/.test(JSON.stringify(t))),
    ]).toEqual([tools.length, true, false])
  })

  it('每一個工具的參數 → 物件，必填的參數都在參數裡；讀的工具標明只讀，寫的不標', () => {
    for (const tool of Object.values(WEBMCP_TOOLS)) {
      const schema: ToolSchema = tool.inputSchema
      const required = schema.required ?? []
      expect([schema.type, required.every((k) => k in (schema.properties ?? {}))]).toEqual([
        'object',
        true,
      ])
    }
    expect(
      Object.values(WEBMCP_TOOLS)
        .filter((t) => !t.annotations.readOnlyHint)
        .map((t) => t.name),
    ).toEqual(['record_entry', 'write_item', 'realize_period', 'sync_now', 'make_backup'])
  })

  it('記一筆的每一筆明細 → 兩端、數字與單位必填；種類的清單是每一種東西加上設定', () => {
    expect([
      WEBMCP_TOOLS.entry.inputSchema.properties.lines.items.required,
      WEBMCP_TOOLS.item.inputSchema.properties.kind.enum,
      WEBMCP_TOOLS.write.inputSchema.properties.kind.enum,
    ]).toEqual([
      ['from', 'to', 'amount', 'unit'],
      [...ITEM_KINDS, 'ledger'],
      [...ITEM_KINDS, 'ledger'],
    ])
  })

  it('一頁幾筆與往後看幾天 → 上限照預設與上限的那一份，預設在上限裡', () => {
    expect([
      propOf(WEBMCP_TOOLS.search.inputSchema, 'limit')?.maximum,
      propOf(WEBMCP_TOOLS.rules.inputSchema, 'days')?.maximum,
      WEBMCP_LIMITS.pageSize <= WEBMCP_LIMITS.pageMax,
      WEBMCP_LIMITS.ruleDays <= WEBMCP_LIMITS.ruleDaysMax,
      WEBMCP_LIMITS.priceDays <= WEBMCP_LIMITS.priceDaysMax,
    ]).toEqual([WEBMCP_LIMITS.pageMax, WEBMCP_LIMITS.ruleDaysMax, true, true, true])
  })

  it('鏡頭的寫法用到的每一種參數 → 都有英文的說明', () => {
    const used = new Set(kindsIn(SPEC))
    expect([...used].filter((k) => !(k in WEBMCP_PARAM_KINDS))).toEqual([])
  })
})
