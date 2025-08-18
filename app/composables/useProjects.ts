import { eq } from 'drizzle-orm'
import { eventBus, APP_EVENTS } from '~/utils/events'
import type { NewProject, Periodic, Project } from '~/database/schemas'
import { useBrowserSync } from './useBrowserSync'

export interface ProjectPeriodCashFlow {
  [periodKey: string]: {
    [dateKey: string]: {
      [categoryKey: string]: number
    }
  }
}

export interface ProjectPeriodInfo {
  start: Date;
  end: Date;
  periodKey: string;
  lowerBoundBalance: number;
  balance: number;
  spent: number;
  typeSpent: { [type: string]: number };
  avgPerDay: number;
}

export const useProjects = () => {
  const { broadcastDataChange } = useBrowserSync();
  const { db, isInitialized, drizzleSchema } = useDatabase()

  const { useRateMapState, useAccountMapState, useProjectMapState, useTxnHeaderMapState, useTxnDetailMapState } = useStates()
  const allProjectMap = useProjectMapState()

  // Related data
  const { currentLedger } = useLedgers()
  const allAccountMap = useAccountMapState();
  const allTxnHeaderMap = useTxnHeaderMapState();
  const allTxnDetailMap = useTxnDetailMapState();
  const rateMap = useRateMapState()

  /**
   * 取得所有專案
   * 
   * @returns 專案列表
   */
  const fetchAll = async (): Promise<Project[]> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) return []
    const fetchedProjects = await db.value!.select().from(drizzleSchema.projects).where(eq(drizzleSchema.projects.ledgerId, currentLedger.value?.id ?? '')).orderBy(drizzleSchema.projects.order)
    allProjectMap.value = fetchedProjects.reduce((acc, project) => {
      acc[project.id] = project;
      return acc;
    }, {} as { [key: string]: Project });
    return fetchedProjects
  }

  /**
   * 新增專案
   * 
   * @param newProject - 新增的專案資料
   * @returns 新增的專案ID
   */
  const add = async (newProject: NewProject): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultProject = await db.value!.insert(drizzleSchema.projects).values(newProject).returning()
    await fetchAll()
    broadcastDataChange();
    return resultProject[0]?.id
  }

  /**
   * 更新專案
   * 
   * @param id - 專案ID
   * @param updatedProject - 更新的專案資料
   */
  const update = async (id: string, updatedProject: Partial<NewProject>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.projects).set(updatedProject).where(eq(drizzleSchema.projects.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除專案
   *
   * @description 會清空所有交易細項與週期樣板中的 projectId，最後刪除專案
   * @param id 專案 ID
   */
  const remove = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) throw new Error('Database not initialized')

    await db.value!.transaction(async (tx) => {
      // 1) 將所有 txnDetails 對該 project 的關聯清空（schema 將改為 set null，但保險手動）
      await tx.update(drizzleSchema.txnDetails).set({ projectId: null as unknown as string }).where(eq(drizzleSchema.txnDetails.projectId, id))

      // 2) 清理 periodics.savedTxnHeader.txnDetails[*].projectId
      const periodics = await tx
        .select({ id: drizzleSchema.periodics.id, savedTxnHeader: drizzleSchema.periodics.savedTxnHeader })
        .from(drizzleSchema.periodics)
        .where(eq(drizzleSchema.periodics.ledgerId, currentLedger.value?.id ?? ''))
      for (const p of periodics) {
        p.savedTxnHeader?.txnDetails?.filter(d => d.projectId === id).forEach(d => d.projectId = null as unknown as string)
        await tx.update(drizzleSchema.periodics).set({ savedTxnHeader: p.savedTxnHeader as Periodic['savedTxnHeader'] }).where(eq(drizzleSchema.periodics.id, p.id))
      }

      // 3) 刪除專案
      await tx.delete(drizzleSchema.projects).where(eq(drizzleSchema.projects.id, id))
    })
    eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
    broadcastDataChange();
  }

  /**
   * 更新專案順序
   * 
   * @param orders - 專案順序
   */
  const updateOrders = async (orders: { id: string, order: number }[]): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized');
    for (const order of orders) {
      await db.value!.update(drizzleSchema.projects).set({ order: order.order }).where(eq(drizzleSchema.projects.id, order.id))
    }
    await fetchAll();
    broadcastDataChange();
  }

  /**
   * 取得專案的週期唯一識別碼
   * 
   * @param start - 開始日期
   * @param end - 結束日期
   * @returns 週期唯一識別碼
   */
  const getProjectPeriodKey: (start: Date, end: Date) => string = (start, end) => {
    return `${formatYYYYMMDDText(start)}-${formatYYYYMMDDText(end)}`;
  }

  /**
   * 取得專案的週期
   * 
   * @param project - 專案
   * @param date - 日期
   * @returns 週期
   */
  const getPeriod = (project: Project, date: Date = new Date()): ComputedRef<{
    start: Date,
    end: Date,
  }> => {
    const spcDate = date ?? new Date();
    const periodicData = {
      type: project.periodic?.type,
      start: project.periodic?.start ? getDateFromIsoString(project.periodic.start) : undefined,
      end: project.periodic?.end ? getDateFromIsoString(project.periodic.end) : undefined,
      startDay: project.periodic?.startDay
    }
    return computed(() => {
      if (periodicData.type === "一次") {
        return { start: periodicData.start as Date, end: getEndOfDate(periodicData.end as Date) };
      } else if (periodicData.type === "每月") {
        // 取得開始日
        const projectStartDay = periodicData.startDay as number;
        // 若今天日期大於等於開始日，則週期為本月（終止月為下個月）；否則週期為上個月（終止月為本月）
        const offsetFuture = spcDate.getDate() >= projectStartDay ? 1 : 0;
        // 取得週期的終止月份、起始月份的第一天
        const firstDateOfEndingMonth: Date = new Date(spcDate.getFullYear(), spcDate.getMonth() + offsetFuture, 1);
        const firstDateOfStartingMonth: Date = new Date(firstDateOfEndingMonth.getFullYear(), firstDateOfEndingMonth.getMonth() - 1, 1);
        // 取得週期的終止日（下個週期第一天的前一天）、起始日（本週期第一天）
        const ending = getEndOfDate(getDateAddDays(firstDateOfEndingMonth, -1));
        const starting = getStartOfDate(firstDateOfStartingMonth);
        return { start: starting, end: ending };
      } else {
        // 取得開始日期
        const projectStartDate = periodicData.start as Date;
        // 若今天日期大於等於開始日，則週期為本年（終止年為下一年）；否則週期為上一年（終止年為本年）
        const offsetFuture = spcDate.getMonth() > projectStartDate.getMonth()
          || (spcDate.getMonth() === projectStartDate.getMonth() && spcDate.getDate() >= projectStartDate.getDate()) ? 1 : 0;
        // 取得週期的終止月份、起始月份的第一天
        const firstDateOfEndingMonth: Date = new Date(spcDate.getFullYear() + offsetFuture, projectStartDate.getMonth(), 1);
        const firstDateOfStartingMonth: Date = new Date(firstDateOfEndingMonth.getFullYear() - 1, projectStartDate.getMonth(), 1);
        // 取得週期的終止日（下個週期第一天的前一天）、起始日（本週期第一天）
        const ending = getEndOfDate(getDateAddDays(firstDateOfEndingMonth, -1));
        const starting = getStartOfDate(firstDateOfStartingMonth);
        return { start: starting, end: ending };
      }
    })
  }

  /**
   * 取得專案的狀態
   * 
   * @param project - 專案
   * @param date - 日期
   * @returns 狀態
   */
  const getGroup = (project: Project, date?: Date): string => {
    const today: Date = date ?? new Date();
    const period: { [key: string]: Date } = getPeriod(project, today).value;
    // 公式：若傳入時間>=週期結束日，則為結束；若傳入時間<週期開始日，則為未開始；否則為進行中
    return !project.toBeShown
      ? "封存" : !isBefore(today, period.end)
        ? "已結束" : isBefore(today, period.start)
          ? "未開始" : "進行中";
  }

  /**
   * 取得專案的期間及現金流資料
   * 
   * @param project - 專案
   * @param useCache - 是否使用快取
   * @returns 期間及現金流資料
   */
  const getCashFlow = (project: Project): ComputedRef<ProjectPeriodCashFlow> => {
    return computed(() => {
      // 取得匯率用的函數 (先從 txExRateMap 取得，如果沒有，則從 rateMap 取得)
      const rateFunc = (from: string, to: string, txExRateMap?: Record<string, number> | null) => {
        return txExRateMap?.[`${from}${to}`] ?? getRate(rateMap.value, from, to);
      };

      // 先過濾相關的交易詳情，避免重複計算
      const relevantDetails = Object.values(allTxnDetailMap.value)
        .filter(detail => detail.projectId === project.id)

      // 建立結果對象
      const result: ProjectPeriodCashFlow = {};
      for (const txnDetail of relevantDetails) {
        const txnHeader = allTxnHeaderMap.value[txnDetail.txnHeaderId];
        const txnDatetime = txnHeader!.datetime;
        const projectPeriod = getPeriod(project, txnDatetime).value;
        const periodKey = getProjectPeriodKey(projectPeriod.start, projectPeriod.end);
        const dateKey = formatYYYYMMDDText(txnDatetime);
        const categoryKey = txnDetail.categoryId!;

        // 設定MAP的KEY
        result[periodKey] ??= {};
        result[periodKey][dateKey] ??= {};
        result[periodKey][dateKey][categoryKey] ??= 0;
  
        // 若資料在週期之外，不計入
        if (project.periodic?.type === '一次' &&
          (isBefore(txnDatetime, projectPeriod.start)
            || isAfter(txnDatetime, projectPeriod.end))) {
          continue;
        }
        // 若不計入預算者，不計算
        if (!txnDetail.toBeCounted) {
          continue;
        }
        // 若有in的資料，加到該筆專案的類別下（單純餘額加總，不管轉出轉入）
        if (txnDetail.accountInId !== null) {
          // 先exRate[txnD->account]再exRate[account->project]
          const account = allAccountMap.value[txnDetail.accountInId];
          const amount = txnDetail.amount * rateFunc(txnDetail.currency!, account!.currency!, txnHeader!.exRateMap) * rateFunc(account!.currency!, project.currency!);
          result[periodKey][dateKey][categoryKey] = (result[periodKey][dateKey][categoryKey] ?? 0) + amount;
        }
        // 若有out的資料，減到該筆專案的類別下（單純餘額加總，不管轉出轉入）
        if (txnDetail.accountOutId !== null) {
          // 先exRate[txnD->account]再exRate[account->project]
          const account = allAccountMap.value[txnDetail.accountOutId];
          const amount = txnDetail.amount * rateFunc(txnDetail.currency!, account!.currency!, txnHeader!.exRateMap) * rateFunc(account!.currency!, project.currency!);
          result[periodKey][dateKey][categoryKey] = (result[periodKey][dateKey][categoryKey] ?? 0) - amount;
        }
      }

      return result;
    })
  }

  /**
   * 取得專案的期間資訊
   * 
   * @param project - 專案
   * @param date - 日期
   * @returns 期間資訊
   */
  const getPeriodInfo = (project: Project, date: Date = new Date()): ComputedRef<ProjectPeriodInfo> => {
    return computed(() => {
      const today: Date = date ?? new Date();

      // 取得匯率用的函數
      const cashFlow = getCashFlow(project).value;

      // ---------- period ----------
      const projectPeriod = getPeriod(project, today).value;
      const periodKey = getProjectPeriodKey(projectPeriod.start, projectPeriod.end);
      const dateKey = formatYYYYMMDDText(today);

      // ---------- spent ----------
      let spent: number = 0;                           // 花費總計（只加總到當日[dateKey]）
      const dateSpent: { [key: string]: number } = {}; // 日花費總計（會將cashFlow結果正負號倒置）
      const typeSpent: { [key: string]: number } = {}; // 日類別花費總計（會將cashFlow結果正負號倒置）
      for (const dKey of Object.keys(cashFlow[periodKey] ?? {})) {
        if (dKey <= dateKey) {
          for (const typeKey of Object.keys(cashFlow?.[periodKey]?.[dKey] ?? {})) {
            const amount = (cashFlow?.[periodKey]?.[dKey]?.[typeKey] ?? 0) * -1;
            // 花費總計
            spent += amount;
            // 日花費總計
            dateSpent[dKey] ??= 0;
            dateSpent[dKey] = dateSpent[dKey]! + amount;
            // 日類別花費總計
            typeSpent[typeKey] ??= 0;
            typeSpent[typeKey] = typeSpent[typeKey]! + amount;
          }
        }
      }
      // ---------- balance ----------
      const balance = (project.totalBudget ?? 0) - spent;
      // ---------- average per day ----------
      let avgPerDay: number;
      if (isAfter(today, projectPeriod.end)) {
        avgPerDay = 0;
      } else if (project.avgPerDay === "剩餘比例") {
        const _total = balance + (dateSpent[dateKey] ?? 0);           // 全部(餘額 + 當日已花)
        const _days = daysBetweenContains(today, projectPeriod.end);  // 到期末天數(含當日)
        const _dateSpent = dateSpent[dateKey] ?? 0;                   // 當日已花
        // 當日平均可花[全部(餘額 + 當日已花) / 到期末天數(含當日)] - 當日已花 = 當日平均之剩餘可花
        avgPerDay = (_total / _days) - _dateSpent;
      } else {
        const _total = project.totalBudget ?? 0;                                    // 全部(總額)
        const _days = daysBetweenContains(projectPeriod.start, projectPeriod.end);  // 期間天數(含當日)
        const _dateSpent = dateSpent[dateKey] ?? 0;                                 // 當日已花
        // 當日平均可花[全部(總額) / 期間天數(含當日)] - 當日已花 = 當日平均之剩餘可花
        avgPerDay = (_total / _days) - _dateSpent;
      }

      const result: ProjectPeriodInfo = {
        start: projectPeriod.start,
        end: projectPeriod.end,
        periodKey: periodKey,
        lowerBoundBalance: (project.totalBudget ?? 0) * (project.threshold ?? 0),
        balance: balance,
        spent: spent,
        typeSpent: typeSpent,
        avgPerDay: avgPerDay,
      };

      return result;
    })
  }

  return {
    allProjectMap: computed(() => allProjectMap.value),
    fetchAll,
    add,
    update,
    remove,
    updateOrders,
    getPeriod,
    getGroup,
    getCashFlow,
    getPeriodInfo,
  }
}
