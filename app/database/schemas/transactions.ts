import { boolean, doublePrecision, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { accounts } from './accounts'
import { categories, subcategories } from './categories'
import { ledgers } from './ledgers'
import { periodics } from './periodics'
import { projects } from './projects'

/**
 * 交易標頭資料表定義
 * 
 * @description 儲存交易標頭資訊，包含交易基本資訊和多類別結算設定
 * @table txn_headers
 */
export const txnHeaders = pgTable('txn_headers', {
  /** @type {string} 交易標頭唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),
  
  /** @type {string} 所屬帳本 ID (外鍵) */
  ledgerId: uuid('ledger_id').references(() => ledgers.id, { onDelete: 'cascade' }).notNull(),
  
  /** @type {string | null} 所屬定期交易 ID (外鍵) */
  periodicId: uuid('periodic_id').references(() => periodics.id, { onDelete: 'set null' }),
  
  // 基本資訊 (來自 hoya_money_pwa TxnHeader)

  /** @type {string} 交易別稱 */
  name: varchar('name', { length: 100 }).default(''),
  
  /** @type {string} 多類別交易圖示 */
  iconPath: varchar('icon_path', { length: 100 }).default('mdi:cart'),
  
  /** @type {string} 多類別交易顏色 */
  iconColor: varchar('icon_color', { length: 7 }).default('#b3cfe5'),
  
  /** @type {Date} 日期與時間 */
  datetime: timestamp('datetime').notNull(),
  
  /** @type {string} 備註 */
  comment: text('comment').default(''),
  
  // 多類別結算
  /** @type {string} 多類別結算貨幣 */
  settlementCurrency: varchar('settlement_currency', { length: 3 }).default('TWD'),
  
  /** @type {Record<string, number>} 多類別結算匯率 */
  exRateMap: jsonb('ex_rate_map').$type<{ [key: string]: number }>().default({}),
  
  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),
  
  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

/**
 * 交易詳細資料表定義
 * 
 * @description 儲存交易詳細資訊，包含交易金額和多類別結算設定
 * @table txn_details
 */
export const txnDetails = pgTable('txn_details', {
  /** @type {string} 交易詳細資料唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),
  
  /** @type {string} 所屬交易標頭 ID (外鍵) */
  txnHeaderId: uuid('txn_header_id').references(() => txnHeaders.id, { onDelete: 'cascade' }).notNull(),
  
  // 基本資訊 (來自 hoya_money_pwa TxnDetail)
  /** @type {number} 交易金額 */
  amount: doublePrecision('amount').notNull(),
  
  /** @type {string} 交易貨幣 */
  currency: varchar('currency', { length: 3 }).default('TWD'),
  
  /** @type {boolean} 是否計入統計 */
  toBeCounted: boolean('to_be_counted').default(true),
  
  // 關聯 FK (修正欄位名稱以符合關聯定義)
  /** @type {string} 所屬分類 ID (外鍵) */
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'restrict' }).notNull(),
  /** @type {string} 所屬子分類 ID (外鍵) */
  subcategoryId: uuid('subcategory_id').references(() => subcategories.id, { onDelete: 'set null' }),
  /** @type {string} 所屬專案 ID (外鍵) */
  projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
  /** @type {string} 轉入帳戶 ID (外鍵) */
  accountInId: uuid('account_in_id').references(() => accounts.id, { onDelete: 'restrict' }),
  /** @type {string} 轉出帳戶 ID (外鍵) */
  accountOutId: uuid('account_out_id').references(() => accounts.id, { onDelete: 'restrict' }),
  
  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),
  
  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type TxnHeader = typeof txnHeaders.$inferSelect
export type NewTxnHeader = typeof txnHeaders.$inferInsert
export type TxnDetail = typeof txnDetails.$inferSelect
export type NewTxnDetail = typeof txnDetails.$inferInsert