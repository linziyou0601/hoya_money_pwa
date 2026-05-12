import type { DrizzleDatabase } from '~/database'
import { schema } from '~/database'
import { eventBus, APP_EVENTS } from '~/utils/events'
import type {
  Ledger,
  Account,
  Category,
  Subcategory,
  Project,
  ReportCriterion,
  StatisticSetting,
  Periodic,
  TxnHeader,
  TxnDetail,
  Profile
} from '~/database/schemas'
import type { FileMeta } from '~/types/cloudStorage'
import { getDateFromIsoString } from '~/utils/utils'

/**
 * 備份快照元數據介面
 */
interface BackupSnapshotMeta {
  version: number
  exportedAt: string
  schemaVersion: number
  userId: string
  email: string
  /** 備份類型：sync（同步HEAD）或 snapshot（快照） */
  kind?: 'sync' | 'snapshot'
  /** 快照原因：manual（手動）或 auto（自動） */
  reason?: 'manual' | 'auto'
}

/**
 * 備份快照介面
 */
interface BackupSnapshot {
  meta: BackupSnapshotMeta
  tables: Record<string, unknown[]>
}

/**
 * 雲端與本地的關係
 *
 * - `local`：本地領先或與遠端紀錄一致（含「無遠端檔案」），無需動作
 * - `identical`：遠端較新，但內容雜湊與本地相同（孤兒上傳實際 land、或跨裝置巧合相同），可直接認領
 * - `remote`：遠端較新且內容與本地不同，caller 需介入（prompt 或自動下載）
 */
type RemoteSyncState = 'local' | 'identical' | 'remote'


/**
 * 取得使用者資料切片
 * 
 * @description 從資料庫中取得目前使用者的所有相關資料，包含帳本、帳戶、分類、交易等
 * @param db - Drizzle 資料庫實例
 * @returns 包含所有使用者資料的物件
 */
async function fetchUserSliceTableData(db: DrizzleDatabase) {
  const result: Record<string, unknown[]> = {}

  result.profile = await db.select().from(schema.profile)
  result.ledgers = await db.select().from(schema.ledgers)
  result.accounts = await db.select().from(schema.accounts)
  result.categories = await db.select().from(schema.categories)
  result.subcategories = await db.select().from(schema.subcategories)
  result.projects = await db.select().from(schema.projects)
  result.reportCriteria = await db.select().from(schema.reportCriteria)
  result.statisticSettings = await db.select().from(schema.statisticSettings)
  result.periodics = await db.select().from(schema.periodics)
  result.txnHeaders = await db.select().from(schema.txnHeaders)
  result.txnDetails = await db.select().from(schema.txnDetails)

  return result
}

/**
 * 備份管理 Composable
 * 
 * @description 提供完整的資料備份與還原功能，包含本地匯出、雲端同步等
 * @returns 備份相關的方法和狀態
 */
export function useBackup() {

  const { showSyncing, hideSyncing, showYesNo, hideYesNo, showLoading, updateLoading, hideLoading } = useDialog()
  const { db, isInitialized, resetDatabase } = useDatabase()
  const { accessToken, authUser } = useAuth()
  const { uploadFile, getFileMetas, getFileMeta, downloadFile, deleteFile } = useFirebaseStorageApi()
  const { getCurrentProfile } = useProfile()
  const { broadcastDataChange } = useBrowserSync()

  const BACKUP_VERSION = 2
  const SCHEMA_VERSION = 1


  /* ====================================================================================================
  * 標準備份功能
  * ==================================================================================================== */
  /**
   * 將目前資料庫資料匯出為 JSON 格式
   * 
   * @description 匯出目前登入使用者的所有資料，包含帳本、帳戶、分類、交易等
   * @returns 包含元數據和所有資料表的備份快照
   * @throws 當資料庫未初始化時拋出錯誤
   */
  const exportAsJson = async (): Promise<BackupSnapshot> => {
    const { id, email } = await getCurrentProfile()
    const tables = await fetchUserSliceTableData(db.value!)
    return {
      meta: {
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        schemaVersion: SCHEMA_VERSION,
        userId: id,
        email,
      },
      tables,
    }
  }

  /**
   * 下載備份檔案至本地
   * 
   * @description 將目前資料匯出為 JSON 檔案並觸發瀏覽器下載
   * @returns Promise，下載完成後 resolve
   * @throws 當資料庫未初始化時拋出錯誤
   */
  const downloadAsFile = async (): Promise<void> => {
    const snapshot = await exportAsJson()
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `hoya_money_backup_${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  /**
   * 從備份快照匯入資料至資料庫
   * 
   * @description 清空現有資料並從備份快照還原所有資料，會觸發跨瀏覽器同步
   * @param snapshot - 要匯入的備份快照
   * @returns Promise，匯入完成後 resolve
   * @throws 當資料庫未初始化時拋出錯誤
   */
  const importFromJson = async (
    snapshot: BackupSnapshot,
    onProgress?: (completed: number, total: number) => void
  ): Promise<void> => {
    const profile = await getCurrentProfile() // 確保 profile & db 存在
    const client = db.value!

    // 取得指定資料表的資料
    const getRows = <T>(table: string): T[] => {
      return snapshot.tables?.[table] as T[]
    }

    // 開交易，確保資料一致性
    await client.transaction(async (tx) => {
      // 小工具：大量資料分批寫入，避免參數過多導致驅動報錯
      const batchInsert = async <T>(rows: T[], inserter: (batch: T[]) => Promise<unknown>, batchSize = 200) => {
        for (let i = 0; i < rows.length; i += batchSize) {
          const batch = rows.slice(i, i + batchSize)
          if (batch.length > 0) {
            await inserter(batch)
          }
        }
      }
      // 依照外鍵關係順序（子表 → 父表）刪除表格
      await resetDatabase({
        tx,
        includeProfile: false,
        includeAnnouncements: false,
      })

      // --------------------------------------------- 匯入（父表 → 子表）---------------------------------------------
      // 帳本
      const insertLedgers = getRows<Ledger>('ledgers')
      if (insertLedgers.length > 0) {
        insertLedgers.forEach(ledger => {
          ledger.createdAt = getDateFromIsoString(ledger.createdAt) ?? null
          ledger.updatedAt = getDateFromIsoString(ledger.updatedAt) ?? null
        })
        await batchInsert(insertLedgers, (batch) => tx.insert(schema.ledgers).values(batch))
        onProgress?.(5, 100)
      }
      // 帳戶
      const insertAccounts = getRows<Account>('accounts')
      if (insertAccounts.length > 0) {
        insertAccounts.forEach(account => {
          account.createdAt = getDateFromIsoString(account.createdAt) ?? null
          account.updatedAt = getDateFromIsoString(account.updatedAt) ?? null
        })
        await batchInsert(insertAccounts, (batch) => tx.insert(schema.accounts).values(batch))
        onProgress?.(15, 100)
      }
      // 分類
      const insertCategories = getRows<Category>('categories')
      if (insertCategories.length > 0) {
        insertCategories.forEach(category => {
          category.createdAt = getDateFromIsoString(category.createdAt) ?? null
          category.updatedAt = getDateFromIsoString(category.updatedAt) ?? null
        })
        await batchInsert(insertCategories, (batch) => tx.insert(schema.categories).values(batch))
        onProgress?.(25, 100)
      }
      // 子分類
      const insertSubcategories = getRows<Subcategory>('subcategories')
      if (insertSubcategories.length > 0) {
        insertSubcategories.forEach(subcategory => {
          subcategory.createdAt = getDateFromIsoString(subcategory.createdAt) ?? null
          subcategory.updatedAt = getDateFromIsoString(subcategory.updatedAt) ?? null
        })
        await batchInsert(insertSubcategories, (batch) => tx.insert(schema.subcategories).values(batch))
        onProgress?.(35, 100)
      }
      // 專案
      const insertProjects = getRows<Project>('projects')
      if (insertProjects.length > 0) {
        insertProjects.forEach(project => {
          if (project.periodic) {
            project.periodic.start = getDateFromIsoString(project.periodic.start) ?? undefined
            project.periodic.end = getDateFromIsoString(project.periodic.end) ?? undefined
          }
          project.createdAt = getDateFromIsoString(project.createdAt) ?? null
          project.updatedAt = getDateFromIsoString(project.updatedAt) ?? null
        })
        await batchInsert(insertProjects, (batch) => tx.insert(schema.projects).values(batch))
        onProgress?.(45, 100)
      }
      // 報表設定
      const insertReportCriteria = getRows<ReportCriterion>('reportCriteria')
      if (insertReportCriteria.length > 0) {
        insertReportCriteria.forEach(reportCriteria => {
          reportCriteria.createdAt = getDateFromIsoString(reportCriteria.createdAt) ?? null
          reportCriteria.updatedAt = getDateFromIsoString(reportCriteria.updatedAt) ?? null
        })
        await batchInsert(insertReportCriteria, (batch) => tx.insert(schema.reportCriteria).values(batch))
        onProgress?.(50, 100)
      }
      // 統計設定
      const insertStatisticSettings = getRows<StatisticSetting>('statisticSettings')
      if (insertStatisticSettings.length > 0) {
        insertStatisticSettings.forEach(statisticSetting => {
          if (statisticSetting.txnFilterCriterion) {
            statisticSetting.txnFilterCriterion.startDate = getDateFromIsoString(statisticSetting.txnFilterCriterion.startDate) ?? undefined
            statisticSetting.txnFilterCriterion.endDate = getDateFromIsoString(statisticSetting.txnFilterCriterion.endDate) ?? undefined
          }
          statisticSetting.createdAt = getDateFromIsoString(statisticSetting.createdAt) ?? null
          statisticSetting.updatedAt = getDateFromIsoString(statisticSetting.updatedAt) ?? null
        })
        await batchInsert(insertStatisticSettings, (batch) => tx.insert(schema.statisticSettings).values(batch))
        onProgress?.(55, 100)
      }
      // 週期性
      const insertPeriodics = getRows<Periodic>('periodics')
      if (insertPeriodics.length > 0) {
        insertPeriodics.forEach(periodic => {
          periodic.startDate = getDateFromIsoString(periodic.startDate)!                             // 必須有值，否則會報錯
          periodic.savedTxnHeader.datetime = getDateFromIsoString(periodic.savedTxnHeader.datetime)! // 必須有值，否則會報錯
          periodic.createdAt = getDateFromIsoString(periodic.createdAt) ?? null
          periodic.updatedAt = getDateFromIsoString(periodic.updatedAt) ?? null
        })
        await batchInsert(insertPeriodics, (batch) => tx.insert(schema.periodics).values(batch))
        onProgress?.(60, 100)
      }
      // 交易標頭
      const insertTxnHeaders = getRows<TxnHeader>('txnHeaders')
      if (insertTxnHeaders.length > 0) {
        insertTxnHeaders.forEach(txnHeader => {
          txnHeader.datetime = getDateFromIsoString(txnHeader.datetime)! // 必須有值，否則會報錯
          txnHeader.createdAt = getDateFromIsoString(txnHeader.createdAt) ?? null
          txnHeader.updatedAt = getDateFromIsoString(txnHeader.updatedAt) ?? null
        })
        await batchInsert(insertTxnHeaders, (batch) => tx.insert(schema.txnHeaders).values(batch))
        onProgress?.(70, 100)
      }
      // 交易明細
      const insertTxnDetails = getRows<TxnDetail>('txnDetails')
      if (insertTxnDetails.length > 0) {
        insertTxnDetails.forEach(txnDetail => {
          txnDetail.createdAt = getDateFromIsoString(txnDetail.createdAt) ?? null
          txnDetail.updatedAt = getDateFromIsoString(txnDetail.updatedAt) ?? null
        })
        await batchInsert(insertTxnDetails, (batch) => tx.insert(schema.txnDetails).values(batch))
        onProgress?.(90, 100)
      }

      // 個人設定：若有 snapshot.tables.profile[0] 則以此更新本地個人設定
      const updateProfileRows = getRows<Profile>('profile')
      const updateProfile = updateProfileRows?.[0]
      if (updateProfile?.displayName !== undefined) {
        profile.displayName = updateProfile.displayName
      }
      if (updateProfile?.photoURL !== undefined) {
        profile.photoURL = updateProfile.photoURL
      }
      if (updateProfile?.preferences !== undefined) {
        profile.preferences = updateProfile.preferences
      }
      await tx.update(schema.profile).set(profile)
      onProgress?.(100, 100)
    })

    // 廣播資料變更並重新載入目前分頁資料
    broadcastDataChange()

    // 觸發目前分頁的資料重新載入 (不等待避免循環依賴)
    try {
      eventBus.emit(APP_EVENTS.RELOAD_LEDGER_DATA)
    } catch (e) {
      console.warn('Imported data, trigger reload ledger data failed:', e)
    }
  }

  /**
   * 檢查目前資料庫是否有任何資料
   * 
   * @description 檢查帳本和交易標頭是否存在，用於判斷是否需要遷移資料
   * @returns 若資料庫中有任何資料則回傳 true
   */
  const _hasAnyDataInCurrentDb = async (): Promise<boolean> => {
    if (!isInitialized.value || !db.value) return false

    const [accountsRows, projectsRows, headersRows] = await Promise.all([
      db.value.select().from(schema.accounts).limit(1),
      db.value.select().from(schema.projects).limit(1),
      db.value.select().from(schema.txnHeaders).limit(1),
    ])

    // 因為其他資料有可能預設帶入，所以只用這四個資料表來判斷
    return accountsRows.length > 0
        || projectsRows.length > 0
        || headersRows.length > 0
  }

  /**
   * 將匿名使用者資料遷移至目前登入使用者
   * 
   * @param onProgress - 進度條文字
   * @description 自動檢查匿名資料庫是否有資料，若有則自動覆蓋到目前登入帳號，無需用戶確認
   * @returns 是否成功執行遷移（true 表示有資料且成功遷移，false 表示無資料需要遷移）
   * @throws 當遷移過程發生錯誤時拋出錯誤
   */
  const migrateAnonToCurrentUser = async (onProgress?: (completed: number, total: number) => void): Promise<boolean> => {
    const uid = authUser.value?.uid
    if (!uid) return false

    // 切至 anon DB 檢查是否有資料
    console.log('Has logged in user, switch to anonymous DB to check if there is data')
    onProgress?.(5, 100)
    await eventBus.emitAsync(APP_EVENTS.SWITCH_DATABASE_USER, { userKey: 'anon', needToReload: false })
    const hasAnyDataInAnonDb = await _hasAnyDataInCurrentDb()
    const anonSnapshot = hasAnyDataInAnonDb ? await exportAsJson() : null

    // 切回使用者資料庫
    console.log('Switch back to user DB')
    onProgress?.(10, 100)
    await eventBus.emitAsync(APP_EVENTS.SWITCH_DATABASE_USER, { userKey: uid, needToReload: false })
    const hasAnyDataInUserDb = await _hasAnyDataInCurrentDb()

    // 如果匿名資料庫無資料，則直接返回
    if (!hasAnyDataInAnonDb) {
      // 切回使用者 DB
      console.log('✓ Anonymous DB has no data, skip overwrite')
      onProgress?.(100, 100)
      return false
    }

    // 如果使用者資料庫已有資料，則直接返回
    if (hasAnyDataInUserDb) {
      console.log('✓ User DB has data, skip overwrite')
      onProgress?.(100, 100)
      return false
    }

    // 如果匿名資料庫有資料，則自動進行覆蓋
    console.log('Overwrite anonymous DB data to user DB')
    if (anonSnapshot) {
      await importFromJson(anonSnapshot, (completed, total) => {
        onProgress?.(10 + (completed / total) * 90, 100)
      })
      console.log('✓ Anonymous DB data has been overwritten to user DB')
    } else {
      console.log('✓ Anonymous DB has no data, skip overwrite')
    }
    onProgress?.(100, 100) // 最後一次更新進度條
    return true
  }


  /* ====================================================================================================
  * Cloud Storage (appDataFolder) 專用
  * ==================================================================================================== */
  /**
   * 取得目前使用者 UID，若未登入則拋出錯誤
   * 
   * @returns 使用者 UID
   * @throws 當使用者未登入時拋出錯誤
   */
  const _getUidOrThrow = (): string => {
    const uid = authUser.value?.uid
    if (!uid) throw new Error('No auth user. Please sign in.')
    return uid
  }

  /**
   * 取得備份資料夾路徑
   * 路徑: hoya_money_v{version}/
   */
  const _getBackupFolder = () => `hoya_money_v${BACKUP_VERSION}`

  /**
   * 取得同步 HEAD 的完整路徑
   * 路徑: hoya_money_v{version}/sync_head.json
   */
  const _getSyncHeadPath = () => `${_getBackupFolder()}/sync_head.json`

  /**
   * 產生快照檔案路徑
   * 路徑: hoya_money_v{version}/{reason}_{timestamp}.json
   */
  const _getSnapshotPath = (reason: 'manual' | 'auto') => {
    const timestamp = Date.now()
    return `${_getBackupFolder()}/${reason}_${timestamp}.json`
  }
  
  /**
   * 取得備份最後修改時間的 localStorage 鍵值
   * 
   * @returns 用於存儲備份最後修改時間的鍵值
   */
  const _getBackupTimeKey = () => `hoya_money_backup_lastModified_v${BACKUP_VERSION}_${_getUidOrThrow()}`
  
  /**
   * 取得備份處理中的 localStorage 鍵值
   * 
   * @returns 用於存儲備份處理中的鍵值
   */
  const _getBackupProcessingKey = () => `hoya_money_backup_processing_${_getUidOrThrow()}`
  
  /**
   * 計算字串的 SHA-256 十六進位雜湊
   *
   * @param text - 要雜湊的字串
   * @returns 64 字元的小寫十六進位 hash 字串
   */
  const _sha256Hex = async (text: string): Promise<string> => {
    const buf = new TextEncoder().encode(text)
    const hash = await crypto.subtle.digest('SHA-256', buf)
    return Array.from(new Uint8Array(hash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
  }

  /**
   * 計算備份快照的內容雜湊
   *
   * @description 僅雜湊 tables，不雜湊 meta，因為 meta 含每次匯出都會變的 exportedAt。
   *   同一份資料在不同次匯出時應得到相同 hash，才能用來比對本地與雲端內容是否一致。
   * @param snapshot - 要雜湊的備份快照
   * @returns 內容雜湊
   */
  const _hashSnapshot = async (snapshot: BackupSnapshot): Promise<string> => {
    return _sha256Hex(JSON.stringify(snapshot.tables))
  }

  /**
   * 計算當下本地資料庫的內容雜湊
   *
   * @description 匯出快照 → 序列化 tables → SHA-256。給 checkRemoteSyncState 比對用。
   * @returns 本地當下資料的內容雜湊
   */
  const _computeLocalContentHash = async (): Promise<string> => {
    const snapshot = await exportAsJson()
    return _hashSnapshot(snapshot)
  }


  /* --------------------------------------------------
   * 備份檔案處理
   * -------------------------------------------------- */
  /**
   * 取得最後同步時間
   * 
   * @returns 最後同步時間，若從未同步則回傳 null
   */
  const getLastSyncTime = (): Date | null => {
    const lastSyncTime = localStorage.getItem(_getBackupTimeKey())
    if (!lastSyncTime) return null
    return getDateFromIsoString(lastSyncTime) ?? null
  }

  /**
   * 取得備份檔案的 metadata
   * @returns 備份檔案的 metadata，排序為從新到舊
   */
  const getBackupMetas = async (): Promise<FileMeta[]> => {
    const allFiles = await getFileMetas(_getBackupFolder())
    const snapshots = allFiles.filter(f => {
      const filename = f.id.split('/').pop() || ''
      return filename.startsWith('manual_') || filename.startsWith('auto_')
    })
    return snapshots.sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime())
  }

  /**
   * 上傳備份檔案至雲端
   * - Sync 模式: 固定檔名 sync_head.json，使用樂觀鎖防止衝突
   * - Snapshot 模式: 時間戳檔名 {reason}_{timestamp}.json，無衝突
   */
  const uploadToDrive = async (options?: {
    mode?: 'sync' | 'snapshot'
    reason?: 'manual' | 'auto'
  }): Promise<void> => {
    const mode = options?.mode ?? 'sync'
    const reason = options?.reason ?? 'manual'

    // 標記備份處理中，如果中途退出網頁，打開時會再執行一次
    if (mode === 'sync') {
      localStorage.setItem(_getBackupProcessingKey(), new Date().toISOString())
    }

    try {
      // 匯出備份檔案並標記 meta
      const baseSnapshot = await exportAsJson()
      const snapshot: BackupSnapshot = {
        meta: {
          ...baseSnapshot.meta,
          kind: mode === 'sync' ? 'sync' : 'snapshot',
          reason: mode === 'snapshot' ? reason : undefined,
        },
        tables: baseSnapshot.tables,
      }

      if (mode === 'sync') {
        // Sync 模式：檔名唯一，使用樂觀鎖防止衝突
        // 上傳前取得最新的 generation 作為樂觀鎖
        const currentMeta = await getFileMeta(_getSyncHeadPath())
        const currentVersion = currentMeta?.version

        // 直接上傳，全量覆蓋；附上 contentHash 供 checkRemoteSyncState 比對「遠端內容是否等於本地」
        const contentHash = await _hashSnapshot(snapshot)
        const res = await uploadFile(_getSyncHeadPath(), snapshot, {
          version: currentVersion ?? '0',
          contentHash,
        })

        if (!res.success) {
          console.error('Upload failed:', res.errorText)
          throw new Error(`Upload to Cloud Storage failed: ${res.errorText}`)
        }

        // 更新本地同步檔的修改時間（作為 last sync 標記）
        if (res.meta?.modifiedTime) {
          localStorage.setItem(_getBackupTimeKey(), res.meta.modifiedTime)
        }
      } else {
        // Snapshot 模式：保留上限（例如 20 份）
        const existings = await getBackupMetas()
        const MAX_KEEP = 20
        if (existings.length >= MAX_KEEP) {
          // 先保留最新 MAX_KEEP-1，剩餘刪掉
          const toDelete = existings.slice(MAX_KEEP - 1)
          for (const existing of toDelete) {
            await deleteFile(existing.id)
          }
        }

        const res = await uploadFile(_getSnapshotPath(reason), snapshot)
        if (!res.success) {
          console.error('Upload failed:', res.errorText)
          throw new Error(`Upload to Cloud Storage failed: ${res.errorText}`)
        }
      }
    } finally {
      // 清除備份處理中標記
      if (mode === 'sync') {
        localStorage.removeItem(_getBackupProcessingKey())
      }
    }
  }

  /**
   * 從雲端下載備份檔案
   * @returns 下載的備份檔案，若不存在則回傳 null
   */
  const downloadFromDrive = async (options?: {
    fileMeta?: FileMeta
    updateBackupTime?: boolean
  }): Promise<BackupSnapshot | null> => {
    const updateBackupTime = options?.updateBackupTime ?? true
    let fileInfo: FileMeta | null = options?.fileMeta ?? null

    // 如果沒有指定備份檔案，則檢查是否已有備份檔案
    if (!fileInfo) {
      // 預設下載同步 HEAD
      fileInfo = await getFileMeta(_getSyncHeadPath())
      if (!fileInfo) {
        console.log('No sync head found')
        return null
      }
    }
    const finalBackupId = fileInfo.id

    // 下載檔案
    const res = await downloadFile(finalBackupId)

    // 下載失敗則拋出錯誤
    if (!res.content) {
      console.error('✗ Download failed:', res.status, res.errorText)
      throw new Error(`Download from Cloud Storage failed: ${res.status} ${res.errorText}`)
    }

    // 解析備份檔案並更新本地備份檔案的修改時間(如果需要)
    console.log('✓ Download from Drive success')
    if (updateBackupTime && fileInfo?.modifiedTime) {
      console.log('✓ update backup meta with file modified time')
      localStorage.setItem(_getBackupTimeKey(), fileInfo.modifiedTime)
    }
    return res.content as BackupSnapshot
  }

  /**
   * 檢查雲端與本地的同步狀態
   *
   * @description 純查詢、無副作用。先看 modifiedTime 決定遠端是否比本地新，再用 contentHash
   *   區分內容是否一致。遠端不比本地新時直接視為 `local`，不進入 hash 比對。
   * @returns 同步狀態與雲端 modifiedTime；`local` 時 modifiedTime 可能無值
   */
  const checkRemoteSyncState = async (): Promise<{
    state: RemoteSyncState
    modifiedTime?: string
  }> => {
    try {
      // 僅檢查同步 HEAD 是否更新
      const existing = await getFileMeta(_getSyncHeadPath())
      if (!existing) {
        return { state: 'local' }
      }

      // 遠端不比本地新 → local 領先（或一致），無需動作
      const last = getLastSyncTime()
      const cloudTime = getDateFromIsoString(existing.modifiedTime)
      if (last && cloudTime && !isAfter(cloudTime, last)) {
        return { state: 'local' }
      }

      // 遠端較新，算本地 hash 跟雲端 contentHash 比對
      const localHash = await _computeLocalContentHash()
      if (existing.contentHash && existing.contentHash === localHash) {
        return { state: 'identical', modifiedTime: existing.modifiedTime }
      }
      return { state: 'remote', modifiedTime: existing.modifiedTime }
    } catch {
      return { state: 'local' }
    }
  }

  /**
   * 認領雲端那份為自己已完成的同步
   *
   * @description 僅在 `checkRemoteSyncState` 回 `identical` 時呼叫。執行兩件事：
   *   1) 將本地 last sync 對齊到雲端 modifiedTime，避免下次仍要重算 hash
   *   2) 清除 backup processing marker，視為孤兒上傳已結案
   * @param modifiedTime - 雲端那份的 modifiedTime
   */
  const _acceptRemote = (modifiedTime: string): void => {
    localStorage.setItem(_getBackupTimeKey(), modifiedTime)
    localStorage.removeItem(_getBackupProcessingKey())
  }

  /**
   * 下載並同步雲端資料的共用邏輯
   * @param options.showProgress - 是否顯示進度提示，預設為 true
   * @param options.progressPrefix - 進度提示的前綴文字，預設為空
   * @returns Promise，同步完成後 resolve
   * @throws 當同步過程發生錯誤時拋出錯誤
   */
  const _syncFromCloud = async (options?: {
    showProgress?: boolean
    progressPrefix?: string
  }): Promise<void> => {
    const { showProgress = true, progressPrefix = '' } = options || {}

    showLoading({ text: 'other.loading.common' })
    try {
      if (showProgress) {
        showSyncing({ text: 'other.data.downloading' })
        console.log(`✓ Cloud sync started for ${progressPrefix}`)
      }
      const snap = await downloadFromDrive()
      if (snap) {
        if (showProgress) {
          showSyncing({ text: 'other.data.syncing' })
          console.log(`✓ Cloud sync started for ${progressPrefix}`)
        }
        // 匯入備份檔案
        await importFromJson(snap, (completed: number, total: number) => {
          const pg = (completed / total) * 100
          updateLoading({ progress: pg })
          if (pg > 80) {
            updateLoading({ text: 'other.loading.almost_done' })
          } else if (pg > 60) {
            updateLoading({ text: 'other.loading.loading_hard'  })
          } else if (pg > 40) {
            updateLoading({ text: 'other.loading.loading_continue' })
          } else {
            updateLoading({
              text: 'other.loading.common'
            })
          }
        })
        console.log('✓ Cloud sync completed')
      } else {
        console.log('✗ No cloud backup found, skip sync')
      }
    } finally {
      hideLoading()
    }
  }

  /**
   * 立即同步功能（包含衝突處理）
   * @description 立即執行雲端同步，檢查衝突並根據使用者選擇處理，然後上傳本地資料
   * @returns Promise，同步完成後 resolve
   */
  const syncNow = async (): Promise<void> => {
    try {
      showSyncing({ text: 'other.data.checking_remote_updates' })
      console.log('syncNow: checking remote updates')

      // 檢查雲端與本地的同步狀態
      const { state, modifiedTime } = await checkRemoteSyncState()

      // identical：遠端內容跟本地一致，直接認領即可，不需上傳
      if (state === 'identical' && modifiedTime) {
        _acceptRemote(modifiedTime)
        console.log('✓ Remote content identical to local, accepted without upload')
        return
      }

      // remote：遠端較新且內容不同，詢問使用者要不要先同步雲端資料
      if (state === 'remote') {
        hideSyncing()
        console.log('Remote backup is newer, asking user for conflict resolution')
        const userChoice = await new Promise<boolean>((resolve) => {
          showYesNo({
            title: 'other.data.remote_newer',
            text: 'other.data.remote_newer_message',
            confirmAction: () => resolve(true),
            cancelAction: () => resolve(false),
          })
        })
        hideYesNo()

        if (userChoice) {
          // 使用者選擇先同步雲端資料
          try {
            await _syncFromCloud()
            console.log('✓ Synced remote backup before upload')
          } catch (e) {
            console.warn('✗ Cloud sync failed:', e)
            hideSyncing()
            return
          }
        } else {
          // 使用者選擇不同步雲端資料
          console.log('✓ User chose not to sync remote backup')
        }
      }

      // local 或處理完 remote 的後續：執行上傳
      showSyncing({ text: 'other.data.uploading' })
      console.log('syncNow: uploading')

      await uploadToDrive({ mode: 'sync' })

      console.log('✓ Sync completed')
    } catch (error) {
      console.error('syncNow failed:', error)
    } finally {
      hideSyncing()
    }
  }

  /**
   * 立即單向同步至本地功能
   * 
   * @description 立即執行雲端同步至本地
   * @returns Promise，同步完成後 resolve
   */
  const syncToLocalNow = async (): Promise<void> => {
    try {
      showSyncing({ text: 'other.data.checking_remote_updates' })
      console.log('syncToLocalNow: checking remote updates')

      // 檢查雲端與本地的同步狀態
      const { state, modifiedTime } = await checkRemoteSyncState()

      // identical：遠端內容跟本地一致，認領即可，不需下載
      if (state === 'identical' && modifiedTime) {
        _acceptRemote(modifiedTime)
        console.log('✓ Remote content identical to local, accepted without download')
        return
      }

      // local：本地領先或一致，無需動作
      if (state === 'local') {
        console.log('✓ No newer cloud backup found, skip sync')
        return
      }

      // remote：遠端較新且內容不同，自動下載同步至本地
      console.log('✓ Detected newer cloud backup with different content, auto sync...')
      await _syncFromCloud()
    } catch (error) {
      console.error('syncToLocalNow failed:', error)
    } finally {
      hideSyncing()
    }
  }

  /**
   * 檢查是否有未處理完成的同步
   */
  const checkUnprocessedSync = () => {
    const processing = localStorage.getItem(_getBackupProcessingKey())
    return !!processing
  }

  /**
   * 去抖動的雲端備份上傳
   * 
   * @description 使用 debounce 機制，在 3 秒內重複調用時會取消前一次，避免過於頻繁的上傳
   * 上傳前會檢查雲端是否有更新，若有衝突會詢問使用者
   * @returns 去抖動的上傳函數
   */
  const uploadToDriveAfterDebounce = (() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    return () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(async () => { 
        console.log('uploadToDriveAfterDebounce: executing syncNow after debounce')
        await syncNow()
      }, 3000)
    }
  })()

  /**
   * 啟動定期雲端更新檢查
   * 
   * @description 每 5 分鐘檢查一次雲端備份是否更新，若有更新則自動同步
   * @returns 清理函數，用於停止定期檢查
   */
  const startPeriodicCloudCheck = () => {
    if (!import.meta.client || !accessToken.value) return

    const checkInterval = 5 * 60 * 1000 // 5分鐘

    // 立即檢查一次
    setTimeout(syncToLocalNow, 10000) // 10秒後首次檢查

    // 然後定期檢查
    const intervalId = setInterval(syncToLocalNow, checkInterval)
    console.log('✓ Periodic cloud check started')

    // 頁面卸載時清理
    if (import.meta.client) {
      window.addEventListener('beforeunload', () => {
        clearInterval(intervalId)
        console.log('✓ Periodic cloud check stopped by passive behavior (beforeunload)')
      })
    }

    return () => {
      clearInterval(intervalId)
      console.log('✓ Periodic cloud check stopped by active behavior')
    }
  }

  return {
    // 標準備份功能
    exportAsJson,
    importFromJson,
    downloadAsFile,
    migrateAnonToCurrentUser,
    // 雲端備份功能
    getLastSyncTime,
    getBackupMetas,
    uploadToDrive,
    downloadFromDrive,
    checkRemoteSyncState,
    syncNow,
    syncToLocalNow,
    checkUnprocessedSync,
    uploadToDriveAfterDebounce,
    startPeriodicCloudCheck,
  }
}
