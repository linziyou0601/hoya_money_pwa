import { pgTable, uuid, varchar, timestamp, integer } from 'drizzle-orm/pg-core'
import { ledgers } from './ledgers'

/**
 * 主分類資料表定義
 * 
 * @description 儲存交易主分類資料 (支出、收入、轉移等)
 * @table categories
 */
export const categories = pgTable('categories', {
  /** @type {string} 分類唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),

  /** @type {string} 所屬帳本 ID (外鍵) */
  ledgerId: uuid('ledger_id').references(() => ledgers.id, { onDelete: 'cascade' }).notNull(),

  // 基本資訊
  /** @type {string} 分類名稱 */
  name: varchar('name', { length: 100 }).notNull(),
  
  /** @type {string} 分類群組 (支出、收入、轉移) */
  group: varchar('group', { length: 50 }).default('支出'),
  
  // 顯示設定
  /** @type {string} 圖示路徑 */
  iconPath: varchar('icon_path', { length: 100 }).default('assets/accounts/coins.png'),
  
  /** @type {string} 圖示顏色 (HEX 格式) */
  iconColor: varchar('icon_color', { length: 9 }).default('#00aec4'),

  /** @type {number} 排序順序 (-1 表示自動排序) */
  order: integer('order').default(-1),

  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),
  
  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

/**
 * 子分類資料表定義
 * 
 * @description 儲存交易子分類資料，用於更細緻的分類管理
 * @table subcategories
 */
export const subcategories = pgTable('subcategories', {
  /** @type {string} 子分類唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),

  /** @type {string} 所屬主分類 ID (外鍵) */
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'cascade' }).notNull(),

  // 基本資訊
  /** @type {string} 子分類名稱 */
  name: varchar('name', { length: 100 }).notNull(),

  /** @type {number} 排序順序 (-1 表示自動排序) */
  order: integer('order').default(-1),

  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),

  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type Category = typeof categories.$inferSelect
export type NewCategory = typeof categories.$inferInsert
export type Subcategory = typeof subcategories.$inferSelect
export type NewSubcategory = typeof subcategories.$inferInsert