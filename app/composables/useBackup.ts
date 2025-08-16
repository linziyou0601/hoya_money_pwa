import type { DrizzleDatabase } from '~/database'
import { schema } from '~/database'
import { useBrowserSync } from './useBrowserSync'
import { useDriveApi } from './useDriveApi'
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

/**
 * 備份快照元數據介面
 */
interface BackupSnapshotMeta {
  version: number
  exportedAt: string
  schemaVersion: number
  userId: string
  email: string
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
 * 檔案 metadata 介面
 */
export interface FileMeta {
  id: string
  name: string
  modifiedTime: string
  size: string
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

  const { db, isInitialized, resetDatabase } = useDatabase()
  const { accessToken, authUser } = useAuth()
  const { driveFetch } = useDriveApi()
  const { getCurrentProfile } = useProfile()
  const { broadcastDataChange } = useBrowserSync()

  const BACKUP_VERSION = 3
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
    
    // 觸發目前分頁的資料重新載入
    try {
      eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
      console.log('✓ 匯入後資料重新載入完成')
    } catch (e) {
      console.warn('匯入後重新載入資料失敗:', e)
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
   * @description 自動檢查匿名資料庫是否有資料，若有則自動覆蓋到目前登入帳號，無需用戶確認
   * @returns 是否成功執行遷移（true 表示有資料且成功遷移，false 表示無資料需要遷移）
   * @throws 當遷移過程發生錯誤時拋出錯誤
   */
  const migrateAnonToCurrentUser = async (): Promise<boolean> => {
    const uid = authUser.value?.uid
    if (!uid) return false

    // 切至 anon DB 檢查是否有資料
    console.log('有已登入的使用者，切至匿名資料庫檢查是否有資料')
    await eventBus.emitAsync(APP_EVENTS.SWITCH_DATABASE_USER, { userKey: 'anon', needToReload: false })
    const hasAnyDataInAnonDb = await _hasAnyDataInCurrentDb()
    const anonSnapshot = hasAnyDataInAnonDb ? await exportAsJson() : null

    // 切回使用者資料庫
    console.log('切回使用者資料庫')
    await eventBus.emitAsync(APP_EVENTS.SWITCH_DATABASE_USER, { userKey: uid, needToReload: false })
    const hasAnyDataInUserDb = await _hasAnyDataInCurrentDb()

    // 如果匿名資料庫無資料，則直接返回
    if (!hasAnyDataInAnonDb) {
      // 切回使用者 DB
      console.log('匿名資料庫無資料，跳過覆蓋')
      return false
    }

    // 如果使用者資料庫已有資料，則直接返回
    if (hasAnyDataInUserDb) {
      console.log('使用者資料庫已有資料，跳過覆蓋')
      return false
    }

    // 如果匿名資料庫有資料，則自動進行覆蓋
    console.log('將匿名資料庫資料覆蓋至使用者資料庫')
    if (anonSnapshot) {
      await importFromJson(anonSnapshot)
      console.log('✓ 匿名資料庫資料已覆蓋至使用者資料庫')
    } else {
      console.log('匿名資料庫無資料，跳過覆蓋')
    }
    return true
  }


  /* ====================================================================================================
  * Google Drive (appDataFolder) 專用
  * ==================================================================================================== */
  const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart'
  const DRIVE_LIST_URL = 'https://www.googleapis.com/drive/v3/files'
  const DRIVE_DOWNLOAD_URL = (id: string) => `https://www.googleapis.com/drive/v3/files/${id}?alt=media`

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
   * 取得備份檔案名稱
   * 
   * @returns 根據版本號和使用者 UID 產生的備份檔案名稱
   */
  const _getBackupFileName = () => `hoya_money_backup_v${BACKUP_VERSION}_${_getUidOrThrow()}.json`
  
  /**
   * 取得備份元數據的 localStorage 鍵值
   * 
   * @returns 用於存儲備份最後修改時間的鍵值
   */
  const _getBackupMetaKey = () => `hoya_money_backup_lastModified_v${BACKUP_VERSION}_${_getUidOrThrow()}`
  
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

  /**
   * 檢查是否已有檔案
   * 
   * @param filename - 要檢查的檔案名稱
   * @returns 若有檔案則回傳，否則回傳空列表，排序為從新到舊
   */
  const _findExistingFiles = async (filename: string): Promise<FileMeta[]> => {
    const q = encodeURIComponent(`name='${filename}' and 'appDataFolder' in parents and trashed=false`)
    const res = await driveFetch(`${DRIVE_LIST_URL}?spaces=appDataFolder&q=${q}&fields=files(id,name,size,modifiedTime)`, {})

    if (!res.ok) {
      console.error('Failed to list files:', res.status, await res.text())
      return [];
    }
    // 排序為從新到舊
    const data = await res.json()
    return (data.files ?? [])
      .sort((a: FileMeta, b: FileMeta) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime())
  }

  /**
   * 檢查是否已有檔案
   * 
   * @param filename - 要檢查的檔案名稱
   * @returns 若有檔案則回傳第一筆，否則回傳 null
   */
  const _findFirstExistingFile = async (filename: string): Promise<FileMeta | null> => {
    const files = await _findExistingFiles(filename)
    return files?.[0] ?? null
  }

  /**
   * 下載檔案
   * 
   * @param fileId - 要下載的檔案的 id
   * @returns 下載的 Response
   */
  const _fetchFile = async (fileId: string): Promise<Response> => {
    return await driveFetch(DRIVE_DOWNLOAD_URL(fileId), {})
  }

  /**
   * 建立檔案
   * @param filename - 檔案名稱
   * @param payload - 檔案的內容
   * @returns 上傳的 Response
   */
  const _createFile = async (filename: string, payload: unknown): Promise<Response> => {
    // 建立檔案的 metadata
    const metadata = {
      name: filename,
      parents: ['appDataFolder']
    }

    // 建立 multipart/related 的 body
    const boundary = `----formBoundary${Date.now()}${Math.random().toString(36)}`
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json',
      '',
      JSON.stringify(payload),
      `--${boundary}--`
    ].join('\r\n')

    // 上傳檔案
    return await driveFetch(DRIVE_UPLOAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
  }

  /**
   * 刪除備份檔案
   * 
   * @param fileId - 要刪除的備份檔案的 id
   * @returns 無回傳值
   */
  const _deleteBackupFile = async (fileId: string): Promise<void> => {
    const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
      method: 'DELETE',
    })

    if (!res.ok) {
      const errorText = await res.text()
      console.warn('Failed to delete existing file:', res.status, errorText)
      // 不拋出錯誤，繼續建立新檔案
    }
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
    const res = await _fetchFile(fileId)
    if (!res.ok) {
      return null;
    }

    try {
      const json = await res.json()
      return json as CloudLockPayload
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
    const res = await _createFile(_getLockFileName(), payload)

    // 上傳失敗則拋出錯誤
    if (!res.ok) {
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
    const existings = await _findExistingFiles(_getLockFileName())
    const deviceId = _getDeviceId()

    // 如果鎖定檔案已存在，則檢查是否過期或被其他裝置持有
    if (existings.length > 0) {
      const payload = await _readLockPayload(existings[0]!.id)
      const now = Date.now()
      const expired = !payload || (new Date(payload.startedAt).getTime() + (payload.ttlMs || 0)) < now
      const owned = payload?.owner === deviceId

      // 如果鎖定檔案已過期、或強制取得鎖定、或沒有被持有，則刪除鎖定檔案
      if (expired || force || owned) {
        for (const existing of existings) {
          await _deleteBackupFile(existing.id)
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
    const existings = await _findExistingFiles(_getLockFileName())
    if (existings.length === 0) {
      return;
    }

    const payload = await _readLockPayload(existings[0]!.id)
    const owned = payload?.owner === _getDeviceId()

    // 如果鎖定檔案被持有、或強制釋放，則刪除鎖定檔案
    if (owned || force) {
      for (const existing of existings) {
        await _deleteBackupFile(existing.id)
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
      await _releaseCloudLock()
    }
  }


  /* --------------------------------------------------
   * 備份檔案處理
   * -------------------------------------------------- */
  /**
   * 取得備份檔案的 metadata
   * 
   * @returns 備份檔案的 metadata，排序為從新到舊
   */
  const getBackupMetas = async (): Promise<FileMeta[]> => {
    return await _findExistingFiles(_getBackupFileName())
  }

  /**
   * 上傳備份檔案至雲端
   */
  const uploadToDrive = async (): Promise<void> => {
    await _withCloudLock(async () => {
      // 匯出備份檔案
      const snapshot = await exportAsJson()
      console.log('✓ 產生備份檔案')

      // 刪除已存在的最大於5筆的備份檔案 (從最舊的開始刪除)
      const existings = await _findExistingFiles(_getBackupFileName())
      if (existings.length > 5) {
        const oldExistings = existings.slice(-5)
        for (const existing of oldExistings) {
          await _deleteBackupFile(existing.id)
        }
      }
      console.log('✓ 刪除已存在的備份檔案')

      // 上傳檔案
      const res = await _createFile(_getBackupFileName(), snapshot);

      // 上傳失敗則拋出錯誤
      if (!res.ok) {
        const errorText = await res.text()
        console.error('Upload failed:', res.status, errorText)
        throw new Error(`Upload to Google Drive failed: ${res.status} ${errorText}`)
      }

      // 更新本地備份檔案的修改時間
      try {
        const info = await _findFirstExistingFile(_getBackupFileName())
        console.log('Upload to Drive success, update backup meta')
        if (info?.modifiedTime) {
          localStorage.setItem(_getBackupMetaKey(), info.modifiedTime)
        }
      } catch (e) {
        console.warn('update backup meta failed', e)
      }
    })
  }

  /**
   * 從雲端下載備份檔案
   * 
   * @returns 下載的備份檔案，若不存在則回傳 null
   */
  const downloadFromDrive = async (): Promise<BackupSnapshot | null> => {
    // 檢查是否已有備份檔案
    const existing = await _findFirstExistingFile(_getBackupFileName())
    if (!existing) {
      console.log('No backup file found')
      return null;
    }

    // 下載檔案
    const res = await _fetchFile(existing.id)

    // 下載失敗則拋出錯誤
    if (!res.ok) {
      const errorText = await res.text()
      console.error('Download failed:', res.status, errorText)
      throw new Error(`Download from Google Drive failed: ${res.status} ${errorText}`)
    }

    // 解析備份檔案並更新本地備份檔案的修改時間
    const json = await res.json()

    console.log('Download from Drive success, update backup meta')
    if (existing.modifiedTime) {
      localStorage.setItem(_getBackupMetaKey(), existing.modifiedTime)
    }
    return json as BackupSnapshot
  }

  /**
   * 檢查雲端備份是否比本地更新
   * 
   * @description 比較雲端備份的修改時間與本地儲存的最後同步時間
   * @returns true 表示雲端備份較新或本地無同步記錄，false 表示本地已是最新
   */
  const checkRemoteNewer = async (): Promise<boolean> => {
    try {
      // 檢查是否已有備份檔案
      const existing = await _findFirstExistingFile(_getBackupFileName())
      if (!existing) {
        return false;
      }

      // 檢查本地備份檔案的修改時間
      const last = localStorage.getItem(_getBackupMetaKey())
      if (!last) {
        return true;
      }

      // 如果雲端備份的修改時間比本地備份檔案的修改時間新，則回傳 true
      return new Date(existing.modifiedTime).getTime() > new Date(last).getTime()
    } catch {
      return false;
    }
  }

  /**
   * 去抖動的雲端備份上傳
   * 
   * @description 使用 debounce 機制，在 3 秒內重複調用時會取消前一次，避免過於頻繁的上傳
   * @returns 去抖動的上傳函數
   */
  const uploadToDriveAfterDebounce = (() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    return () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { uploadToDrive().catch(console.error) }, 3000)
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

    /**
     * 定期檢查雲端更新
     */
    const checkAndSync = async () => {
      try {
        // 檢查雲端備份是否比本地更新
        const newer = await checkRemoteNewer()
        if (newer) {
          // 雲端備份比本地更新，則自動同步
          console.log('檢測到雲端有更新的備份，自動同步中...')
          try {
            // 取得雲端備份
            await _withCloudLock(async () => {
              const snap = await downloadFromDrive()
              // 如果雲端備份存在，則匯入本地
              if (snap) {
                await importFromJson(snap)
                console.log('✓ 自動同步雲端備份完成')
              }
            })
          } catch (e) {
            console.warn('雲端同步被其他裝置鎖定，稍後重試', e)
          }
        }
      } catch (error) {
        console.warn('定期檢查雲端更新失敗:', error)
      }
    }

    // 立即檢查一次
    setTimeout(checkAndSync, 10000) // 10秒後首次檢查

    // 然後定期檢查
    const intervalId = setInterval(checkAndSync, checkInterval)

    // 頁面卸載時清理
    if (import.meta.client) {
      window.addEventListener('beforeunload', () => {
        clearInterval(intervalId)
      })
    }

    return () => clearInterval(intervalId)
  }

  return {
    // 標準備份功能
    exportAsJson,
    importFromJson,
    downloadAsFile,
    migrateAnonToCurrentUser,
    // 雲端備份功能
    getBackupMetas,
    uploadToDrive,
    downloadFromDrive,
    checkRemoteNewer,
    uploadToDriveAfterDebounce,
    startPeriodicCloudCheck,
  }
}
