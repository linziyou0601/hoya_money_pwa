import { eq } from 'drizzle-orm'
import { RRule } from 'rrule'
import type { ComposerTranslation } from 'vue-i18n'
import { eventBus, APP_EVENTS } from '~/utils/events'
import type { NewPeriodic, Periodic } from '~/database/schemas'
import { useBrowserSync } from './useBrowserSync'

const { usePeriodicMapState } = useStates();
const { broadcastDataChange } = useBrowserSync();

export interface PeriodicFrequency {
  frequency: 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly',
  interval: number,
  weekdays?: number[],
  monthday?: number,
  until?: Date | null | undefined,
}

export const usePeriodics = () => {
  const { db, isInitialized, drizzleSchema } = useDatabase()
  const { currentLedger } = useLedgers()

  const allPeriodicMap = usePeriodicMapState()

  /**
   * 取得所有週期性交易
   * 
   * @returns 週期性交易列表
   */
  const fetchAll = async (): Promise<Periodic[]> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) return []
    const fetchedPeriodics = await db.value!.select().from(drizzleSchema.periodics).where(eq(drizzleSchema.periodics.ledgerId, currentLedger.value?.id ?? ''))
    allPeriodicMap.value = fetchedPeriodics.reduce((acc, periodic) => {
      acc[periodic.id] = periodic;
      return acc;
    }, {} as { [key: string]: Periodic });
    return fetchedPeriodics
  }

  /**
   * 新增週期性交易
   * 
   * @param newPeriodic - 新增的週期性交易資料
   * @returns 新增的週期性交易ID
   */
  const add = async (newPeriodic: NewPeriodic): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    const resultPeriodic = await db.value!.insert(drizzleSchema.periodics).values(newPeriodic).returning()
    await fetchAll()
    broadcastDataChange();
    return resultPeriodic[0]?.id
  }

  /**
   * 更新週期性交易
   * 
   * @param id - 週期性交易ID
   * @param updatedPeriodic - 更新的週期性交易資料
   */
  const update = async (id: string, updatedPeriodic: Partial<NewPeriodic>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.update(drizzleSchema.periodics).set(updatedPeriodic).where(eq(drizzleSchema.periodics.id, id))
    await fetchAll()
    broadcastDataChange();
  }

  /**
   * 刪除週期性交易
   *
   * @description 會先將所有關聯的交易標頭 periodicId 清空，再刪除週期樣板
   * @param id 週期性交易 ID
   */
  const remove = async (id: string): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized')
    await db.value!.transaction(async (tx) => {
      // 1) 清空所有關聯的 txnHeaders.periodicId（在 schema 上是 set null，但部分 DB 需保險手動先清）
      await tx.update(drizzleSchema.txnHeaders).set({ periodicId: null as unknown as string }).where(eq(drizzleSchema.txnHeaders.periodicId, id))
      // 2) 刪除 periodic
      await tx.delete(drizzleSchema.periodics).where(eq(drizzleSchema.periodics.id, id))
    })
    eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
    broadcastDataChange();
  }

  /**
   * 解析RRule字串
   * 
   * @param rruleString - RRule字串
   * @returns RRule物件或null
   */
  const parseRRule = (rruleString: string | undefined): RRule | null => {
    if (!rruleString) return null
    try {
      return RRule.fromString(rruleString)
    } catch (error) {
      console.warn('Failed to parse RRule:', rruleString, error)
      return null
    }
  }

  /**
   * 從RRule物件取得頻率資訊
   * 
   * @param rrule - RRule物件
   * @returns 頻率資訊
   */
  const getFrequencyFromRRule = (rrule: RRule | null): PeriodicFrequency => {
    if (!rrule) return {
      frequency: 'once',
      interval: 0,
    }

    const monthlyPosDay: number | undefined = rrule.options.bymonthday[0] ?? undefined;
    const monthlyNegDay: number | undefined = rrule.options.bynmonthday[0] ?? undefined;
    switch (rrule.options.freq) {
      case RRule.DAILY: return {
        frequency: 'daily',
        interval: rrule.options.interval,
        until: rrule.options.until,
      }
      case RRule.WEEKLY: return {
        frequency: 'weekly',
        interval: rrule.options.interval,
        weekdays: rrule.options.byweekday,
        until: rrule.options.until,
      }
      case RRule.MONTHLY: return {
        frequency: 'monthly',
        interval: rrule.options.interval,
        monthday: monthlyPosDay ?? monthlyNegDay,
        until: rrule.options.until,
      }
      case RRule.YEARLY: return {
        frequency: 'yearly',
        interval: rrule.options.interval,
        until: rrule.options.until,
      }
      default: return {
        frequency: 'monthly',
        interval: 1,
        until: undefined,
      }
    }
  }

  /**
   * 取得下次執行日期
   * 
   * @param periodic - 週期性交易
   * @param referenceDate - 參考日期
   * @returns 下次執行日期或null
   */
  const getNextExecution = (periodic: Periodic, referenceDate?: Date): Date | null => {
    const rrule = parseRRule(periodic.rrule)
    if (!rrule) return null

    // 取得開始日期的 date instance
    const startDate = getDateFromIsoString(periodic.startDate)
    const endDate = rrule.options.until ?? null;
    const refDate = getStartOfDate(referenceDate ?? new Date())

    // 因為 rrule 的 dtstart 是 date instant，可以視為 UTC 時間，但是 js 沒有 localDateTime 的資料型態
    // 所以建議直接把計算過程中的所有時間都視為在 UTC 時間下進行 (以相同字串時間強加UTC時區資訊)，最後再轉換回 local 時間 (以相同字串時間強加本地時區資訊)
    const startDateWithoutTZ = getDateWithoutTZ(startDate!)
    const endDateWithoutTZ = endDate === null ? null : getDateWithoutTZ(endDate)
    const refDateWithoutTZ = getDateWithoutTZ(refDate)

    // 處理月週期的 bymonthday、bynmonthday
    const monthlyPosDay: number | undefined = rrule.options.bymonthday[0] ?? undefined;
    const monthlyNegDay: number | undefined = rrule.options.bynmonthday[0] ?? undefined;
    const monthlyDay: number | undefined = monthlyPosDay ?? monthlyNegDay;

    // 以開始日期為基準，建立新的RRule物件
    const normalizedRRule = new RRule({
        freq: rrule.options.freq,
        interval: rrule.options.interval,
        byweekday: rrule.options.freq === RRule.WEEKLY ? rrule.options.byweekday : undefined,
        bymonthday: rrule.options.freq === RRule.MONTHLY ? (monthlyDay ?? 1) : undefined,
        until: endDateWithoutTZ,
        dtstart: startDateWithoutTZ
    });

    // 若沒有結束時間，則只取下一次發生的時間；否則取開始時間到結束時間之間的所有發生時間，並以 refDate 為查詢基準，查詢後再轉換回 local 時間
    const nextDate = endDateWithoutTZ === null
      ? [normalizedRRule.after(refDateWithoutTZ, true)].map(d => getDateWithLocalTZ(d!))
      : normalizedRRule.between(refDateWithoutTZ, endDateWithoutTZ, true).map(d => getDateWithLocalTZ(d!))

    // 如果沒有下一次發生的時間，回傳 null
    if (nextDate.length === 0) {
        return null;
    } else {
        return nextDate[0] ?? null;
    }
  }

  /**
   * 建立RRule字串
   * 
   * @param options - 頻率選項
   * @returns RRule字串
   */
  const createRRuleString = (options: PeriodicFrequency): string => {
    if (options.frequency === 'once') return ''

    const freqMap = {
      daily: RRule.DAILY,
      weekly: RRule.WEEKLY,
      monthly: RRule.MONTHLY,
      yearly: RRule.YEARLY
    }

    const rruleOptions: Record<string, unknown> = {
      freq: freqMap[options.frequency],
      interval: options.interval || 1
    }

    if (options.weekdays && options.frequency === 'weekly') {
      const weekdayMap = [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA, RRule.SU]
      rruleOptions.byweekday = options.weekdays.map(day => weekdayMap[day])
    }

    if (options.monthday && options.frequency === 'monthly') {
      rruleOptions.bymonthday = options.monthday
    }

    if (options.until) {
      rruleOptions.until = options.until
    }

    const rrule = new RRule(rruleOptions)
    return rrule.toString()
  }

  /**
   * 取得RRule描述
   * 
   * @param translate - 翻譯函數
   * @param rruleString - RRule字串
   * @param short - 是否為簡短描述
   * @returns RRule描述
   */
  const getRRuleDescription = (translate: ComposerTranslation, rruleString?: string | null, short: boolean = false): ComputedRef<string> => {
    const $t = translate
    const weekdaysMap: Record<number, string> = {
      0: $t('option.weekdays.monday'),
      1: $t('option.weekdays.tuesday'),
      2: $t('option.weekdays.wednesday'),
      3: $t('option.weekdays.thursday'),
      4: $t('option.weekdays.friday'),
      5: $t('option.weekdays.saturday'),
      6: $t('option.weekdays.sunday'),
    }

    return computed(() => {

      const { frequency, interval, weekdays, monthday } = getFrequencyFromRRule(parseRRule(rruleString ?? undefined))
      const baseFrequencyText = ({
        once: $t('periodic.frequency_text.once_interval'),
        daily: $t('periodic.frequency_text.daily_interval', { interval }),
        weekly: $t('periodic.frequency_text.weekly_interval', { interval }),
        monthly: $t('periodic.frequency_text.monthly_interval', { interval }),
        yearly: $t('periodic.frequency_text.yearly_interval', { interval }),
      })[frequency]

      if (short) {
        return baseFrequencyText
      }

      if (frequency === 'weekly') {
        const weekdaysText = weekdays?.map(day => weekdaysMap[day]).join(', ')
        return `${baseFrequencyText} ${weekdaysText}`
      }

      if (frequency === 'monthly') {
        console.log('rruleDescription monthly', monthday)
        const monthdayText = monthday === -1
          ? $t('periodic.frequency_text.last_day')
          : $t('periodic.frequency_text.on_day', { day: monthday })
        return `${baseFrequencyText} ${monthdayText}`
      }
      return baseFrequencyText
    })
  }

  return {
    allPeriodicMap: computed(() => allPeriodicMap.value),
    fetchAll,
    add,
    update,
    remove,
    parseRRule,
    getFrequencyFromRRule,
    getNextExecution,
    createRRuleString,
    getRRuleDescription,
  }
}
