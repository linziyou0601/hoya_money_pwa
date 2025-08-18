import { eq } from 'drizzle-orm'
import type { NewReportCriterion, NewStatisticSetting, ReportCriterion, StatisticSetting } from '~/database/schemas'
import { useBrowserSync } from './useBrowserSync'

export const useReports = () => {
  const { broadcastDataChange } = useBrowserSync();
  const { db, isInitialized, drizzleSchema } = useDatabase()
  const { useReportCriterionMapState, useStatisticSettingMapState } = useStates()
  const allReportCriterionMap = useReportCriterionMapState()
  const allStatisticSettingMap = useStatisticSettingMapState()

  const { currentLedger } = useLedgers()

  /**
   * 取得所有報表設定
   * 
   * @returns 報表設定列表
   */
  const fetchAll = async (): Promise<{
    reportCriteria: ReportCriterion[]
    statisticSettings: StatisticSetting[]
  }> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) return { reportCriteria: [], statisticSettings: [] }
    const [fetchedCriteria, fetchedSettings] = await Promise.all([
      db.value!.select().from(drizzleSchema.reportCriteria).where(eq(drizzleSchema.reportCriteria.ledgerId, currentLedger.value?.id ?? '')),
      db.value!.select().from(drizzleSchema.statisticSettings).where(eq(drizzleSchema.statisticSettings.ledgerId, currentLedger.value?.id ?? '')),
    ])
    allReportCriterionMap.value = fetchedCriteria.reduce((acc, criterion) => {
      acc[criterion.id] = criterion;
      return acc;
    }, {} as { [key: string]: ReportCriterion });
    allStatisticSettingMap.value = fetchedSettings.reduce((acc, setting) => {
      acc[setting.id] = setting;
      return acc;
    }, {} as { [key: string]: StatisticSetting });
    return { reportCriteria: fetchedCriteria, statisticSettings: fetchedSettings }
  }

  /**
   * 新增報表設定
   * 
   * @param newCriterion - 新增的報表設定資料
   * @returns 新增的報表設定ID
   */
  const addReportCriterion = async (newCriterion: NewReportCriterion): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultReportCriterion = await db.value!.insert(drizzleSchema.reportCriteria).values(newCriterion).returning()
    await fetchAll()
    broadcastDataChange();
    return resultReportCriterion[0]?.id
  }

  /**
   * 更新報表設定
   * 
   * @param id - 報表設定ID
   * @param updatedCriterion - 更新的報表設定資料
   */
  const updateReportCriterion = async (id: string, updatedCriterion: Partial<NewReportCriterion>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.reportCriteria).set(updatedCriterion).where(eq(drizzleSchema.reportCriteria.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除報表設定
   * 
   * @param id - 報表設定ID
   */
  const deleteReportCriterion = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.delete(drizzleSchema.reportCriteria).where(eq(drizzleSchema.reportCriteria.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 新增統計設定
   * 
   * @param newSetting - 新增的統計設定資料
   * @returns 新增的統計設定ID
   */
  const addStatisticSetting = async (newSetting: NewStatisticSetting): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultStatisticSetting = await db.value!.insert(drizzleSchema.statisticSettings).values(newSetting).returning()
    await fetchAll()
    broadcastDataChange();
    return resultStatisticSetting[0]?.id
  }

  /**
   * 更新統計設定
   * 
   * @param id - 統計設定ID
   * @param updatedSetting - 更新的統計設定資料
   */
  const updateStatisticSetting = async (id: string, updatedSetting: Partial<NewStatisticSetting>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.statisticSettings).set(updatedSetting).where(eq(drizzleSchema.statisticSettings.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除統計設定
   * 
   * @param id - 統計設定ID
   */
  const deleteStatisticSetting = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.delete(drizzleSchema.statisticSettings).where(eq(drizzleSchema.statisticSettings.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  return {
    allReportCriterionMap: computed(() => allReportCriterionMap.value),
    allStatisticSettingMap: computed(() => allStatisticSettingMap.value),
    fetchAll,
    addReportCriterion,
    updateReportCriterion,
    deleteReportCriterion,
    addStatisticSetting,
    updateStatisticSetting,
    deleteStatisticSetting,
  }
}
