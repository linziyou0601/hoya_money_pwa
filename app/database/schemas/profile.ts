import { boolean, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'

/**
 * 使用者偏好設定介面
 * 
 * @interface UserPreferences
 * @property {number} firstDayOfWeek - 一週的第一天，0=週日，1=週一
 * @property {string} currency - 預設貨幣代碼 (ISO 4217)，預設 'TWD'
 * @property {string} language - 介面語言，預設 'zh-TW'
 * @property {string} theme - 主題設定 (light/dark/system)，預設 'system'
 * @property {string} agreementAgreed - 同意條款版本，預設 '1.0.0'
 */
export interface UserPreferences {
  firstDayOfWeek: number
  currency: string
  language: string
  theme: string
  agreementAgreed: string
  showBalance: boolean
}

/**
 * 個人設定（單列）
 * 
 * @description 儲存使用者基本資料、偏好設定和系統相關資訊
 * @table profile
 */
export const profile = pgTable('profile', {
  /** @type {string} 使用者唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),
  
  /** @type {string} 電子郵件地址 (唯一) */
  email: varchar('email', { length: 255 }).notNull(),
  
  /** @type {string | null} 使用者顯示名稱 */
  displayName: varchar('display_name', { length: 100 }),
  photoURL: text('photo_url'),
  
  /** @type {UserPreferences} 額外偏好設定 (JSON 格式) */
  preferences: jsonb('preferences').$type<UserPreferences>().default({
    firstDayOfWeek: 0,
    currency: 'TWD',
    language: 'zh-TW',
    theme: 'system',
    agreementAgreed: '1.0.0',
    showBalance: true
  }),
  
  /** @type {boolean} 使用者是否啟用 */
  isActive: boolean('is_active').default(true),
  
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),
  
  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow(),
  lastLoginAt: timestamp('last_login_at')
})

export type Profile = typeof profile.$inferSelect
export type NewProfile = typeof profile.$inferInsert