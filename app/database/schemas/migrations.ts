import { pgTable, timestamp, varchar } from 'drizzle-orm/pg-core'

/**
 * 遷移記錄
 * 
 * @description 儲存遷移記錄
 * @table migrations
 */
export const migrations = pgTable('migrations', {
  /** @type {string} 遷移唯一識別碼 */
  id: varchar('id', { length: 200 }).primaryKey(),
  
  /** @type {Date} 遷移時間 */
  createdAt: timestamp('applied_at').defaultNow(),
})

export type Migration = typeof migrations.$inferSelect
export type NewMigration = typeof migrations.$inferInsert