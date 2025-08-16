/**
 * Drizzle ORM 配置文件
 * 
 * @description 定義 Drizzle Kit 的 schema 管理和 migration 設定
 * @fileoverview 配置資料庫 schema 路徑、輸出目錄和方言設定
 * @see https://orm.drizzle.team/kit-docs/config-reference
 */

import { defineConfig } from 'drizzle-kit'

/**
 * Drizzle Kit 配置
 * 
 * @description 匯出 Drizzle Kit 的完整配置物件
 * @returns {DrizzleConfig} Drizzle Kit 配置物件
 */
export default defineConfig({
  /** @description Schema 文件路徑 - 指向統一的 schema index 文件 */
  schema: './app/database/schemas/index.ts',
  
  /** @description Migration 文件輸出目錄 */
  out: './app/database/migrations',
  
  /** @description 資料庫方言 - 使用 PostgreSQL (透過 PGlite) */
  dialect: 'postgresql',
  
  /** @description 啟用詳細日誌輸出 */
  verbose: true,
  
  /** @description 啟用嚴格模式檢查 */
  strict: true,
}) 

// TODO: npx drizzle-kit generate 