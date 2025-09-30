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
  /** 來源裝置ID */
  deviceId?: string
}

/**
 * 備份快照介面
 */
interface BackupSnapshot {
  meta: BackupSnapshotMeta
  tables: Record<string, unknown[]>
}

 /**
  * 雲端鎖定檔案的 payload 格式
  */
 interface CloudLockPayload {
  owner: string
  startedAt: string
  ttlMs: number
}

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
  const { uploadFile, getFiles, getFirstFile, downloadFile, deleteFile } = useFirebaseStorageApi()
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
   * 同步HEAD用的資料夾名稱
   */
  const _getSyncFolderName = () => `hoya_money_sync_head_v${BACKUP_VERSION}_${_getUidOrThrow()}`

  /**
   * 快照用的資料夾名稱（手動/自動）
   */
  const _getSnapshotFolderName = (reason: 'manual' | 'auto') => `hoya_money_snapshots_${reason}_v${BACKUP_VERSION}_${_getUidOrThrow()}`
  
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
   * 取得雲端鎖定檔案名稱
   * 
   * @returns 用於防止多裝置同時備份的鎖定檔案名稱
   */
  const _getLockFileName = () => `hoya_money_lock_${_getUidOrThrow()}.json`
  
  /**
   * 取得或產生裝置 ID
   * 
   * @description 若不存在則產生新的裝置 ID 並儲存至 localStorage
   * @returns 唯一的裝置識別碼
   */
  const _getDeviceId = (): string => {
    const KEY = 'hoya_money_device_id'
    let id = localStorage.getItem(KEY)
    if (!id) {
      id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(KEY, id)
    }
    return id
  }


  /* --------------------------------------------------
   * RAII (Resource Acquisition Is Initialization) 處理
   * -------------------------------------------------- */
  /**
   * 讀取鎖定檔案的 payload
   * 
   * @param fileId - 鎖定檔案的 id
   * @returns 鎖定檔案的 payload，若讀取失敗則回傳 null
   */
  const _readLockPayload = async (fileId: string): Promise<CloudLockPayload | null> => {
    const res = await downloadFile(fileId)
    if (!res.content) {
      return null;
    }

    try {
      return res.content as CloudLockPayload
    } catch {
      return null
    }
  }

  /**
   * 建立鎖定檔案
   * 
   * @param payload - 鎖定檔案的 payload
   * @returns 無回傳值
   */
  const _createLockFile = async (payload: CloudLockPayload): Promise<void> => {
    // 上傳檔案
    const res = await uploadFile(_getLockFileName(), payload)

    // 上傳失敗則拋出錯誤
    if (!res.success) {
      throw new Error('Create lock failed')
    }
  }

  /**
   * 取得雲端鎖定，以樂觀鎖定機制避免多裝置同時備份
   * 
   * @param ttlMs - 鎖定檔案的 TTL，預設為 2 分鐘
   * @param force - 是否強制取得鎖定
   * @throws 當鎖定檔案已存在且未過期時拋出錯誤
   */
  const _acquireCloudLock = async (ttlMs = 2 * 60 * 1000, force = false): Promise<void> => {
    const existings = await getFiles(_getLockFileName())
    const deviceId = _getDeviceId()

    // 如果鎖定檔案已存在，則檢查是否過期或被其他裝置持有
    if (existings.length > 0) {
      const payload = await _readLockPayload(existings[0]!.id)
      const now = Date.now()
      const expired = !payload || (new Date(payload.startedAt).getTime() + (payload.ttlMs || 0)) < now
      const owned = payload?.owner === deviceId

      // 如果鎖定檔案已過期、或強制取得鎖定、或沒有被其他人持有，則刪除鎖定檔案
      if (expired || force || owned) {
        for (const existing of existings) {
          // 非同步刪除，避免阻塞主流程
          deleteFile(existing.id)
        }
      }
      // 如果鎖定檔案未過期且被其他裝置持有，則拋出錯誤
      else {
        throw new Error('LOCKED_BY_OTHER')
      }
    }

    // 如果鎖定檔案不存在，則建立新的鎖定檔案
    const payload: CloudLockPayload = { owner: deviceId, startedAt: new Date().toISOString(), ttlMs }
    await _createLockFile(payload)
  }

  /**
   * 釋放雲端鎖定
   * 
   * @param force - 是否強制釋放鎖定
   */
  const _releaseCloudLock = async (force = false): Promise<void> => {
    const existings = await getFiles(_getLockFileName())
    if (existings.length === 0) {
      return;
    }

    const payload = await _readLockPayload(existings[0]!.id)
    const owned = payload?.owner === _getDeviceId()

    // 如果鎖定檔案被持有、或強制釋放，則刪除鎖定檔案
    if (owned || force) {
      for (const existing of existings) {
        // 非同步刪除，避免阻塞主流程
        deleteFile(existing.id)
      }
    }
  }

  /**
   * 帶有雲端鎖定的函數，代理呼叫 acquireCloudLock 和 releaseCloudLock，並在鎖定成功後執行函數，鎖定失敗則不執行
   * 
   * @param fn - 要執行的函數
   * @param ttlMs - 鎖定檔案的 TTL，預設為 2 分鐘
   * @returns 函數的回傳值
   */
  const _withCloudLock = async <T>(fn: () => Promise<T>, ttlMs?: number): Promise<T> => {
    await _acquireCloudLock(ttlMs)
    try {
      return await fn()
    } finally {
      // 非同步釋放鎖定，避免阻塞主流程
      _releaseCloudLock()
    }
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
   * 
   * @returns 備份檔案的 metadata，排序為從新到舊
   */
  const getBackupMetas = async (): Promise<FileMeta[]> => {
    const [manual, auto] = await Promise.all([
      getFiles(_getSnapshotFolderName('manual')),
      getFiles(_getSnapshotFolderName('auto')),
    ])
    return [...manual, ...auto].sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime())
  }

  /**
   * 上傳備份檔案至雲端
   */
  const uploadToDrive = async (options?: {
    mode?: 'sync' | 'snapshot',
    reason?: 'manual' | 'auto'
  }): Promise<void> => {
    const mode = options?.mode ?? 'sync'
    const reason = options?.reason ?? 'manual'
    const deviceId = _getDeviceId()

    if (mode === 'sync') {
      // 標記備份處理中，如果中途退出網頁，打開時會再執行一次
      localStorage.setItem(_getBackupProcessingKey(), new Date().toISOString())
    }

    // 取得鎖定並執行備份
    await _withCloudLock(async () => {
      // 匯出備份檔案並標記 meta
      const baseSnapshot = await exportAsJson()
      const snapshot: BackupSnapshot = {
        meta: {
          ...baseSnapshot.meta,
          kind: mode === 'sync' ? 'sync' : 'snapshot',
          reason: mode === 'snapshot' ? reason : undefined,
          deviceId,
        },
        tables: baseSnapshot.tables,
      }

      if (mode === 'sync') {
        // 僅保留 1 份：先刪除現有 HEAD 檔，非同步刪除，避免阻塞主流程
        getFiles(_getSyncFolderName()).then(existings => {
          for (const existing of existings) {
            deleteFile(existing.id)
          }
        })

        const res = await uploadFile(_getSyncFolderName(), snapshot)
        if (!res.success) {
          console.error('Upload failed:', res.errorText)
          throw new Error(`Upload to Cloud Storage failed: ${res.errorText}`)
        }

        // 更新本地同步檔的修改時間（作為 last sync 標記）
        try {
          if (res.meta?.modifiedTime) {
            localStorage.setItem(_getBackupTimeKey(), res.meta.modifiedTime)
          }
        } catch (e) {
          console.warn('update sync head meta failed', e)
        }
      } else {
        // Snapshot 模式：保留上限（例如 20 份）
        const folder = _getSnapshotFolderName(reason)
        const existings = await getFiles(folder)
        const MAX_KEEP = 20
        if (existings.length >= MAX_KEEP) {
          const toDelete = existings.slice(MAX_KEEP - 1) // 先保留最新 MAX_KEEP-1，剩餘刪掉
          for (const existing of toDelete) {
            await deleteFile(existing.id)
          }
        }
  
        const res = await uploadFile(folder, snapshot)
        if (!res.success) {
          console.error('Upload failed:', res.errorText)
          throw new Error(`Upload to Cloud Storage failed: ${res.errorText}`)
        }
      }
    })

    // 清除備份處理中標記
    localStorage.removeItem(_getBackupProcessingKey())
  }

  /**
   * 從雲端下載備份檔案
   * 
   * @returns 下載的備份檔案，若不存在則回傳 null
   */
  const downloadFromDrive = async (options?: {
    id?: string
    updateBackupTime?: boolean
  }): Promise<BackupSnapshot | null> => {
    let finalBackupId = options?.id
    let fileInfo: FileMeta | null = null
    const updateBackupTime = options?.updateBackupTime ?? true

    // 如果沒有指定備份檔案，則檢查是否已有備份檔案
    if (!finalBackupId) {
      // 預設下載同步 HEAD
      const existing = await getFirstFile(_getSyncFolderName())
      if (!existing) {
        console.log('No sync head found')
        return null
      }
      finalBackupId = existing.id
      fileInfo = existing
    } else {
      // 如果有指定 ID，需要取得檔案資訊以獲得 modifiedTime
      const files = await getFiles(_getSyncFolderName())
      fileInfo = files.find(f => f.id === finalBackupId) ?? null
      // 如果指定了 ID 檔案卻不存在，則回傳 null
      if (!fileInfo) {
        console.error('✗ File not found:', finalBackupId)
        return null
      }
    }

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
   * 檢查雲端備份是否比本地更新
   * 
   * @description 比較雲端備份的修改時間與本地儲存的最後同步時間
   * @returns true 表示雲端備份較新或本地無同步記錄，false 表示本地已是最新
   */
  const checkRemoteNewer = async (): Promise<boolean> => {
    try {
      // 僅檢查同步 HEAD 是否更新
      const existing = await getFirstFile(_getSyncFolderName())
      if (!existing) {
        return false;
      }

      // 檢查本地備份檔案的修改時間
      const last = getLastSyncTime()
      if (!last) {
        return true;
      }

      // 如果雲端備份的修改時間比本地備份檔案的修改時間新，則回傳 true
      return isAfter(getDateFromIsoString(existing.modifiedTime)!, last)
    } catch {
      return false;
    }
  }

  /**
   * 下載並同步雲端資料的共用邏輯
   * 
   * @description 使用雲端鎖機制下載最新的雲端備份並匯入到本地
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
    await _withCloudLock(async () => {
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
    })
    hideLoading()
  }

  /**
   * 立即同步功能（包含衝突處理）
   * 
   * @description 立即執行雲端同步，檢查衝突並根據使用者選擇處理，然後上傳本地資料
   * @returns Promise，同步完成後 resolve
   */
  const syncNow = async (): Promise<void> => {
    try {
      showSyncing({ text: 'other.data.checking_remote_updates' })
      console.log('syncNow: checking remote updates')
      
      // 檢查雲端是否有更新
      const remoteNewer = await checkRemoteNewer()
      
      if (remoteNewer) {
        hideSyncing()
        console.log('Remote backup is newer, asking user for conflict resolution')
        
        // 雲端較新，詢問使用者如何處理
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
      
      // 執行上傳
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

      // 檢查雲端是否有更新
      const remoteNewer = await checkRemoteNewer()
      if (!remoteNewer) {
        console.log('✓ No newer cloud backup found, skip sync')
        return
      }

      // 雲端備份比本地更新，則自動同步
      console.log('✓ Detected newer cloud backup, auto sync...')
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
    checkRemoteNewer,
    syncNow,
    syncToLocalNow,
    checkUnprocessedSync,
    uploadToDriveAfterDebounce,
    startPeriodicCloudCheck,
  }
}
