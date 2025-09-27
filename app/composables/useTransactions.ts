import { eq, inArray } from 'drizzle-orm'
import type { NewTxnDetail, NewTxnHeader, TxnDetail, TxnHeader } from '~/database/schemas'
import { useBrowserSync } from './useBrowserSync'

// 定義一個包含標頭和詳細資訊的完整交易類型
export type FullTransaction = TxnHeader & { details: TxnDetail[] }

// 定義統計用的交易類型
export type StatisticFullTransaction = Partial<TxnHeader> & { details: Omit<TxnDetail, 'id'>[] }

// 定義新增用的交易類型
export type NewFullTransaction = NewTxnHeader & { details: Omit<NewTxnDetail, 'txnHeaderId'>[] }

// 定義 addOrUpdate 用的詳細資訊類型
export type UpsertTxnDetail = 
  | TxnDetail       // 既有的detail（有id）
  | NewTxnDetail    // 新的detail（無id）

// 定義 addOrUpdate 用的交易類型
export type UpsertFullTransaction = {
  // header 可能是新的（無id）或既有的（有id）
  id?: string
  details: UpsertTxnDetail[]
} & NewTxnHeader // 包含所有 header 欄位，但 id 是可選的

export const useTransactions = () => {
  const { broadcastDataChange } = useBrowserSync();
  const { db, isInitialized, drizzleSchema } = useDatabase()

  const { useTxnHeaderMapState, useTxnDetailMapState, useTxnHeaderToDetailMapState } = useStates()
  const allTxnHeaderMap = useTxnHeaderMapState()
  const allTxnDetailMap = useTxnDetailMapState()
  const allTxnHeaderToDetailMap = useTxnHeaderToDetailMapState()

  const { currentLedger } = useLedgers()

  /**
   * 取得所有交易
   * 
   * @returns 交易列表
   */
  const fetchAll = async (): Promise<TxnHeader[]> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) return []
    const [fetchedHeaders, fetchedDetails] = await Promise.all([
      db.value!.select().from(drizzleSchema.txnHeaders).where(eq(drizzleSchema.txnHeaders.ledgerId, currentLedger.value?.id ?? '')).orderBy(drizzleSchema.txnHeaders.datetime),
      db.value!.select().from(drizzleSchema.txnDetails),
    ])

    allTxnHeaderMap.value = fetchedHeaders.reduce((acc, header) => {
      acc[header.id] = header;
      return acc;
    }, {} as { [key: string]: TxnHeader });
    allTxnDetailMap.value = fetchedDetails.filter(detail => allTxnHeaderMap.value[detail.txnHeaderId]).reduce((acc, detail) => {
      acc[detail.id] = detail;
      return acc;
    }, {} as { [key: string]: TxnDetail });

    // 建立 txnHeaderToDetailMap
    const map: { [key: string]: TxnDetail[] } = {};
    for (const detail of fetchedDetails) {
      map[detail.txnHeaderId] ??= [];
      map[detail.txnHeaderId]!.push(detail);
    }
    allTxnHeaderToDetailMap.value = map;
    return fetchedHeaders
  }

  /**
   * 新增多筆交易
   * 
   * @param fullTransactions - 新增的交易資料
   * @param options - 選項
   * @returns 新增的交易ID列表
   */
  const addBatch = async (
    fullTransactions: NewFullTransaction[],
    options?: {
      batchSize?: number
      skipFetchAll?: boolean
      onProgress?: (completed: number, total: number) => void
    }
  ): Promise<string[]> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    if (fullTransactions.length === 0) return []

    const { batchSize = 100, skipFetchAll = false, onProgress } = options || {}
    const results: string[] = []
    const totalCount = fullTransactions.length

    for (let i = 0; i < fullTransactions.length; i += batchSize) {
      const batch = fullTransactions.slice(i, i + batchSize)
      
      const batchResults = await db.value.transaction(async (tx) => {
        const headerResults: string[] = []

        // 遍歷 batch 中的每個 fullTransaction
        for (const fullTransaction of batch) {
          const { details, ...headerData } = fullTransaction

          // 1. 新增標頭
          const [newHeader] = await tx.insert(drizzleSchema.txnHeaders).values(headerData).returning()
          if (!newHeader) throw new Error('Failed to add transaction header')

          headerResults.push(newHeader.id)

          // 2. 新增詳細資訊
          for (const detail of (details ?? [])) {
            await tx.insert(drizzleSchema.txnDetails).values({ ...detail, txnHeaderId: newHeader.id, id: undefined })
          }
        }

        return headerResults
      })
      
      results.push(...batchResults)
      
      const completed = Math.min(i + batchSize, totalCount)
      onProgress?.(completed, totalCount)
    }

    if (!skipFetchAll) {
      await fetchAll()
    }
    broadcastDataChange();
    return results
  }

  /**
   * 新增一筆交易
   * 
   * @param fullTransaction - 新增的交易資料
   * @returns 新增的交易ID
   */
  const add = async (fullTransaction: NewFullTransaction): Promise<string | undefined> => {
    const results = await addBatch([fullTransaction], {
      batchSize: 1,
      skipFetchAll: false // 保持原有行為
    })
    return results[0]
  }

  // /**
  //  * 更新一筆交易
  //  * 
  //  * @param headerId - 交易ID
  //  * @param updatedData - 更新的交易資料
  //  */
  // const update = async (headerId: string, updatedData: FullTransaction): Promise<void> => {
  //   if (!isInitialized.value || !db.value) throw new Error('Database not initialized')

  //   const { details, ...headerData } = updatedData

  //   await db.value.transaction(async (tx) => {
  //     // 1. 更新標頭 (如果提供了標頭數據)
  //     if (Object.keys(headerData).length > 0) {
  //       await tx.update(drizzleSchema.txnHeaders).set(headerData).where(eq(drizzleSchema.txnHeaders.id, headerId))
  //     }

  //     // 2. 更新詳細資訊
  //     for (const detail of (details ?? [])) {
  //       await tx.update(drizzleSchema.txnDetails).set(detail).where(eq(drizzleSchema.txnDetails.id, detail.id))
  //     }
  //   })

  //   await fetchAll()
  //   broadcastDataChange();
  // }

  /**
   * 新增或更新一筆交易
   * 
   * @param fullTransaction - 新增或更新的交易資料
   */
  const addOrUpdate = async (fullTransaction: UpsertFullTransaction): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')

    const { details, ...headerData } = fullTransaction

    await db.value.transaction(async (tx) => {
      // 1. 如果原本的 header 有 id，則更新，否則新增
      let headerId: string | undefined
      if (headerData.id) {
        await tx.update(drizzleSchema.txnHeaders).set(headerData).where(eq(drizzleSchema.txnHeaders.id, headerData.id))
        headerId = headerData.id
      } else {
        const [newHeader] = await tx.insert(drizzleSchema.txnHeaders).values({ ...headerData } as NewTxnHeader).returning()
        if (!newHeader) throw new Error('Failed to add transaction header')
        headerId = newHeader.id
      }
      if (!headerId) throw new Error('Failed to add or update transaction header')
  
      // 2. 如果原本的 detail 在新的清單中不存在，則刪除
      const oldDetailIds = await tx.select().from(drizzleSchema.txnDetails).where(eq(drizzleSchema.txnDetails.txnHeaderId, headerId))
      const toBeDeletedDetailIds = oldDetailIds.filter(d => !details?.some(d2 => d2.id === d.id)).map(d => d.id)
      if (toBeDeletedDetailIds.length > 0) {
        await tx.delete(drizzleSchema.txnDetails).where(inArray(drizzleSchema.txnDetails.id, toBeDeletedDetailIds))
      }

      // 3. 如果原本的 detail 有 id，則更新，否則新增
      for (const detail of (details ?? [])) {
        if (detail.id) {
          await tx.update(drizzleSchema.txnDetails).set({ ...detail, txnHeaderId: headerId }).where(eq(drizzleSchema.txnDetails.id, detail.id))
        } else {
          await tx.insert(drizzleSchema.txnDetails).values({ ...detail, txnHeaderId: headerId, id: undefined } as NewTxnDetail)
        }
      }
    })

    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除一筆交易
   * 
   * @param headerId - 交易ID
   */
  const remove = async (headerId: string): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    // 由於 schema 中設定了 onDelete: 'cascade'，Drizzle 會自動刪除關聯的 txnDetails
    await db.value.delete(drizzleSchema.txnHeaders).where(eq(drizzleSchema.txnHeaders.id, headerId))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 合併交易標頭（from -> to）
   * - 移動所有 details 到 to
   * - 合併 exRateMap 以 to 為主
   * - 日期以 to 為主；from 的細項附加在最後（資料層不做排序）
   */
  const mergeHeaders = async (fromHeaderId: string, toHeaderId: string): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')

    await db.value.transaction(async (tx) => {
      const [fromHeader] = await tx.select().from(drizzleSchema.txnHeaders).where(eq(drizzleSchema.txnHeaders.id, fromHeaderId))
      const [toHeader] = await tx.select().from(drizzleSchema.txnHeaders).where(eq(drizzleSchema.txnHeaders.id, toHeaderId))
      if (!fromHeader || !toHeader) throw new Error('Header not found')

      // 移動所有 details 到 to
      await tx.update(drizzleSchema.txnDetails).set({ txnHeaderId: toHeaderId }).where(eq(drizzleSchema.txnDetails.txnHeaderId, fromHeaderId))

      // 合併 exRateMap 以 to 為主
      const mergedExRateMap: Record<string, number> = {
        ...(fromHeader.exRateMap ?? {}),
        ...(toHeader.exRateMap ?? {})
      }
      await tx.update(drizzleSchema.txnHeaders).set({ exRateMap: mergedExRateMap }).where(eq(drizzleSchema.txnHeaders.id, toHeaderId))

      // 刪除 from header
      await tx.delete(drizzleSchema.txnHeaders).where(eq(drizzleSchema.txnHeaders.id, fromHeaderId))
    })

    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 取得一筆交易
   * 
   * @param headerId - 交易標頭ID
   * @returns 交易資訊
   */
  const getFullTransaction = (headerId: string): Partial<FullTransaction> => {
    const txnHeader = allTxnHeaderMap.value[headerId]
    if (!txnHeader) return {}

    const details = allTxnHeaderToDetailMap.value[headerId] ?? []

    return {
      ...txnHeader,
      details: details.map(detail => ({
        ...detail,
      })),
    }
  }

  return {
    allTxnHeaderMap: computed(() => allTxnHeaderMap.value),
    allTxnDetailMap: computed(() => allTxnDetailMap.value),
    allTxnHeaderToDetailMap: computed(() => allTxnHeaderToDetailMap.value),
    fetchAll,
    addBatch,
    add,
    // update,
    addOrUpdate,
    remove,
    mergeHeaders,
    getFullTransaction,
  }
}
