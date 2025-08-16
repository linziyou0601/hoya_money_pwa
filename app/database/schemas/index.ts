/**
 * 資料庫 Schema 索引文件
 * 
 * @description 此文件統一管理所有資料庫 schema 和關聯關係
 * @fileoverview 匯出所有表格 schema 和 Drizzle ORM 關聯關係定義
 */

// 所有 import 語句放在頂部
import { relations } from 'drizzle-orm'
import { accounts } from './accounts'
import { categories, subcategories } from './categories'
import { ledgers } from './ledgers'
import { periodics } from './periodics'
import { projects } from './projects'
import { reportCriteria, statisticSettings } from './reports'
import { txnDetails, txnHeaders } from './transactions'

/**
 * 導出所有 schema 定義
 * 
 * @description 重新匯出所有表格 schema 以便在其他模組中使用
 */
export * from './accounts'
export * from './announcements'
export * from './categories'
export * from './ledgers'
export * from './periodics'
export * from './projects'
export * from './reports'
export * from './transactions'
export * from './profile'

/**
 * 帳本關聯關係
 * 
 * @description 定義帳本與其他實體之間的關聯關係
 * - 每個資料庫只有一個使用者的資料
 * - 一個帳本可以有多個帳戶、分類、專案等
 */
export const ledgersRelations = relations(ledgers, ({ many }) => ({
  accounts: many(accounts),
  categories: many(categories),
  periodics: many(periodics),
  projects: many(projects),
  txnHeaders: many(txnHeaders),
  reportCriteria: many(reportCriteria),
  statisticSettings: many(statisticSettings)
}))

/**
 * 專案關聯關係
 * 
 * @description 定義專案與帳本和交易詳情之間的關聯關係
 */
export const projectsRelations = relations(projects, ({ one, many }) => ({
  ledger: one(ledgers, {
    fields: [projects.ledgerId],
    references: [ledgers.id]
  }),
  txnDetails: many(txnDetails)
}))

/**
 * 帳戶關聯關係
 * 
 * @description 定義帳戶與帳本和交易詳情之間的關聯關係
 * - 帳戶可以作為交易的來源或目標
 */
export const accountsRelations = relations(accounts, ({ one, many }) => ({
  ledger: one(ledgers, {
    fields: [accounts.ledgerId],
    references: [ledgers.id]
  }),
  txnDetailsIn: many(txnDetails, { relationName: 'accountIn' }),
  txnDetailsOut: many(txnDetails, { relationName: 'accountOut' })
}))

/**
 * 分類關聯關係
 * 
 * @description 定義分類與帳本、子分類和交易詳情之間的關聯關係
 */
export const categoriesRelations = relations(categories, ({ one, many }) => ({
  ledger: one(ledgers, {
    fields: [categories.ledgerId],
    references: [ledgers.id]
  }),
  subcategories: many(subcategories),
  txnDetails: many(txnDetails)
}))

/**
 * 子分類關聯關係
 * 
 * @description 定義子分類與分類和交易詳情之間的關聯關係
 */
export const subcategoriesRelations = relations(subcategories, ({ one, many }) => ({
  category: one(categories, {
    fields: [subcategories.categoryId],
    references: [categories.id]
  }),
  txnDetails: many(txnDetails)
}))

/**
 * 週期性交易關聯關係
 * 
 * @description 定義週期性交易與帳本和交易標頭之間的關聯關係
 */
export const periodicsRelations = relations(periodics, ({ one, many }) => ({
  ledger: one(ledgers, {
    fields: [periodics.ledgerId],
    references: [ledgers.id]
  }),
  txnHeaders: many(txnHeaders)
}))

/**
 * 交易標頭關聯關係
 * 
 * @description 定義交易標頭與帳本、週期性交易和交易詳情之間的關聯關係
 */
export const txnHeadersRelations = relations(txnHeaders, ({ one, many }) => ({
  ledger: one(ledgers, {
    fields: [txnHeaders.ledgerId],
    references: [ledgers.id]
  }),
  periodic: one(periodics, {
    fields: [txnHeaders.periodicId],
    references: [periodics.id]
  }),
  txnDetails: many(txnDetails)
}))

/**
 * 交易詳情關聯關係
 * 
 * @description 定義交易詳情與所有相關實體之間的關聯關係
 * - 交易詳情連接交易標頭、帳戶、分類、子分類和專案
 */
export const txnDetailsRelations = relations(txnDetails, ({ one }) => ({
  txnHeader: one(txnHeaders, {
    fields: [txnDetails.txnHeaderId],
    references: [txnHeaders.id]
  }),
  accountIn: one(accounts, {
    fields: [txnDetails.accountInId],
    references: [accounts.id],
    relationName: 'accountIn'
  }),
  accountOut: one(accounts, {
    fields: [txnDetails.accountOutId],
    references: [accounts.id],
    relationName: 'accountOut'
  }),
  category: one(categories, {
    fields: [txnDetails.categoryId],
    references: [categories.id]
  }),
  subcategory: one(subcategories, {
    fields: [txnDetails.subcategoryId],
    references: [subcategories.id]
  }),
  project: one(projects, {
    fields: [txnDetails.projectId],
    references: [projects.id]
  })
}))

/**
 * 報表條件關聯關係
 * 
 * @description 定義報表條件與帳本之間的關聯關係
 */
export const reportCriteriaRelations = relations(reportCriteria, ({ one }) => ({
  ledger: one(ledgers, {
    fields: [reportCriteria.ledgerId],
    references: [ledgers.id]
  })
}))

/**
 * 統計設定關聯關係
 * 
 * @description 定義統計設定與帳本之間的關聯關係
 */
export const statisticSettingsRelations = relations(statisticSettings, ({ one }) => ({
  ledger: one(ledgers, {
    fields: [statisticSettings.ledgerId],
    references: [ledgers.id]
  })
}))