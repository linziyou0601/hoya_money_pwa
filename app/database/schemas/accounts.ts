import { boolean, doublePrecision, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { ledgers } from './ledgers'

/**
 * 帳戶資料表定義
 * 
 * @description 儲存帳戶基本資料、餘額和顯示設定
 * @table accounts
 */
export const accounts = pgTable('accounts', {
  /** @type {string} 帳戶唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),
  
  /** @type {string} 所屬帳本 ID (外鍵) */
  ledgerId: uuid('ledger_id').references(() => ledgers.id, { onDelete: 'cascade' }).notNull(),
  
  // 基本資訊 (來自 hoya_money_pwa Account)
  
  /** @type {string} 帳戶名稱 */
  name: varchar('name', { length: 100 }).notNull(),
  
  /** @type {string} 帳戶貨幣代碼 (ISO 4217) */
  currency: varchar('currency', { length: 3 }).default('TWD'),
  
  /** @type {string} 帳戶群組 (現金、銀行、信用卡等) */
  group: varchar('group', { length: 50 }).default('現金'),
  
  /** @type {string} 帳戶備註 */
  comment: text('comment').default(''),
  
  // 餘額設定
  
  /** @type {number} 初始餘額 */
  initialBalance: doublePrecision('initial_balance').default(0),
  
  // 信用卡設定
  
  /** @type {number} 帳單結算日 (1-31) */
  billClosingDay: integer('bill_closing_day').default(31),
  
  /** @type {number | null} 繳費到期日 (1-31) */
  paymentDueDay: integer('payment_due_day'),
  
  // 顯示設定
  
  /** @type {string} 圖示路徑 */
  iconPath: varchar('icon_path', { length: 100 }).default('assets/accounts/coins.png'),
  
  /** @type {string} 圖示顏色 (HEX 格式) */
  iconColor: varchar('icon_color', { length: 9 }).default('#00aec4'),
  
  /** @type {number} 排序順序 (-1 表示自動排序) */
  order: integer('order').default(-1),
  
  // 帳戶特性
  
  /** @type {boolean} 是否計入總額統計 */
  toBeCounted: boolean('to_be_counted').default(true),
  
  /** @type {boolean} 是否在介面中顯示 */
  toBeShown: boolean('to_be_shown').default(true),
  
  // 系統欄位
  
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),
  
  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type Account = typeof accounts.$inferSelect
export type NewAccount = typeof accounts.$inferInsert