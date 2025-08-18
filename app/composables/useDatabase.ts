import type { PgTransaction } from 'drizzle-orm/pg-core'
import { computed, readonly, ref, shallowRef } from 'vue'
import type { DrizzleDatabase } from '~/database'
import { closeDatabase, executeSql, getDatabase, schema, setDatabaseUserKey } from '~/database'
import { runAllMigrations } from '~/database/migrate'
import type { LegacyData, LegacyTxnHeader } from '~/types/legacyData'
import { APP_EVENTS, eventBus } from '~/utils/events'
import type { CategoryMap, SubCategoryMap } from '~/utils/options'
import { DEFAULT_CATEGORY_LIST, LEGACY_COLORABLE_ICON_MAP } from '~/utils/options'


/* --------------------------------------------------
 * 資料初始化及設定功能
 * -------------------------------------------------- */
// 確保資料庫只初始化一次的 Promise（提前宣告以避免 TDZ）
let initPromise: Promise<void> | null = null
// 確保事件監聽只註冊一次
let hasRegisteredSwitchUserListener = false
// 避免重複執行資料表遷移
let migrationPromise: Promise<void> | null = null
// 避免重複執行切換資料庫
let switchPromise: Promise<void> | null = null

// 不使用響應式變數來存儲 Drizzle 實例，因為它本身不應是響應式的，我們只關心其是否存在
const dbInstance = shallowRef<DrizzleDatabase | null>(null)

// 響應式變數
const isLoading = ref(true)
const error = shallowRef<Error | null>(null)
const isInitialized = ref(false)
const currentUserKey = ref<string>('anon')

/**
 * 初始化資料庫實例
 * 
 * @description 建立 Drizzle 資料庫連線並執行必要的遷移
 * @returns Promise，初始化完成後 resolve
 */
async function initializeDatabase(): Promise<void> {
  try {
    const database = await getDatabase()
    dbInstance.value = database
    await checkMigrations()
    isInitialized.value = true
    console.log('✓ Database initialized for user:', currentUserKey.value)
  } catch (err) {
    error.value = err as Error
    console.error('✗ Failed to initialize database:', err)
    throw err
  } finally {
    isLoading.value = false
  }
}

/**
 * 切換使用者資料庫
 * 
 * @description 為不同使用者提供獨立的資料庫實例，確保資料隔離
 * @param userKey - 使用者識別碼（未登入則使用 'anon'）
 * @returns Promise，切換完成後 resolve
 */
async function switchDatabaseForUser(userKey: string): Promise<void> {
  // 若已有切換中的流程，等待完成後再確認是否仍需切換
  if (switchPromise) {
    await switchPromise
  }

  // 如果已經是同一個使用者
  if (currentUserKey.value === userKey) {
    // 已初始化：不需要切換
    if (isInitialized.value) {
      console.log('Already the same user, and database is already initialized, return')
      return
    }
    // 尚在初始化中：等待當前初始化完成，避免關閉中的競態
    if (initPromise) {
      console.log('Already the same user, waiting for existing initialization to complete')
      await initPromise
      return
    }
  }

  // 切換資料庫
  switchPromise = (async () => {
    console.log(`Switching database from ${currentUserKey.value} to ${userKey}`)
    
    // 設定新的使用者資料庫路徑
    setDatabaseUserKey(userKey)
    currentUserKey.value = userKey
    
    // 重置所有狀態
    isInitialized.value = false
    isLoading.value = true
    error.value = null
    
    // 關閉舊的資料庫連線
    await closeDatabase()
    
    // 重新初始化新的資料庫實例
    await initializeDatabase()
  })()

  try {
    await switchPromise
  } finally {
    switchPromise = null
  }
}


/**
 * 檢查資料庫是否已經遷移，如果沒有遷移或欄位不完整，則執行遷移或重新遷移
 * 
 * @returns Promise<boolean> 是否已經遷移
 */
async function checkMigrations(): Promise<boolean> {
  // 確保同一時間只有一個遷移流程在執行
  if (!migrationPromise) {
    migrationPromise = (async () => {
      try {
        await executeMigrations()
      } finally {
        migrationPromise = null
      }
    })()
  }
  await migrationPromise
  return true
}

/**
 * 執行資料庫遷移
 * 
 * @description 執行所有未完成的 Schema 遷移
 * @returns Promise，遷移完成後 resolve
 */
async function executeMigrations(): Promise<void> {
  try {
    console.log('Running database migrations...')
    await getDatabase()
    await runAllMigrations(executeSql)
    console.log('✓ Database migrations completed successfully')
  } catch (error) {
    console.error('✗ Failed to run migrations:', error)
    throw error
  }
}

/**
 * 重設資料庫
 * 
 * @description 清空所有資料並重新建立 Schema
 * @returns Promise，重設完成後 resolve
 */
async function resetDatabase({
  tx,
  includeProfile = true,
  includeAnnouncements = true,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx?: PgTransaction<any, any, any>,
  includeProfile?: boolean,
  includeAnnouncements?: boolean,
}): Promise<void> {
  try {
    console.log('Resetting database...')

    const dbTxn = tx ?? await getDatabase()

    // 依照外鍵關係順序刪除表格
    await dbTxn.delete(schema.txnDetails)
    await dbTxn.delete(schema.txnHeaders)
    await dbTxn.delete(schema.subcategories)
    await dbTxn.delete(schema.categories)
    await dbTxn.delete(schema.accounts)
    await dbTxn.delete(schema.projects)
    await dbTxn.delete(schema.periodics)
    await dbTxn.delete(schema.reportCriteria)
    await dbTxn.delete(schema.statisticSettings)
    await dbTxn.delete(schema.ledgers)

    // 依照參數決定是否刪除 profile 和 announcements
    if (includeProfile) await dbTxn.delete(schema.profile)
    if (includeAnnouncements) await dbTxn.delete(schema.announcements)
    
    console.log('✓ Database reset completed successfully')
  } catch (error) {
    console.error('✗ Failed to reset database:', error)
    throw error
  }
}


/* --------------------------------------------------
 * 資料遷移功能
 * -------------------------------------------------- */
/**
 * 匯入預設分類至指定帳本
 * 
 * @param ledgerId - 目標帳本 ID
 * @param locale - 語言代碼
 * @returns Promise，匯入完成後 resolve
 */
async function importDefaultCategories(ledgerId: string, locale: string): Promise<void> {
  if (!isInitialized.value || !dbInstance.value) throw new Error('Database not initialized')

  console.log('Importing default categories...')
  // 動態匯入以避免循環依賴
  const { useCategories: _useCategories } = await import('~/composables/useCategories')
  const { add: addCategory, addChild: addSubcategory } = useCategories()

  // 遍歷所有預設分類
  for (const categoryData of DEFAULT_CATEGORY_LIST) {
    // 建立主分類
    const categoryId = await addCategory({
      ledgerId,
      name: (categoryData[locale as keyof CategoryMap] ?? categoryData.zh_TW) as string,
      group: categoryData.group,
      iconPath: categoryData.iconPath,
      order: categoryData.order
    })

    if (!categoryId) throw new Error(`Failed to create category: ${categoryData.zh_TW}`)

    // 建立子分類
    for (const subCategory of categoryData.child) {
      const subCategoryId = await addSubcategory({
        categoryId,
        name: (subCategory[locale as keyof SubCategoryMap] ?? subCategory.zh_TW) as string,
        order: subCategory.order
      })
      
      if (!subCategoryId) throw new Error(`Failed to create subcategory: ${subCategory.zh_TW}`)
    }
  }
  console.log('✓ Import default categories completed')
}

/**
 * 匯入舊版應用程式資料
 * 
 * @param legacyData - 舊版應用程式匯出的完整資料結構
 * @returns Promise，匯入完成後 resolve
 */
async function importLegacyData({
  legacyData,
  onProgress,
}: {
  legacyData: LegacyData,
  onProgress?: (completed: number, total: number) => void
}): Promise<void> {
  if (!isInitialized.value || !dbInstance.value) throw new Error('Database not initialized')

  // 動態匯入 composable 函數以避免循環依賴
  const { useProfile: _useProfile } = await import('~/composables/useProfile')
  const { useLedgers: _useLedgers } = await import('~/composables/useLedgers')
  const { useAccounts: _useAccounts } = await import('~/composables/useAccounts')
  const { useCategories: _useCategories } = await import('~/composables/useCategories')
  const { useProjects: _useProjects } = await import('~/composables/useProjects')
  const { usePeriodics: _usePeriodics } = await import('~/composables/usePeriodics')
  const { useTransactions: _useTransactions } = await import('~/composables/useTransactions')

  const { getCurrentProfile } = _useProfile()
  const { add: addLedger } = _useLedgers()
  const { add: addAccount } = _useAccounts()
  const { add: addCategory, addChild: addSubcategory } = _useCategories()
  const { add: addProject } = _useProjects()
  const { add: addPeriodic } = _usePeriodics()
  const { addBatch: addBatchTransaction } = _useTransactions()

  // 重設資料庫，避免舊資料影響
  await resetDatabase({
    includeProfile: false,
    includeAnnouncements: false,
  })

  // 確保個人檔案存在
  console.log('Import legacy data [1/7] Ensure profile exists')
  await getCurrentProfile()

  // 建立預設帳本
  console.log('Import legacy data [2/7] Create ledger')
  const ledgerId: string | undefined = await addLedger({
    name: 'Imported ledger',
    description: 'Imported from legacy Android data',
    currency: 'TWD',
    isDefault: true
  })
  if (!ledgerId) throw new Error('Failed to create ledger')

  // ID 對應表
  const accountIdCurrencyMap: { [key: string]: string } = {}
  const accountIdMap: { [key: string]: string } = {}
  const categoryIdMap: { [key: string]: string } = {}
  const subcategoryIdMap: { [key: string]: string } = {}
  const projectIdMap: { [key: string]: string } = {}
  const periodicIdMap: { [key: string]: string } = {}
  const txnHeaderIdMap: { [key: string]: string } = {}

  /**
   * 重新計算並清理匯率對照表
   * 
   * @description 根據交易明細中實際使用的貨幣重新計算匯率，移除未使用的匯率項目，確保資料的一致性和簡潔性
   * @param exRateMap - 原始匯率對照表
   * @param txnHeader - 交易標頭資料，包含所有交易明細
   * @returns 清理後的匯率對照表，只包含實際使用的貨幣對
   */
  const recalculateExRateMap = (exRateMap: Record<string, number>, txnHeader: LegacyTxnHeader): Record<string, number> => {
    const newExRateMap: Record<string, number> = {
      ...exRateMap,
    }

    // 取得所有使用的匯率
    const keys: string[] = txnHeader.txnDetails?.map(detail => {
      const accountInCurrency = detail.in_account_id ? accountIdCurrencyMap[detail.in_account_id] : undefined
      const accountOutCurrency = detail.out_account_id ? accountIdCurrencyMap[detail.out_account_id] : undefined
      return [
        `${detail.currency}${txnHeader.settlementCurrency}`,
        `${detail.currency}${detail.currency}`,
        accountInCurrency ? `${detail.currency}${accountInCurrency}` : undefined,
        accountOutCurrency ? `${detail.currency}${accountOutCurrency}` : undefined
      ]
    }).flat().filter(Boolean) as string[]

    // 補上所有已知匯率
    for (const detail of txnHeader.txnDetails ?? []) {
      if (detail.in_account_id) {
        newExRateMap[`${detail.currency}${accountIdCurrencyMap[detail.in_account_id]}`] = detail.exRateIn ?? 1
      }
      if (detail.out_account_id) {
        newExRateMap[`${detail.currency}${accountIdCurrencyMap[detail.out_account_id]}`] = detail.exRateOut ?? 1
      }
      newExRateMap[`${detail.currency}${detail.currency}`] = 1
    }

    // 清理沒有使用的匯率
    return Object.fromEntries(
      Object.entries(newExRateMap).filter(([key]) => keys.includes(key))
    ) as { [key: string]: number }
  }

  // 匯入帳戶
  console.log('Import legacy data [3/7] Import accounts')
  if (legacyData.accounts) {
    for (const account of legacyData.accounts) {
      const accountId = await addAccount({
        ledgerId,
        name: account.name,
        currency: account.currency,
        group: account.group,
        comment: account.comment,
        initialBalance: account.initialBalance,
        billClosingDay: account.billClosingDay,
        paymentDueDay: account.paymentDueDay,
        iconPath: LEGACY_COLORABLE_ICON_MAP[account.iconPath] ?? account.iconPath,
        iconColor: account.iconColor,
        order: account.order,
        toBeCounted: account.toBeCounted,
        toBeShown: account.toBeShown
      })
      if (!accountId) throw new Error('Failed to create account')
      accountIdCurrencyMap[account._id] = account.currency
      accountIdMap[account._id] = accountId
    }
  }
  onProgress?.(15, 100)

  // 匯入分類和子分類
  console.log('Import legacy data [4/7] Import categories and subcategories')
  if (legacyData.categories) {
    for (const category of legacyData.categories) {
      const categoryId = await addCategory({
        ledgerId,
        name: category.name,
        group: category.group,
        iconPath: LEGACY_COLORABLE_ICON_MAP[category.iconPath] ?? category.iconPath,
        iconColor: category.iconColor,
        order: category.order
      })
      if (!categoryId) throw new Error('Failed to create category')
      categoryIdMap[category._id] = categoryId

      for (const subCategory of category.subCategories) {
        const subCategoryId = await addSubcategory({
          categoryId,
          name: subCategory.name,
          order: subCategory.order
        })
        if (!subCategoryId) throw new Error('Failed to create subcategory')
        subcategoryIdMap[subCategory._id] = subCategoryId
      }
    }
  }
  onProgress?.(40, 100)

  // 匯入專案
  console.log('Import legacy data [5/7] Import projects')
  if (legacyData.projects) {
    for (const project of legacyData.projects) {
      const projectId = await addProject({
        ledgerId,
        name: project.name,
        currency: project.currency,
        iconPath: LEGACY_COLORABLE_ICON_MAP[project.iconPath] ?? project.iconPath,
        iconColor: project.iconColor,
        periodic: {
          type: project.periodic.type,
          start: project.periodic.start ? new Date(project.periodic.start) : undefined,
          end: project.periodic.end ? new Date(project.periodic.end) : undefined,
          startDay: project.periodic.startDay
        },
        totalBudget: project.totalBudget,
        typeBudgets: Object.fromEntries(Object.entries(project.typeBudgets ?? {}).map(([key, value]) => [
          categoryIdMap[key] ?? undefined,
          value
        ]).filter(([key]) => key !== undefined)),
        threshold: project.threshold,
        avgPerDay: project.avgPerDay,
        toBeShown: project.toBeShown,
        order: project.order
      })
      if (!projectId) throw new Error('Failed to create project')
      projectIdMap[project._id] = projectId
    }
  }
  onProgress?.(50, 100)

  // 匯入週期性交易
  console.log('Import legacy data [6/7] Import periodic transactions')
  if (legacyData.periodics) {
    for (const periodic of legacyData.periodics) {
      const periodicId = await addPeriodic({
        ledgerId,
        rrule: periodic.rrule,
        startDate: new Date(periodic.startDate),
        savedTxnHeader: {
          name: periodic.savedTxnHeader.name,
          iconPath: LEGACY_COLORABLE_ICON_MAP[periodic.savedTxnHeader.iconPath] ?? periodic.savedTxnHeader.iconPath,
          iconColor: periodic.savedTxnHeader.iconColor,
          datetime: new Date(periodic.savedTxnHeader.datetime),
          comment: periodic.savedTxnHeader.comment,
          settlementCurrency: periodic.savedTxnHeader.settlementCurrency,
          exRateMap: recalculateExRateMap(periodic.savedTxnHeader.exRateMap ?? {}, periodic.savedTxnHeader),
          txnDetails: (periodic.savedTxnHeader.txnDetails??[]).map(txnDetail => ({
            amount: txnDetail.amount,
            currency: txnDetail.currency,
            toBeCounted: txnDetail.toBeCounted ?? true,
            categoryId: categoryIdMap[txnDetail.category_id]!,
            subcategoryId: txnDetail.sub_category_id ? subcategoryIdMap[txnDetail.sub_category_id] : undefined,
            projectId: txnDetail.project_id ? projectIdMap[txnDetail.project_id] : undefined,
            accountInId: txnDetail.in_account_id ? accountIdMap[txnDetail.in_account_id] : undefined,
            accountOutId: txnDetail.out_account_id ? accountIdMap[txnDetail.out_account_id] : undefined
          })) ?? []
        }
      })
      if (!periodicId) throw new Error('Failed to create periodic')
      periodicIdMap[periodic._id] = periodicId
    }
  }
  onProgress?.(60, 100)


  // 匯入交易
  console.log('Import legacy data [7/7] Import transaction data')
  if (legacyData.txnHeaders) {
    const txnHeaderIds = await addBatchTransaction(legacyData.txnHeaders.map(txnHeader => ({
      ledgerId,
      periodicId: txnHeader.periodic_id ? periodicIdMap[txnHeader.periodic_id] : undefined,
      name: txnHeader.name,
      iconPath: LEGACY_COLORABLE_ICON_MAP[txnHeader.iconPath] ?? txnHeader.iconPath,
      iconColor: txnHeader.iconColor,
      datetime: new Date(txnHeader.datetime),
      comment: txnHeader.comment,
      settlementCurrency: txnHeader.settlementCurrency,
      exRateMap: recalculateExRateMap(txnHeader.exRateMap ?? {}, txnHeader),
      details: (txnHeader.txnDetails??[]).map(txnDetail => ({
        amount: txnDetail.amount,
        currency: txnDetail.currency,
        toBeCounted: txnDetail.toBeCounted ?? true,
        categoryId: categoryIdMap[txnDetail.category_id]!,
        subcategoryId: txnDetail.sub_category_id ? subcategoryIdMap[txnDetail.sub_category_id] : undefined,
        projectId: txnDetail.project_id ? projectIdMap[txnDetail.project_id] : undefined,
        accountInId: txnDetail.in_account_id ? accountIdMap[txnDetail.in_account_id] : undefined,
        accountOutId: txnDetail.out_account_id ? accountIdMap[txnDetail.out_account_id] : undefined
      })) ?? []
    })), {
      batchSize: 1000,
      onProgress: (completed: number, totalCount: number) => {
        console.log(`Import legacy data [7/7] Import transaction data (${completed}/${totalCount})`)
        onProgress?.(60 + (completed / totalCount) * 40, 100)
      }
    })
    if ((txnHeaderIds?.length ?? 0) === 0) throw new Error('Failed to create transaction')
    for (let i = 0; i < txnHeaderIds.length; i++) {
      txnHeaderIdMap[legacyData.txnHeaders[i]!._id] = txnHeaderIds[i]!
    }
  }
  onProgress?.(100, 100)

  console.log('✓ Import legacy data completed')
  eventBus.emit(APP_EVENTS.RELOAD_LEDGER_DATA)
}


/**
 * 統一的資料庫管理 Composable
 *
 * @description 提供完整的資料庫管理功能，包括：
 * - 響應式的 Drizzle 資料庫實例存取
 * - 多使用者資料隔離
 * - Schema 遷移管理
 * - 資料遷移功能（舊版匯入、預設分類等）
 * - 統一的初始化和錯誤處理
 */
export function useDatabase() {
  // 確保初始化 Promise 存在
  if (!initPromise) {
    initPromise = initializeDatabase()
  }

  // 監聽資料庫切換事件
  if (!hasRegisteredSwitchUserListener) {
    eventBus.on(APP_EVENTS.SWITCH_DATABASE_USER, async (...args: unknown[]) => {
      const { userKey, needToReload } = args[0] as { userKey: string, needToReload?: boolean }
      const isSameUser = currentUserKey.value === userKey
      await switchDatabaseForUser(userKey)

      if (!isSameUser && needToReload !== false) {
        console.log('✓ Database switched, trigger reload ledger data')
        await eventBus.emitAsync(APP_EVENTS.RELOAD_LEDGER_DATA)
      } else {
        console.log('✓ Database switched, but no need to reload')
      }
    })
    hasRegisteredSwitchUserListener = true
  }

  return {
    // 基礎狀態
    db: computed(() => dbInstance.value),
    isLoading: computed(() => isLoading.value),
    error: computed(() => error.value),
    isInitialized: computed(() => isInitialized.value),

    // Schema 訪問
    drizzleSchema: schema,

    // 初始化相關
    initDatabasePromise: readonly(initPromise),
    checkMigrations,
    executeMigrations,
    resetDatabase,

    // 資料遷移功能
    importDefaultCategories,
    importLegacyData,
  }
}
