import { boolean, doublePrecision, integer, jsonb, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { ledgers } from './ledgers'

/**
 * 專案資料表定義
 * 
 * @description 儲存專案資訊，包含專案名稱、貨幣、圖示設定、週期設定、預算設定和顯示設定
 * @table projects
 */
export const projects = pgTable('projects', {
  /** @type {string} 專案唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),

  /** @type {string} 所屬帳本 ID (外鍵) */
  ledgerId: uuid('ledger_id').references(() => ledgers.id, { onDelete: 'cascade' }).notNull(),

  // 基本資訊
  /** @type {string} 專案名稱 */
  name: varchar('name', { length: 100 }).notNull(),

  /** @type {string} 專案貨幣 (ISO 4217) */
  currency: varchar('currency', { length: 3 }).default('TWD'),

  /** @type {string} 專案圖示路徑 */
  iconPath: varchar('icon_path', { length: 100 }).default('assets/accounts/coins.png'),

  /** @type {string} 專案圖示顏色 */
  iconColor: varchar('icon_color', { length: 7 }).default('#00aec4'),
  
  // 週期設定
  /** @type {jsonb} 週期設定 (JSON 格式) */
  periodic: jsonb('periodic').$type<{
    type: '一次' | '每月' | '每年'
    start?: Date
    end?: Date
    startDay?: number
  }>().default({
    type: '每月',
    startDay: 1
  }),
  
  // 預算設定
  /** @type {number} 總預算 */
  totalBudget: doublePrecision('total_budget').default(0),

  /** @type {jsonb} 類別預算 (JSON 格式) */
  typeBudgets: jsonb('type_budgets').$type<{ [key: string]: number }>().default({}),

  /** @type {number} 警告閾值 */
  threshold: doublePrecision('threshold').default(0.3),

  /** @type {string} 每日平均模式 */
  avgPerDay: varchar('avg_per_day', { length: 20 }).default('固定金額'),
  
  // 顯示設定
  /** @type {boolean} 是否顯示 */
  toBeShown: boolean('to_be_shown').default(true),

  /** @type {integer} 排序 */
  order: integer('order').default(-1), // 排序
  
  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),

  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type Project = typeof projects.$inferSelect
export type NewProject = typeof projects.$inferInsert