import { eq } from 'drizzle-orm'
import type { Ledger, NewLedger } from '~/database/schemas'
import { useBrowserSync } from './useBrowserSync'

export const useLedgers = () => {
  const { broadcastDataChange } = useBrowserSync();
  const { db, isInitialized, drizzleSchema } = useDatabase()

  const { useLedgerCurrentState, useLedgerMapState } = useStates()
  const allLedgerMap = useLedgerMapState()

  const currentLedger = useLedgerCurrentState()

  /**
   * 切換帳本
   * 
   * @param ledger - 帳本
   */
  const change = (ledger: Ledger | null) => {
    currentLedger.value = ledger
  }

  /**
   * 取得所有帳本
   * 
   * @returns 帳本列表
   */
  const fetchAll = async (): Promise<Ledger[]> => {
    if (!isInitialized.value || !db.value) return []
    const fetchedLedgers = await db.value!.select().from(drizzleSchema.ledgers)
    allLedgerMap.value = fetchedLedgers.reduce((acc, ledger) => {
      acc[ledger.id] = ledger;
      return acc;
    }, {} as { [key: string]: Ledger });

    // 設定目前帳本
    if (!currentLedger.value) {
      currentLedger.value = fetchedLedgers?.[0] ?? null
    } else {
      currentLedger.value = fetchedLedgers.find(ledger => ledger.id === currentLedger.value?.id) ?? null
    }

    // 如果帳本為空，嘗試切換到第一個帳本
    if (!currentLedger.value && fetchedLedgers.length > 0) {
      currentLedger.value = fetchedLedgers?.[0] ?? null
    }

    // 回傳所有帳本
    return fetchedLedgers
  }

  /**
   * 新增帳本
   * 
   * @param newLedger - 新增的帳本資料
   * @returns 新增的帳本ID
   */
  const add = async (newLedger: NewLedger): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultLedger = await db.value!.insert(drizzleSchema.ledgers).values(newLedger).returning()
    await fetchAll()
    broadcastDataChange();
    return resultLedger[0]?.id
  }

  /**
   * 更新帳本
   * 
   * @param id - 帳本ID
   * @param updatedLedger - 更新的帳本資料
   */
  const update = async (id: string, updatedLedger: Partial<NewLedger>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.ledgers).set(updatedLedger).where(eq(drizzleSchema.ledgers.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除帳本
   * 
   * @param id - 帳本ID
   */
  const remove = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    // Note: onDelete: 'cascade' in related schemas will handle deleting all associated data.
    await db.value!.delete(drizzleSchema.ledgers).where(eq(drizzleSchema.ledgers.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  return {
    currentLedger: computed(() => currentLedger.value),
    allLedgerMap: computed(() => allLedgerMap.value),
    change,
    fetchAll,
    add,
    update,
    remove,
  }
}
