import { eq, inArray } from 'drizzle-orm'
import { eventBus, APP_EVENTS } from '~/utils/events'
import type { Category, NewCategory, NewSubcategory, Periodic, StatisticSetting, Subcategory } from '~/database/schemas'
import type { HierarchyNodeType } from '~/types/report'
import { useBrowserSync } from './useBrowserSync'

export const useCategories = () => {
  const { broadcastDataChange } = useBrowserSync();
  const { db, isInitialized, drizzleSchema } = useDatabase()

  const { useCategoryMapState, useSubCategoryMapState } = useStates()
  const allCategoryMap = useCategoryMapState()
  const allSubcategoryMap = useSubCategoryMapState()

  const { currentLedger } = useLedgers()

  /**
   * 在 hierarchy 中移除 ids
   * 
   * @param hierarchy 階層
   * @param ids 要移除的 id 列表
   * @returns 更新後的階層
   */
  const _recursiveRemoveIds = (hierarchy: HierarchyNodeType, ids: string[]): HierarchyNodeType => {
    const walk = (node: HierarchyNodeType): HierarchyNodeType => {
      const id = node.dataId ?? null
      if (id && ids.includes(id)) {
        return { ...node, dataId: null, children: [] }
      }
      return { ...node, children: node.children?.map(walk) ?? [] }
    }
    return walk(hierarchy)
  }

  /**
   * 取得所有分類
   * 
   * @returns 分類列表
   */
  const fetchAll = async (): Promise<Category[]> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) return []
    const [fetchedCategories, fetchedSubcategories] = await Promise.all([
      db.value!.select().from(drizzleSchema.categories).where(eq(drizzleSchema.categories.ledgerId, currentLedger.value?.id ?? '')).orderBy(drizzleSchema.categories.order),
      db.value!.select().from(drizzleSchema.subcategories).orderBy(drizzleSchema.subcategories.order),
    ])
    allCategoryMap.value = fetchedCategories.reduce((acc, category) => {
      acc[category.id] = category;
      return acc;
    }, {} as { [key: string]: Category });
    allSubcategoryMap.value = fetchedSubcategories.filter(subcategory => allCategoryMap.value[subcategory.categoryId]).reduce((acc, subcategory) => {
      acc[subcategory.id] = subcategory;
      return acc;
    }, {} as { [key: string]: Subcategory });
    return fetchedCategories
  }

  /**
   * 新增分類
   * 
   * @param newCategory - 新增的分類資料
   * @returns 新增的分類ID
   */
  const add = async (newCategory: NewCategory): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultCategory = await db.value!.insert(drizzleSchema.categories).values(newCategory).returning()
    await fetchAll()
    broadcastDataChange();
    return resultCategory[0]?.id
  }

  /**
   * 更新分類
   * 
   * @param id - 分類ID
   * @param updatedCategory - 更新的分類資料
   */
  const update = async (id: string, updatedCategory: Partial<NewCategory>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.categories).set(updatedCategory).where(eq(drizzleSchema.categories.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除主類別
   *
   * @description 依序清理交易明細與週期樣板、刪空 periodic、刪子類別、更新報表/統計，最後刪主類別
   * @param id 主類別 ID
   */
  const remove = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) throw new Error('Database not initialized')


    await db.value!.transaction(async (tx) => {
      // 1) 找出所有子類別
      const subcats = await tx.select().from(drizzleSchema.subcategories).where(eq(drizzleSchema.subcategories.categoryId, id))
      const subcatIds = subcats.map(s => s.id)

      // 2) 刪除交易詳情中屬於該類別的資料（舊專案邏輯）
      const details = await tx.select().from(drizzleSchema.txnDetails).where(eq(drizzleSchema.txnDetails.categoryId, id))
      const headerIds = Array.from(new Set(details.map(d => d.txnHeaderId)))
      if (details.length > 0) {
        await tx.delete(drizzleSchema.txnDetails).where(eq(drizzleSchema.txnDetails.categoryId, id))
      }
      // 3) 若 header 無任何 detail，刪除 header
      for (const hId of headerIds) {
        const rest = await tx.select().from(drizzleSchema.txnDetails).where(eq(drizzleSchema.txnDetails.txnHeaderId, hId))
        if (rest.length === 0) {
          await tx.delete(drizzleSchema.txnHeaders).where(eq(drizzleSchema.txnHeaders.id, hId))
        }
      }

      // 4) 清理 periodic.savedTxnHeader.txnDetails 中的該類別；若整筆清空則刪 periodic
      const periodics = await tx.select().from(drizzleSchema.periodics).where(eq(drizzleSchema.periodics.ledgerId, currentLedger.value?.id ?? ''))
      for (const p of periodics) {
        const before = p.savedTxnHeader?.txnDetails ?? []
        const after = before.filter(d => d.categoryId !== id)
        if (after.length === 0 && before.length > 0) {
          await tx.delete(drizzleSchema.periodics).where(eq(drizzleSchema.periodics.id, p.id))
        } else if (after.length !== before.length) {
          const updated = { ...p.savedTxnHeader, txnDetails: after }
          await tx.update(drizzleSchema.periodics).set({ savedTxnHeader: updated as Periodic['savedTxnHeader'] }).where(eq(drizzleSchema.periodics.id, p.id))
        }
      }

      // 5) 刪除子類別（DB: cascade 或顯式）
      if (subcatIds.length > 0) {
        await tx.delete(drizzleSchema.subcategories).where(inArray(drizzleSchema.subcategories.id, subcatIds))
      }

      // 6) 刪除主類別
      await tx.delete(drizzleSchema.categories).where(eq(drizzleSchema.categories.id, id))

      // 7) 報表移除關聯 (任一個節點中，id 相等的，移除該節點)
      const toBeRemovedIds = [id, `${id}_NOSUB`, ...subcatIds]
      const reports = await tx.select().from(drizzleSchema.reportCriteria).where(eq(drizzleSchema.reportCriteria.ledgerId, currentLedger.value?.id ?? ''))
      for (const r of reports) {
        const updatedHierarchy = _recursiveRemoveIds(r.hierarchy!, toBeRemovedIds)
        await tx.update(drizzleSchema.reportCriteria).set({ hierarchy: updatedHierarchy as HierarchyNodeType }).where(eq(drizzleSchema.reportCriteria.id, r.id))
      }

      // 8) 統計移除關聯 (任一個清單中，id 相等的，移除該值)
      const statistics = await tx.select().from(drizzleSchema.statisticSettings).where(eq(drizzleSchema.statisticSettings.ledgerId, currentLedger.value?.id ?? ''))
      for (const s of statistics) {
        if (s.txnFilterCriterion?.categoryIds?.includes(id)) {
          s.txnFilterCriterion.categoryIds = s.txnFilterCriterion.categoryIds.filter(id => id !== id)
          await tx.update(drizzleSchema.statisticSettings).set({ txnFilterCriterion: s.txnFilterCriterion as StatisticSetting['txnFilterCriterion'] }).where(eq(drizzleSchema.statisticSettings.id, s.id))
        }
      }
    })
    eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
    broadcastDataChange();
  }

  /**
   * 新增子分類
   * 
   * @param newSubcategory - 新增的子分類資料
   * @returns 新增的子分類ID
   */
  const addChild = async (newSubcategory: NewSubcategory): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultSubcategory = await db.value!.insert(drizzleSchema.subcategories).values(newSubcategory).returning()
    await fetchAll()
    broadcastDataChange();
    return resultSubcategory[0]?.id
  }

  /**
   * 更新子分類
   * 
   * @param id - 子分類ID
   * @param updatedSubcategory - 更新的子分類資料
   */
  const updateChild = async (id: string, updatedSubcategory: Partial<NewSubcategory>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.subcategories).set(updatedSubcategory).where(eq(drizzleSchema.subcategories.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除子類別
   *
   * @description 會清空所有交易明細與週期樣板中的 subcategoryId，並更新報表/統計的 categoryIds（子類別也使用該欄位）
   * @param id 子類別 ID
   */
  const removeChild = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) throw new Error('Database not initialized')

    await db.value!.transaction(async (tx) => {
      // 1) 清空 txnDetails.subcategoryId
      await tx.update(drizzleSchema.txnDetails).set({ subcategoryId: null as unknown as string }).where(eq(drizzleSchema.txnDetails.subcategoryId, id))

      // 2) 清理 periodic.savedTxnHeader.txnDetails.subcategoryId
      const periodics = await tx.select().from(drizzleSchema.periodics).where(eq(drizzleSchema.periodics.ledgerId, currentLedger.value?.id ?? ''))
      for (const p of periodics) {
        const updated = { ...p.savedTxnHeader }
        let changed = false
        updated.txnDetails = (updated.txnDetails ?? []).map(d => {
          if (d.subcategoryId === id) {
            changed = true
            return { ...d, subcategoryId: undefined }
          }
          return d
        })
        if (changed) {
          await tx.update(drizzleSchema.periodics).set({ savedTxnHeader: updated as Periodic['savedTxnHeader'] }).where(eq(drizzleSchema.periodics.id, p.id))
        }
      }

      // 3) 刪除子類別
      await tx.delete(drizzleSchema.subcategories).where(eq(drizzleSchema.subcategories.id, id))

      // 7) 報表移除關聯 (任一個節點中，id 相等的，移除該節點)
      const toBeRemovedIds = [id]
      const reports = await tx.select().from(drizzleSchema.reportCriteria).where(eq(drizzleSchema.reportCriteria.ledgerId, currentLedger.value?.id ?? ''))
      for (const r of reports) {
        const updatedHierarchy = _recursiveRemoveIds(r.hierarchy!, toBeRemovedIds)
        await tx.update(drizzleSchema.reportCriteria).set({ hierarchy: updatedHierarchy as HierarchyNodeType }).where(eq(drizzleSchema.reportCriteria.id, r.id))
      }

      // 8) 統計移除關聯 (任一個清單中，id 相等的，移除該值)
      const statistics = await tx.select().from(drizzleSchema.statisticSettings).where(eq(drizzleSchema.statisticSettings.ledgerId, currentLedger.value?.id ?? ''))
      for (const s of statistics) {
        if (s.txnFilterCriterion?.categoryIds?.includes(id)) {
          s.txnFilterCriterion.categoryIds = s.txnFilterCriterion.categoryIds.filter(id => id !== id)
          await tx.update(drizzleSchema.statisticSettings).set({ txnFilterCriterion: s.txnFilterCriterion as StatisticSetting['txnFilterCriterion'] }).where(eq(drizzleSchema.statisticSettings.id, s.id))
        }
      }
    })

    eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
    broadcastDataChange();
  }

  /**
   * 合併主類別：from → to
   *
   * @description 轉移子類別與所有引用、更新週期樣板與報表/統計（含 NOSUB），最後刪除 from 類別
   * @param fromId 舊類別 ID
   * @param toId 新類別 ID
   */
  const merge = async (fromId: string, toId: string): Promise<void> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) throw new Error('Database not initialized')

    await db.value!.transaction(async (tx) => {
      // 1) subcategories 轉移 from -> to
      await tx.update(drizzleSchema.subcategories).set({ categoryId: toId }).where(eq(drizzleSchema.subcategories.categoryId, fromId))

      // 2) txnDetails.categoryId from -> to
      await tx.update(drizzleSchema.txnDetails).set({ categoryId: toId }).where(eq(drizzleSchema.txnDetails.categoryId, fromId))

      // 3) periodics.savedTxnHeader.txnDetails[*].categoryId from -> to
      const periodics = await tx.select().from(drizzleSchema.periodics).where(eq(drizzleSchema.periodics.ledgerId, currentLedger.value?.id ?? ''))
      for (const p of periodics) {
        const updated = { ...p.savedTxnHeader }
        let changed = false
        updated.txnDetails = (updated.txnDetails ?? []).map(d => {
          if (d.categoryId === fromId) {
            changed = true
            return { ...d, categoryId: toId }
          }
          return d
        })
        if (changed) {
          await tx.update(drizzleSchema.periodics).set({ savedTxnHeader: updated as Periodic['savedTxnHeader'] }).where(eq(drizzleSchema.periodics.id, p.id))
        }
      }

      // 4) 刪除 from 類別
      await tx.delete(drizzleSchema.categories).where(eq(drizzleSchema.categories.id, fromId))

      // 5) 報表移除關聯 (任一個節點中，id 相等的，移除該節點)
      const toBeRemovedIds = [fromId, `${fromId}_NOSUB`]
      const reports = await tx.select().from(drizzleSchema.reportCriteria).where(eq(drizzleSchema.reportCriteria.ledgerId, currentLedger.value?.id ?? ''))
      for (const r of reports) {
        const updatedHierarchy = _recursiveRemoveIds(r.hierarchy!, toBeRemovedIds)
        await tx.update(drizzleSchema.reportCriteria).set({ hierarchy: updatedHierarchy as HierarchyNodeType }).where(eq(drizzleSchema.reportCriteria.id, r.id))
      }

      // 6) 統計移除關聯 (任一個清單中，id 相等的，移除該值)
      const statistics = await tx.select().from(drizzleSchema.statisticSettings).where(eq(drizzleSchema.statisticSettings.ledgerId, currentLedger.value?.id ?? ''))
      for (const s of statistics) {
        if (s.txnFilterCriterion?.categoryIds?.includes(fromId)) {
          s.txnFilterCriterion.categoryIds = s.txnFilterCriterion.categoryIds.filter(id => id !== fromId)
          await tx.update(drizzleSchema.statisticSettings).set({ txnFilterCriterion: s.txnFilterCriterion as StatisticSetting['txnFilterCriterion'] }).where(eq(drizzleSchema.statisticSettings.id, s.id))
        }
      }
    })

    eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
    broadcastDataChange();
  }

  /**
   * 更新分類順序
   * 
   * @param orders - 分類順序
   */
  const updateOrders = async (orders: { id: string, order: number }[]): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    for (const order of orders) {
      await db.value!.update(drizzleSchema.categories).set({ order: order.order }).where(eq(drizzleSchema.categories.id, order.id))
    }
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 更新子分類順序
   * 
   * @param orders - 子分類順序
   */
  const updateChildOrders = async (orders: { id: string, order: number }[]): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    for (const order of orders) {
      await db.value!.update(drizzleSchema.subcategories).set({ order: order.order }).where(eq(drizzleSchema.subcategories.id, order.id))
    }
    await fetchAll()
    broadcastDataChange();
  }

  return {
    allCategoryMap: computed(() => allCategoryMap.value),
    allSubcategoryMap: computed(() => allSubcategoryMap.value),
    fetchAll: fetchAll,
    add,
    update,
    remove,
    addChild,
    updateChild,
    removeChild,
    updateOrders,
    updateChildOrders,
    merge,
  }
}
