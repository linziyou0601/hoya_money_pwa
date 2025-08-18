import { eq, or } from 'drizzle-orm';
import type { Account, NewAccount } from '~/database/schemas';
import { useBrowserSync } from './useBrowserSync';

export const useAccounts = () => {
  const { broadcastDataChange } = useBrowserSync();
  const { db, isInitialized, drizzleSchema } = useDatabase()

  const { useRateMapState, useAccountMapState, useTxnHeaderMapState, useTxnDetailMapState } = useStates();
  const allAccountMap = useAccountMapState();

  // Related data
  const { currentLedger } = useLedgers()
  const allTxnHeaderMap = useTxnHeaderMapState();
  const allTxnDetailMap = useTxnDetailMapState();
  const rateMap = useRateMapState()

  /**
   * 取得所有帳戶
   * 
   * @returns 帳戶列表
   */
  const fetchAll = async (): Promise<Account[]> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) return []
    const fetchedAccounts = await db.value!.select().from(drizzleSchema.accounts).where(eq(drizzleSchema.accounts.ledgerId, currentLedger.value?.id ?? '')).execute()
    allAccountMap.value = fetchedAccounts.reduce((acc, account) => {
      acc[account.id] = account;
      return acc;
    }, {} as { [key: string]: Account });
    return fetchedAccounts;
  };

  /**
   * 新增帳戶
   * 
   * @param newAccountData - 新增的帳戶資料
   * @returns 新增的帳戶ID
   */
  const add = async (newAccountData: NewAccount): Promise<string | undefined> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized');
    const resultAccount = await db.value!.insert(drizzleSchema.accounts).values(newAccountData).returning();
    await fetchAll();
    broadcastDataChange();
    return resultAccount[0]?.id
  };

  /**
   * 更新帳戶
   * 
   * @param accountId - 帳戶ID
   * @param updatedAccountData - 更新的帳戶資料
   */
  const update = async (accountId: string, updatedAccountData: Partial<Account>): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized');
    await db.value!.update(drizzleSchema.accounts).set(updatedAccountData).where(eq(drizzleSchema.accounts.id, accountId));
    await fetchAll();
    broadcastDataChange();
  };

  /**
   * 刪除帳戶
   *
   * @description 會在刪除前檢查是否仍被交易或週期樣板引用；若有引用則丟出 i18n key 錯誤
   * @param accountId 帳戶 ID
   * @throws 'error.account_in_use_by_transaction' 當帳戶仍被任何交易明細引用時
   * @throws 'error.account_in_use_by_periodic' 當帳戶仍被任何週期樣板引用時
   */
  const remove = async (accountId: string): Promise<void> => {
    if (!isInitialized.value || !db.value || !currentLedger.value) throw new Error('Database not initialized');

    // 1) 檢查是否被交易使用
    const relatedDetails = await db.value!
      .select({ id: drizzleSchema.txnDetails.id })
      .from(drizzleSchema.txnDetails)
      .where(
        or(
          eq(drizzleSchema.txnDetails.accountInId, accountId),
          eq(drizzleSchema.txnDetails.accountOutId, accountId)
        )
      )
      .limit(1)
      .execute()

    if ((relatedDetails as unknown[]).length > 0) {
      throw new Error('account.in_use_by_transaction');
    }

    // 2) 檢查是否被週期樣板使用（掃 JSONB）
    const periodics = await db.value!
      .select({ id: drizzleSchema.periodics.id, savedTxnHeader: drizzleSchema.periodics.savedTxnHeader })
      .from(drizzleSchema.periodics)
      .where(eq(drizzleSchema.periodics.ledgerId, currentLedger.value.id))
      .execute()
    const usedInPeriodics = periodics.some(p =>
      (p.savedTxnHeader?.txnDetails ?? []).some(d => d.accountInId === accountId || d.accountOutId === accountId)
    )
    if (usedInPeriodics) {
      throw new Error('account.in_use_by_periodic');
    }

    // 3) 刪除帳戶
    await db.value!.delete(drizzleSchema.accounts).where(eq(drizzleSchema.accounts.id, accountId));
    await fetchAll();
    broadcastDataChange();
  };

  /**
   * 更新帳戶順序
   * 
   * @param orders - 帳戶順序
   */
  const updateOrders = async (orders: { id: string, order: number }[]): Promise<void> => {
    if (!isInitialized.value || !db.value) throw new Error('Database not initialized');
    for (const order of orders) {
      await db.value!.update(drizzleSchema.accounts).set({ order: order.order }).where(eq(drizzleSchema.accounts.id, order.id))
    }
    await fetchAll();
    broadcastDataChange();
  }

  /**
   * 取得當天結束後的帳戶餘額
   * 
   * @param account - 帳戶
   * @param date - 日期
   * @returns 當天結束後的帳戶餘額
   */
  const getAtMomentBalance = (account: Account, date: Date = new Date()): ComputedRef<number> => {
    return computed(() => {
      // 取得匯率用的函數 (先從 txExRateMap 取得，如果沒有，則從 rateMap 取得)
      const rateFunc = (from: string, to: string, txExRateMap?: Record<string, number> | null) => {
        return txExRateMap?.[`${from}${to}`] ?? getRate(rateMap.value, from, to);
      };

      // 取得當天結束後的時間
      const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)

      // 先過濾相關的交易詳情，避免重複計算
      const relevantDetails = Object.values(allTxnDetailMap.value)
        .filter(detail => detail.accountInId === account.id || detail.accountOutId === account.id)
        .filter(detail => !isAfter(allTxnHeaderMap.value[detail.txnHeaderId]?.datetime, endOfDay))

      // 計算新值
      const totalIn = relevantDetails
        .filter(detail => detail.accountInId === account.id)
        .reduce((acc, detail) => {
          const txnHeader = allTxnHeaderMap.value[detail.txnHeaderId]
          return acc + detail.amount * rateFunc(detail.currency!, account.currency!, txnHeader!.exRateMap);
        }, 0)

      const totalOut = relevantDetails
        .filter(detail => detail.accountOutId === account.id)
        .reduce((acc, detail) => {
          const txnHeader = allTxnHeaderMap.value[detail.txnHeaderId]
          return acc + detail.amount * rateFunc(detail.currency!, account.currency!, txnHeader!.exRateMap);
        }, 0)

      const balance = (account.initialBalance ?? 0) + totalIn - totalOut;

      return balance;
    })
  }

  /**
   * 取得帳戶的期間資訊
   * 
   * @param account - 帳戶
   * @param date - 日期
   * @returns 期間資訊
   */
  const _getBillClosingPeriod = (account: Account, date: Date = new Date()): {
    start: Date,
    end: Date,
  } => {
    // 如果沒有結帳日，則使用當月的開始日期和結束日期
    if (!account.billClosingDay) {
      return {
        start: getStartDateOfMonth(date),
        end: getEndOfDate(getEndDateOfMonth(date))
      };
    }
    // 取得結束日期的「年/月」，如果目前日期的「日」大於結帳日，則將「月」+1
    let ending = date;
    if (ending.getDate() > account.billClosingDay) {
      ending = new Date(ending.getFullYear(), ending.getMonth() + 1, 1);
    }
    // 取得開始日期的「年/月」，為結束日期的「年/月-1」
    const starting = new Date(ending.getFullYear(), ending.getMonth() - 1, 1);
    // 取得開始日期的「月」的最後一天
    const startMonthLastDay = getDateByEndDayWithinDate(account.billClosingDay, starting);
    // 取得結束日期的「月」的最後一天
    const endMonthLastDay = getDateByEndDayWithinDate(account.billClosingDay, ending);
    // 將開始日期設為開始月的結帳日+1
    // 將結束日期設為結束月的結帳日
    return {
      start: new Date(starting.getFullYear(), starting.getMonth(), startMonthLastDay.getDate() + 1),
      end: getEndOfDate(new Date(ending.getFullYear(), ending.getMonth(), endMonthLastDay.getDate()))
    };
  }

  /**
   * 取得帳戶的期間資訊
   * 
   * @param account - 帳戶
   * @param date - 日期
   * @returns 期間資訊
   */
  const getPeriod = (account: Account, date: Date = new Date()): {
    start: Date,
    end: Date,
  } => {
    return _getBillClosingPeriod(account, date);
  }

  /**
   * 取得帳戶的分組
   * 
   * @param account - 帳戶
   * @returns 分組
   */
  const getGroup = (account: Account): string => {
    if (!account.toBeCounted) {
      return '不計入總額'
    }
    if (!account.toBeShown) {
      return '封存'
    }
    return account.group ?? '其他'
  }

  return {
    allAccountMap: computed(() => allAccountMap.value),
    fetchAll,
    add,
    update,
    remove,
    getAtMomentBalance,
    getPeriod,
    getGroup,
    updateOrders
  };
};