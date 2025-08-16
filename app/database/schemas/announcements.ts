import { date, jsonb, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'

/**
 * 公告資料表定義
 * 
 * @description 儲存公告資訊，支援多語言顯示
 * @table announcements
 */
export const announcements = pgTable('announcements', {
  /** @type {string} 公告唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),

  // 多語言支援
  /** @type {jsonb} 英文公告 (JSON 格式) */
  en: jsonb('en').$type<{ title: string | null, content: string | null }>().default({ title: null, content: null }),

  /** @type {jsonb} 簡體中文公告 (JSON 格式) */
  zh_CN: jsonb('zh_cn').$type<{ title: string | null, content: string | null }>().default({ title: null, content: null }),

  /** @type {jsonb} 繁體中文公告 (JSON 格式) */
  zh_TW: jsonb('zh_tw').$type<{ title: string | null, content: string | null }>().default({ title: null, content: null }),
  
  // 公告類型
  /** @type {string} 公告類型 (ISSUE, FIXED, FEATURE, UPDATE, OTHER) */
  type: varchar('type', { length: 20 }).default('OTHER'),

  /** @type {string} 公告等級 (NORMAL, MODERATE, HIGH, CRITICAL) */
  level: varchar('level', { length: 20 }).default('NORMAL'),
  
  // 時間設定
  /** @type {Date} 開始日期 */
  startDate: date('start_date'),

  /** @type {Date} 結束日期 */
  endDate: date('end_date'),
  
  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),

  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type Announcement = typeof announcements.$inferSelect
export type NewAnnouncement = typeof announcements.$inferInsert