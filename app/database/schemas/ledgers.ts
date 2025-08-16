import { boolean, doublePrecision, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'

/**
 * 帳本資料表定義
 * 
 * @description 儲存使用者的帳本資料，每個使用者可以有多個帳本
 * @table ledgers
 */
export const ledgers = pgTable('ledgers', {
  /** @type {string} 帳本唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),
  
  // 基本資訊
  /** @type {string} 帳本名稱 */
  name: varchar('name', { length: 100 }).notNull(),
  
  /** @type {string | null} 帳本描述 */ 
  description: text('description'),
  
  // 帳本設定
  /** @type {string} 預設貨幣代碼 (ISO 4217) */
  currency: varchar('currency', { length: 3 }).default('TWD'),
  
  /** @type {number} 初始餘額 */
  initialBalance: doublePrecision('initial_balance').default(0),
  
  // 顯示設定
  /** @type {string} 圖示路徑 */
  iconPath: varchar('icon_path', { length: 100 }).default('assets/accounts/coins.png'),
  
  /** @type {string} 圖示顏色 (HEX 格式) */
  iconColor: varchar('icon_color', { length: 9 }).default('#00aec4'),
  
  /** @type {number} 排序順序 */
  sortOrder: integer('sort_order').default(0),
  
  // 狀態
  /** @type {boolean} 帳本是否啟用 */
  isActive: boolean('is_active').default(true),
  
  /** @type {boolean} 是否為預設帳本 */
  isDefault: boolean('is_default').default(false),
  
  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),
  
  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type Ledger = typeof ledgers.$inferSelect
export type NewLedger = typeof ledgers.$inferInsert