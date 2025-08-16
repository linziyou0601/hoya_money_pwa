import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { ledgers } from './ledgers'

/**
 * 週期性資料表定義
 * 
 * @description 儲存週期性資訊，包含週期性規則、開始日期和儲存的交易範本
 * @table periodics
 */
export const periodics = pgTable('periodics', {
  /** @type {string} 週期性唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),

  /** @type {string} 所屬帳本 ID (外鍵) */
  ledgerId: uuid('ledger_id').references(() => ledgers.id, { onDelete: 'cascade' }).notNull(),

  // 基本資訊
  /** @type {string} 週期性規則 (RFC 5545 RRULE) */
  rrule: text('rrule').notNull(),

  /** @type {Date} 開始日期 */
  startDate: timestamp('start_date').notNull(),

  /** @type {jsonb} 儲存的交易範本 (JSON 格式) */
  savedTxnHeader: jsonb('saved_txn_header').$type<{
    name: string,
    iconPath: string,
    iconColor: string,
    datetime: Date,
    comment: string,
    settlementCurrency: string,
    exRateMap: Record<string, number>,
    txnDetails: {
      amount: number,
      currency: string,
      toBeCounted: boolean,
      categoryId: string,
      subcategoryId?: string,
      projectId?: string,
      accountInId?: string,
      accountOutId?: string
    }[]
  }>().notNull(), // 儲存的交易範本
  
  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),

  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type Periodic = typeof periodics.$inferSelect
export type NewPeriodic = typeof periodics.$inferInsert