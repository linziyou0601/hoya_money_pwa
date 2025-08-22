import { boolean, jsonb, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { ledgers } from './ledgers'
import type { TransactionFilterCriteria } from '~/types/transaction'
import type { HierarchyNodeType } from '~/types/report'

/**
 * 報表節點資料表
 * 
 * @description 儲存報表節點資訊，包含節點名稱、顏色類型和子節點列表
 * @table report_criteria
 */
export const reportCriteria = pgTable('report_criteria', {
  /** @type {string} 報表節點唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),
  
  /** @type {string} 所屬帳本 ID (外鍵) */
  ledgerId: uuid('ledger_id').references(() => ledgers.id, { onDelete: 'cascade' }).notNull(),
  
  // 基本資訊
  /** @type {jsonb} 節點階層結構 (JSON 格式) */
  hierarchy: jsonb('hierarchy').$type<HierarchyNodeType>().default({
    name: 'Report',
    colorType: 'yellow',
    children: []
  }),

  /** @type {string} 報表週期類型 (MONTHLY, YEARLY) */
  periodType: varchar('period_type', { length: 20 }).default('YEARLY'),

  /** @type {string} 報表群組類型 (ACCOUNT, CATEGORY) */
  groupType: varchar('group_type', { length: 20 }).default('ACCOUNT'),
  
  /** @type {boolean} 是否計入排除總額的帳戶 */
  forceIncludeAccount: boolean('force_include_account').default(true),

  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),

  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

/**
 * 統計設定資料表
 * 
 * @description 儲存統計設定資訊，包含統計名稱、交易篩選條件和時間範圍
 * @table statistic_settings
 */
export const statisticSettings = pgTable('statistic_settings', {
  /** @type {string} 統計設定唯一識別碼 (UUID) */
  id: uuid('id').primaryKey().defaultRandom(),

  /** @type {string} 所屬帳本 ID (外鍵) */
  ledgerId: uuid('ledger_id').references(() => ledgers.id, { onDelete: 'cascade' }).notNull(),
  
  // 基本資訊
  /** @type {string} 統計名稱 */
  name: varchar('name', { length: 100 }).notNull(),

  /** @type {string} 交易篩選條件 */
  searchText: varchar('search_text', { length: 200 }).default(''),

  /** @type {jsonb} 交易篩選條件 (JSON 格式) */
  txnFilterCriterion: jsonb('txn_filter_criterion').$type<TransactionFilterCriteria>().default({
    isRange: false,
    dayRange: 0,
    startDate: null,
    endDate: null,
    accountIds: [],
    categoryIds: [],
    projectIds: [],
    lowerBound: null,
    upperBound: null
  }),
  
  // 系統欄位
  /** @type {Date} 建立時間 */
  createdAt: timestamp('created_at').defaultNow(),

  /** @type {Date} 最後更新時間 */
  updatedAt: timestamp('updated_at').defaultNow()
})

export type ReportCriterion = typeof reportCriteria.$inferSelect
export type NewReportCriterion = typeof reportCriteria.$inferInsert
export type StatisticSetting = typeof statisticSettings.$inferSelect
export type NewStatisticSetting = typeof statisticSettings.$inferInsert