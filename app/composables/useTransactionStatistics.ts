import type { Account, Category, Project, Subcategory, TxnDetail, TxnHeader } from '~/database/schemas';
import type { CategoryStat, TransactionAmountInfo, TransactionFilterCriteria, TransactionInfo, TransactionStatisticInfo } from '~/types/transaction';

export const useTransactionStatistics = () => {

  const { getRate } = useRateUtils();

  // 動態取得避免在模組載入階段觸發 useDatabase()
  const { getAtMomentBalance } = useAccounts();
  const { getPeriod, getPeriodInfo } = useProjects();

  // Related data
  const {
    useRateMapState,
    useAccountMapState,
    useCategoryMapState,
    useSubCategoryMapState,
    useProjectMapState,
    usePeriodicMapState,
    useTxnHeaderMapState,
    useTxnDetailMapState,
    useTxnHeaderToDetailMapState
  } = useStates();
  const { getCurrency } = useProfile();
  const allAccountMap = useAccountMapState();
  const allCategoryMap = useCategoryMapState();
  const allSubCategoryMap = useSubCategoryMapState();
  const allProjectMap = useProjectMapState();
  const allPeriodicMap = usePeriodicMapState();
  const allTxnHeaderMap = useTxnHeaderMapState();
  const allTxnDetailMap = useTxnDetailMapState();
  const allTxnHeaderToDetailMap = useTxnHeaderToDetailMapState();
  const rateMap = useRateMapState()

  /**
   * 過濾交易明細
   * @param txnHeader - 交易標頭
   * @param txnDetail - 交易明細
   * @param searchText - 搜尋文字
   * @param criteria - 過濾條件
   * @returns 是否符合過濾條件
   */
  const _filterTxnByCriteria = (
    txnHeader: TxnHeader,
    txnDetail: TxnDetail,
    searchText?: string,
    criteria?: TransactionFilterCriteria,
  ) => {
    // 有啟用帳戶過濾時
    if ((criteria?.accountIds?.length ?? 0) > 0) {
      // 若所有帳戶都沒有符合過濾條件，則不符合過濾條件
      const accountIds = [txnDetail.accountInId, txnDetail.accountOutId].filter(Boolean);
      if (!criteria!.accountIds.some(id => accountIds.includes(id))) {
        return false
      }
    }
    // 有啟用類別過濾時
    if ((criteria?.categoryIds?.length ?? 0) > 0) {
      // 若類別或子類別沒有符合過濾條件，則不符合過濾條件
      const categoryIds = [
        txnDetail.categoryId,
        txnDetail.subcategoryId,
        `${txnDetail.categoryId}_NOSUB`,
      ].filter(Boolean);
      if (!categoryIds.some(id => criteria!.categoryIds.includes(id as string))) {
        return false
      }
    }
    // 有啟用專案過濾時
    if ((criteria?.projectIds?.length ?? 0) > 0) {
      // 若專案沒有符合過濾條件，則不符合過濾條件
      if (!txnDetail.projectId || !criteria!.projectIds.includes(txnDetail.projectId)) {
        return false
      }
    }
    // 有啟用金額下限過濾時
    if (criteria?.lowerBound !== undefined && criteria?.lowerBound !== null) {
      // 若金額小於下限，則不符合過濾條件
      if (txnDetail.amount < criteria!.lowerBound!) {
        return false
      }
    }
    // 有啟用金額上限過濾時
    if (criteria?.upperBound !== undefined && criteria?.upperBound !== null) {
      // 若金額大於上限，則不符合過濾條件
      if (txnDetail.amount > criteria!.upperBound!) {
        return false
      }
    }
    // 有啟用搜尋文字過濾時
    if (searchText) {
      // 標籤過濾
      const { tags: searchTags, text: processedSearchText } = extractTagAndText(searchText);
      const txnTags = extractTags(txnHeader.comment ?? '');
      if (searchTags.length > 0) {
        if (!searchTags.some((tag: string) => txnTags.includes(tag))) {
          return false
        }
      }

      // 關鍵字前處理
      const keywordsOfTarget = processedSearchText.trim().split(' ');
      const keywordsOfTxn: string[] = [];
      keywordsOfTxn.push(txnHeader?.comment ?? '');
      if (txnDetail.accountInId) keywordsOfTxn.push(allAccountMap.value[txnDetail.accountInId]?.name ?? '');
      if (txnDetail.accountOutId) keywordsOfTxn.push(allAccountMap.value[txnDetail.accountOutId]?.name ?? '');
      if (txnDetail.categoryId) keywordsOfTxn.push(allCategoryMap.value[txnDetail.categoryId]?.name ?? '');
      if (txnDetail.subcategoryId) keywordsOfTxn.push(allSubCategoryMap.value[txnDetail.subcategoryId]?.name ?? '');
      if (txnDetail.projectId) keywordsOfTxn.push(allProjectMap.value[txnDetail.projectId]?.name ?? '');

      // 關鍵字篩選
      const result = keywordsOfTarget.some((keywordOfTarget) => {
        return keywordsOfTxn.filter(Boolean).some((keywordOfTxn) => {
          return keywordOfTxn?.toLowerCase().includes(keywordOfTarget.toLowerCase());
        });
      });

      // 若關鍵字不在交易中，則不符合過濾條件
      if (!result) {
        return false
      }
    }

    // 日期處理
    if (criteria?.isRange) {
      // 如果是日期範圍過濾，則判斷日期是否在範圍內
      const start = getStartOfDate(getDateAddDays(new Date(), -criteria.dayRange!))
      if (txnHeader.datetime < start) {
        return false
      }
    } else {
      // 如果是單一日期過濾，則判斷日期是否在範圍內
      if (criteria?.startDate && criteria?.endDate) {
        return isBetween(txnHeader.datetime, criteria.startDate, criteria.endDate, true)
      } else if (criteria?.startDate) {
        return !isBefore(txnHeader.datetime, criteria.startDate)
      } else if (criteria?.endDate) {
        return !isAfter(txnHeader.datetime, criteria.endDate)
      }
    }
    return true
  }

  /**
   * 取得帳戶交易統計資訊
   * 
   * @param account - 帳戶
   * @param start - 開始日期
   * @param end - 結束日期
   * @returns 交易統計資訊
   */
  const getAccountTransactionStatisticInfo = (account: Account, start?: Date | null, end?: Date | null): ComputedRef<TransactionStatisticInfo[]> => {
    return computed(() => {
      // 先過濾相關的交易詳情，避免重複計算
      const relevantDetails = Object.values(allTxnDetailMap.value).filter(detail => 
        detail.accountInId === account.id || detail.accountOutId === account.id
      );

      // 依日期篩選並倒序排序
      const filteredDetails = relevantDetails.filter(detail => {
        const header = allTxnHeaderMap.value[detail.txnHeaderId];
        if (!header) return false;
        if (start && end) {
          return header.datetime >= start && header.datetime <= end;
        } else if (start) {
          return header.datetime >= start;
        } else if (end) {
          return header.datetime <= end;
        }
        return true;
      }).sort((a, b) => {
        const headerA = allTxnHeaderMap.value[a.txnHeaderId];
        const headerB = allTxnHeaderMap.value[b.txnHeaderId];
        if (!headerA || !headerB) return 0;
        return isBefore(headerA.datetime, headerB.datetime) ? 1 : -1;
      });

      // 計算餘額
      let atMomentBalance = getAtMomentBalance(account, end ?? undefined).value;

      // 建立結果
      const result: TransactionStatisticInfo[] = []
      for (const txnDetail of filteredDetails) {
        const category = allCategoryMap.value[txnDetail.categoryId];
        if (!category) continue;
        const subCategory = txnDetail.subcategoryId ? allSubCategoryMap.value[txnDetail.subcategoryId] : null;
        const txnHeader = allTxnHeaderMap.value[txnDetail.txnHeaderId];
        if (!txnHeader) continue;

        // 臨時變數
        let income = 0;
        let expense = 0;
        let transferIn = 0;
        let transferOut = 0;

        // 計算紀錄匯率金額
        const inAmount = txnDetail.accountInId === account.id ?
          txnDetail.amount * getRate(txnDetail.currency!, account.currency!, txnHeader!.exRateMap)
          : 0; // exRate[txnD->account]
        const outAmount = txnDetail.accountOutId === account.id
          ? txnDetail.amount * getRate(txnDetail.currency!, account.currency!, txnHeader!.exRateMap)
          : 0; // exRate[txnD->account]

        // 計算各類型金額
        if (txnDetail.accountInId && txnDetail.accountOutId) {
          transferIn += inAmount;
          transferOut += outAmount;
        } else if (txnDetail.accountInId) {
          income += inAmount;
        } else if (txnDetail.accountOutId) {
          expense += outAmount;
        }

        // 加入結果
        const txnStatistic: TransactionStatisticInfo = {
          id: txnDetail.id,
          txnHeader: txnHeader,
          txnDetails: [txnDetail],
          iconPath: category.iconPath ?? txnHeader.iconPath ?? 'assets/accounts/coins.png',
          iconColor: category.iconColor ?? txnHeader.iconColor ?? '#00aec4',
          categoryName: category.name,
          subCategoryName: subCategory?.name,
          comment: txnHeader.comment ?? '',
          currency: txnDetail.currency!,
          amount: txnDetail.amount,
          amountType: category.group as '收入' | '支出' | '轉移',
          projectNames: txnDetail.projectId ? [allProjectMap.value[txnDetail.projectId]?.name ?? ''] : [],
          accountNames: [txnDetail.accountOutId, txnDetail.accountInId]
            .filter(id => id !== null)
            .map(id => allAccountMap.value[id]?.name ?? ''),
          periodic: txnHeader.periodicId ? allPeriodicMap.value[txnHeader.periodicId] : undefined,
          balance: atMomentBalance,
          income: income,
          expense: expense,
          transferIn: transferIn,
          transferOut: transferOut
        };
        result.push(txnStatistic);

        // 更新餘額
        const thisAmountChange = income - expense + transferIn - transferOut;
        atMomentBalance -= thisAmountChange;
      }
      return result;
    })
  }

  /**
   * 取得專案交易統計資訊
   * 
   * @param project - 專案
   * @param start - 開始日期
   * @param end - 結束日期
   * @returns 交易統計資訊
   */
  const getProjectTransactionStatisticInfo = (project: Project, start?: Date | null, end?: Date | null): ComputedRef<TransactionStatisticInfo[]> => {
    return computed(() => {
      // 先過濾相關的交易詳情，避免重複計算
      const relevantDetails = Object.values(allTxnDetailMap.value).filter(detail => 
        detail.projectId === project.id
      );

      // 依日期篩選並順序排序
      const filteredDetails = relevantDetails.filter(detail => {
        const header = allTxnHeaderMap.value[detail.txnHeaderId];
        if (!header) return false;
        if (start && end) {
          return header.datetime >= start && header.datetime <= end;
        } else if (start) {
          return header.datetime >= start;
        } else if (end) {
          return header.datetime <= end;
        }
        return true;
      }).sort((a, b) => {
        const headerA = allTxnHeaderMap.value[a.txnHeaderId];
        const headerB = allTxnHeaderMap.value[b.txnHeaderId];
        if (!headerA || !headerB) return 0;
        return isBefore(headerA.datetime, headerB.datetime) ? -1 : 1;
      });

      // 初始餘額
      let lastPeriod = null;
      let lastMomentBalance = 0;

      // 建立結果
      const result: TransactionStatisticInfo[] = []
      for (const txnDetail of filteredDetails) {
        const category = allCategoryMap.value[txnDetail.categoryId];
        if (!category) continue;
        const subCategory = txnDetail.subcategoryId ? allSubCategoryMap.value[txnDetail.subcategoryId] : null;
        const txnHeader = allTxnHeaderMap.value[txnDetail.txnHeaderId];
        if (!txnHeader) continue;

        // 如果是第一筆，或者跨期了，都需要重新計算期間資訊
        if (lastPeriod === null || !isBetween(txnHeader.datetime, lastPeriod.start, lastPeriod.end, true)) {
          // 取得前一天的期間資訊 (以用來結算截至前一天的餘額)
          const prevDate = getStartOfDate(getDateAddDays(txnHeader.datetime, -1));

          // 取得目標日期所在的期間資訊
          const period = getPeriod(project, txnHeader.datetime).value;
          
          // 若前一天在本期開始日之前（包含上期結束日），表示跨入新期間，重設為期初餘額
          //     - 在 [x-1, x, y, y+1] 之中，滿足 x-1, x 的話
          // 若前一天在本期內，則需要取得截至前一天結束的餘額
          //     - 在 [x-1, x, y, y+1] 之中，滿足 y, y+1 的話
          //
          // 情況分析：
          // prevDate < y (本期開始日) 時：使用期初餘額
          //   - 包含 prevDate = x (上期結束日)
          //   - 包含 prevDate = x-1 (上期結束日前一天) 或更早
          // prevDate >= y (本期開始日) 時：使用截至前一天的餘額
          //   - prevDate = y (本期開始日) 或 y+1 等期內日期
          lastMomentBalance = isBefore(prevDate, period.start) 
            ? (project.totalBudget ?? 0) 
            : getPeriodInfo(project, prevDate).value.balance;

          lastPeriod = period;
        }

        // 臨時變數
        let income = 0;
        let expense = 0;
        let transferIn = 0;
        let transferOut = 0;

        // 計算紀錄匯率金額
        const inAccountCurrency = txnDetail.accountInId ? allAccountMap.value[txnDetail.accountInId]!.currency! : undefined;
        const outAccountCurrency = txnDetail.accountOutId ? allAccountMap.value[txnDetail.accountOutId]!.currency! : undefined;
        const inAmount = inAccountCurrency !== undefined
          ? txnDetail.amount * getRate(txnDetail.currency!, inAccountCurrency, txnHeader!.exRateMap) * getRate(inAccountCurrency, project.currency!)
          : 0; // 先 exRate[txnD->account] 再 exRate[account->project]
        const outAmount = outAccountCurrency !== undefined
          ? txnDetail.amount * getRate(txnDetail.currency!, outAccountCurrency, txnHeader!.exRateMap) * getRate(outAccountCurrency, project.currency!)
          : 0; // 先 exRate[txnD->account] 再 exRate[account->project]

        // 計算各類型金額
        if (txnDetail.accountInId && txnDetail.accountOutId) {
          transferIn += inAmount;
          transferOut += outAmount;
        } else if (txnDetail.accountInId) {
          income += inAmount;
        } else if (txnDetail.accountOutId) {
          expense += outAmount;
        }

        // 更新餘額
        if (txnDetail.toBeCounted) {
          lastMomentBalance += income - expense + transferIn - transferOut;
        }

        // 加入結果
        const txnStatistic: TransactionStatisticInfo = {
          id: txnDetail.id,
          txnHeader: txnHeader,
          txnDetails: [txnDetail],
          iconPath: category.iconPath ?? txnHeader.iconPath ?? 'assets/accounts/coins.png',
          iconColor: category.iconColor ?? txnHeader.iconColor ?? '#00aec4',
          categoryName: category.name,
          subCategoryName: subCategory?.name,
          comment: txnHeader.comment ?? '',
          currency: txnDetail.currency!,
          amount: txnDetail.amount,
          amountType: category.group as '收入' | '支出' | '轉移',
          projectNames: txnDetail.projectId ? [allProjectMap.value[txnDetail.projectId]?.name ?? ''] : [],
          accountNames: [txnDetail.accountOutId, txnDetail.accountInId]
            .filter(id => id !== null)
            .map(id => allAccountMap.value[id]?.name ?? ''),
          periodic: txnHeader.periodicId ? allPeriodicMap.value[txnHeader.periodicId] : undefined,
          balance: lastMomentBalance,
          income: income,
          expense: expense,
          transferIn: transferIn,
          transferOut: transferOut
        };
        result.push(txnStatistic);
      }

      // 倒序排序
      return result.reverse();
    })
  }

  /**
   * 取得交易明細統計資訊
   * 
   * @param filter - 過濾函數
   * @param start - 開始日期
   * @param end - 結束日期
   * @param specificCurrency - 特定幣別
   * @param byAccountExcluded - 是否排除帳戶總額計算 (預設為 true)
   * @returns 交易統計資訊
   */
  const getDetailTransactionStatisticInfo = (
    filter: (
      detail: TxnDetail,
      metadata: {
        allAccountMap: Record<string, Account>,
        allCategoryMap: Record<string, Category>,
        allSubCategoryMap: Record<string, Subcategory>,
        allProjectMap: Record<string, Project>,
        allTxnHeaderMap: Record<string, TxnHeader>,
        allTxnDetailMap: Record<string, TxnDetail>,
        rateMap: Record<string, number>,
      }
    ) => boolean,
    start?: Date | null,
    end?: Date | null,
    specificCurrency?: string,
    byAccountExcluded: boolean = true,
  ): ComputedRef<TransactionStatisticInfo[]> => {
    return computed(() => {
      // 先過濾相關的交易詳情，避免重複計算
      const relevantDetails = Object.values(allTxnDetailMap.value).filter(detail => filter(detail, {
        allAccountMap: allAccountMap.value,
        allCategoryMap: allCategoryMap.value,
        allSubCategoryMap: allSubCategoryMap.value,
        allProjectMap: allProjectMap.value,
        allTxnHeaderMap: allTxnHeaderMap.value,
        allTxnDetailMap: allTxnDetailMap.value,
        rateMap: rateMap.value,
      }));

      // 依日期篩選並順序排序
      const filteredDetails = relevantDetails.filter(detail => {
        const header = allTxnHeaderMap.value[detail.txnHeaderId];
        if (!header) return false;
        if (start && end) {
          return header.datetime >= start && header.datetime <= end;
        } else if (start) {
          return header.datetime >= start;
        } else if (end) {
          return header.datetime <= end;
        }
        return true;
      }).sort((a, b) => {
        const headerA = allTxnHeaderMap.value[a.txnHeaderId];
        const headerB = allTxnHeaderMap.value[b.txnHeaderId];
        if (!headerA || !headerB) return 0;
        return isBefore(headerA.datetime, headerB.datetime) ? -1 : 1;
      });

      // 計算餘額
      let lastMomentBalance = 0;

      // 建立結果
      const result: TransactionStatisticInfo[] = []
      for (const txnDetail of filteredDetails) {
        const category = allCategoryMap.value[txnDetail.categoryId];
        if (!category) continue;
        const subCategory = txnDetail.subcategoryId ? allSubCategoryMap.value[txnDetail.subcategoryId] : null;
        const txnHeader = allTxnHeaderMap.value[txnDetail.txnHeaderId];
        if (!txnHeader) continue;

        // 臨時變數
        let income = 0;
        let expense = 0;
        let transferIn = 0;
        let transferOut = 0;

        // 計算紀錄匯率金額
        const settlementCurrency = specificCurrency ?? getCurrency.value;
        const inAccount = txnDetail.accountInId ? allAccountMap.value[txnDetail.accountInId]! : undefined;
        const outAccount = txnDetail.accountOutId ? allAccountMap.value[txnDetail.accountOutId]! : undefined;
        const inAmount = (inAccount !== undefined && (inAccount.toBeCounted || !byAccountExcluded))
          ? txnDetail.amount * getRate(txnDetail.currency!, txnHeader.settlementCurrency!, txnHeader!.exRateMap) * getRate(txnHeader.settlementCurrency!, settlementCurrency)
          : 0; // 先 exRate[txnD->settlement] 再 exRate[settlement->specificCurrency]
        const outAmount = (outAccount !== undefined && (outAccount.toBeCounted || !byAccountExcluded))
          ? txnDetail.amount * getRate(txnDetail.currency!, txnHeader.settlementCurrency!, txnHeader!.exRateMap) * getRate(txnHeader.settlementCurrency!, settlementCurrency)
          : 0; // 先 exRate[txnD->settlement] 再 exRate[settlement->specificCurrency]

        // 計算各類型金額
        if (txnDetail.accountInId && txnDetail.accountOutId) {
          transferIn += inAmount;
          transferOut += outAmount;
        } else if (txnDetail.accountInId) {
          income += inAmount;
        } else if (txnDetail.accountOutId) {
          expense += outAmount;
        }

        // 更新餘額
        lastMomentBalance += income - expense + transferIn - transferOut;

        // 加入結果
        const txnStatistic: TransactionStatisticInfo = {
          id: txnDetail.id,
          txnHeader: txnHeader,
          txnDetails: [txnDetail],
          iconPath: category.iconPath ?? txnHeader.iconPath ?? 'assets/accounts/coins.png',
          iconColor: category.iconColor ?? txnHeader.iconColor ?? '#00aec4',
          categoryName: category.name,
          subCategoryName: subCategory?.name,
          comment: txnHeader.comment ?? '',
          currency: txnDetail.currency!,
          amount: txnDetail.amount,
          amountType: category.group as '收入' | '支出' | '轉移',
          projectNames: txnDetail.projectId ? [allProjectMap.value[txnDetail.projectId]?.name ?? ''] : [],
          accountNames: [txnDetail.accountOutId, txnDetail.accountInId]
            .filter(id => id !== null)
            .map(id => allAccountMap.value[id]?.name ?? ''),
          periodic: txnHeader.periodicId ? allPeriodicMap.value[txnHeader.periodicId] : undefined,
          balance: lastMomentBalance,
          income: income,
          expense: expense,
          transferIn: transferIn,
          transferOut: transferOut
        };
        result.push(txnStatistic);
      }
      return result.reverse();
    })
  }

  /**
   * 依過濾條件取得交易明細統計資訊
   * 
   * @param criteria - 過濾條件
   * @param start - 開始日期
   * @param end - 結束日期
   * @param specificCurrency - 特定幣別
   * @param byAccountExcluded - 是否排除帳戶總額計算 (預設為 true)
   * @returns 交易統計資訊
   */
  const getDetailTransactionStatisticInfoByCriteria = (
    searchText?: string,
    criteria?: TransactionFilterCriteria,
    start?: Date | null,
    end?: Date | null,
    specificCurrency?: string,
    byAccountExcluded: boolean = true,
  ): ComputedRef<TransactionStatisticInfo[]> => {
    return computed(() => {
      return getDetailTransactionStatisticInfo(
        (detail, metadata) => {
          const txnHeader = metadata.allTxnHeaderMap[detail.txnHeaderId]!;
          return _filterTxnByCriteria(txnHeader, detail, searchText, criteria)
        },
        start,
        end,
        specificCurrency,
        byAccountExcluded
      ).value
    });
  }

  /**
   * 取得交易標頭統計資訊
   * 
   * @param filter - 過濾函數
   * @param start - 開始日期
   * @param end - 結束日期
   * @returns 交易統計資訊
   */
  const getHeaderTransactionStatisticInfo = (
    filter: (
      header: TxnHeader,
      metadata: {
        allAccountMap: Record<string, Account>,
        allCategoryMap: Record<string, Category>,
        allSubCategoryMap: Record<string, Subcategory>,
        allProjectMap: Record<string, Project>,
        allTxnHeaderMap: Record<string, TxnHeader>,
        allTxnDetailMap: Record<string, TxnDetail>,
        txnDetailsByHeaderId: { [key: string]: TxnDetail[] },
        rateMap: Record<string, number>,
      }
    ) => boolean,
    start?: Date | null,
    end?: Date | null
  ): ComputedRef<TransactionStatisticInfo[]> => {
    return computed(() => {
      // 先過濾相關的交易詳情，避免重複計算
      const relevantHeaders = Object.values(allTxnHeaderMap.value).filter(header => filter(header, {
        allAccountMap: allAccountMap.value,
        allCategoryMap: allCategoryMap.value,
        allSubCategoryMap: allSubCategoryMap.value,
        allProjectMap: allProjectMap.value,
        allTxnHeaderMap: allTxnHeaderMap.value,
        allTxnDetailMap: allTxnDetailMap.value,
        txnDetailsByHeaderId: allTxnHeaderToDetailMap.value,
        rateMap: rateMap.value,
      }));

      // 依日期篩選並順序排序
      const filteredHeaders = relevantHeaders.filter(header => {
        if (start && end) {
          return header.datetime >= start && header.datetime <= end;
        } else if (start) {
          return header.datetime >= start;
        } else if (end) {
          return header.datetime <= end;
        }
        return true;
      }).sort((a, b) => {
        return isBefore(a.datetime, b.datetime) ? -1 : 1;
      });

      // 計算餘額
      let lastMomentBalance = 0;

      // 建立結果
      const result: TransactionStatisticInfo[] = []
      for (const txnHeader of filteredHeaders) {
        // 取得交易資訊
        const fullTransaction = {
          ...txnHeader,
          details: allTxnHeaderToDetailMap.value[txnHeader.id] ?? [],
        };

        // 臨時變數
        const {
          income,
          expense,
          transferIn,
          transferOut,
        } = getTransactionAmountInfo(fullTransaction);

        // 更新餘額
        lastMomentBalance += income - expense + transferIn - transferOut;

        // 加入結果
        const txnStatistic: TransactionStatisticInfo = {
          ...getTransactionInfo(fullTransaction, { // 傳入避免重複計算金額
            income,
            expense,
            transferIn,
            transferOut,
          }).value,
          id: txnHeader.id,
          balance: lastMomentBalance,
          income: income,
          expense: expense,
          transferIn: transferIn,
          transferOut: transferOut
        };
        result.push(txnStatistic);
      }
      return result.reverse();
    })
  }

  /**
   * 依過濾條件取得交易標頭統計資訊
   * 
   * @param searchText - 搜尋文字
   * @param criteria - 過濾條件
   * @param start - 開始日期
   * @param end - 結束日期
   * @returns 交易統計資訊
   */
  const getHeaderTransactionStatisticInfoByCriteria = (
    searchText?: string,
    criteria?: TransactionFilterCriteria,
    start?: Date | null,
    end?: Date | null,
  ): ComputedRef<TransactionStatisticInfo[]> => {
    return computed(() => {
      return getHeaderTransactionStatisticInfo(
        (header, metadata) => {
          const details = metadata.txnDetailsByHeaderId[header.id] ?? []
          return details.some((detail: TxnDetail) => _filterTxnByCriteria(header, detail, searchText, criteria))
        },
        start,
        end
      ).value;
    })
  }

  /**
   * 取得交易明細資訊
   * 
   * @param transactionInfo 交易資訊
   * @returns 交易明細資訊
   */
  const getTransactionDetailInfo = (transactionInfo: TransactionInfo): ComputedRef<TransactionInfo[]> => {
    return computed(() => {
      const header = transactionInfo.txnHeader;
      return (transactionInfo.txnDetails ?? []).map(detail => {
        const category = allCategoryMap.value[detail.categoryId ?? ''];
        const subCategory = allSubCategoryMap.value[detail.subcategoryId ?? ''];
        const project = allProjectMap.value[detail.projectId ?? ''];
        const inAccount = allAccountMap.value[detail.accountInId ?? ''];
        const outAccount = allAccountMap.value[detail.accountOutId ?? ''];

        return {
          txnHeader: header,
          txnDetails: [detail],
          iconPath: category?.iconPath ?? header.iconPath ?? 'assets/accounts/coins.png',
          iconColor: category?.iconColor ?? header.iconColor ?? '#00aec4',
          categoryName: category?.name ?? '',
          subCategoryName: subCategory?.name ?? '',
          comment: header.comment ?? '',
          currency: header.settlementCurrency!,
          amount: detail.amount,
          amountType: category?.group as '收入' | '支出' | '轉移' ?? '轉移',
          projectNames: project ? [project.name] : [],
          accountNames: [
            ...new Set([
              ...outAccount ? [outAccount.name] : [],
              ...inAccount ? [inAccount.name] : [],
            ])
          ],
          periodic: header.periodicId ? allPeriodicMap.value[header.periodicId] : undefined,
        } as TransactionInfo
      })
    });
  }

  /**
   * 取得交易資訊
   * 
   * @param transaction - 交易資訊
   * @param spcTransactionAmountInfo - 特殊交易金額資訊
   * @returns 交易資訊
   */
  const getTransactionInfo = (transaction: StatisticFullTransaction, spcTransactionAmountInfo?: TransactionAmountInfo): ComputedRef<TransactionInfo> => {
    return computed(() => {

      // 臨時變數
      const transactionAmountInfo = spcTransactionAmountInfo ?? getTransactionAmountInfo(transaction);
      const {
        amount,
        amountType,
      } = getTransactionAmountWithType(transactionAmountInfo);

      // 取得單一或複合資訊
      const details = transaction.details ?? []
      const inAccountIds = [...new Set(details.map(detail => detail.accountInId).filter(Boolean))];
      const outAccountIds = [...new Set(details.map(detail => detail.accountOutId).filter(Boolean))];
      const categoryIds = [...new Set(details.map(detail => detail.categoryId).filter(Boolean))];
      const subCategoryIds = [...new Set(details.map(detail => detail.subcategoryId).filter(Boolean))];
      const projectIds = [...new Set(details.map(detail => detail.projectId).filter(Boolean))];
      const inAccounts: Account[] = inAccountIds.map(id => allAccountMap.value[id as string]!);
      const outAccounts: Account[] = outAccountIds.map(id => allAccountMap.value[id as string]!);
      const categories = details.map(detail => allCategoryMap.value[detail.categoryId as string]);
      const subCategories = details.map(detail => allSubCategoryMap.value[detail.subcategoryId as string]);
      const projects = projectIds.map(id => allProjectMap.value[id as string]);

      return {
        txnHeader: transaction,
        txnDetails: transaction.details,
        iconPath: transaction.details?.length === 1
          ? categories[0]?.iconPath ?? transaction.iconPath ?? 'assets/accounts/coins.png'
          : transaction.iconPath ?? 'assets/accounts/coins.png',
        iconColor: transaction.details?.length === 1
          ? categories[0]?.iconColor ?? transaction.iconColor ?? '#00aec4'
          : transaction.iconColor ?? '#00aec4',
        categoryName: (categoryIds.length <= 1)
          ? categories[0]?.name
          : transaction.name ?? '',
        subCategoryName: (categoryIds.length <= 1)
          ? (subCategoryIds.length <= 1 ? subCategories[0]?.name : '')
          : '',
        comment: transaction.comment ?? '',
        currency: transaction.settlementCurrency!,
        amount,
        amountType,
        projectNames: [...new Set(projects.map(project => project?.name ?? ''))],
        accountNames: [
          ...new Set([
            ...outAccounts.map(account => account.name),
            ...inAccounts.map(account => account.name)
          ])
        ],
        periodic: transaction.periodicId ? allPeriodicMap.value[transaction.periodicId] : undefined,
      }
    })
  }

  /**
   * 取得交易資訊（依標頭ID）
   * 
   * @param headerId - 交易標頭ID
   * @returns 交易資訊
   */
  const getTransactionInfoByHeaderId = (headerId: string): ComputedRef<TransactionInfo | null> => {
    return computed(() => {
      const transaction = allTxnHeaderMap.value[headerId]
      if (!transaction) {
        return null
      }
      const fullTxn: StatisticFullTransaction = {
        ...transaction,
        details: allTxnHeaderToDetailMap.value[transaction.id] ?? [],
      }
      return getTransactionInfo(fullTxn).value
    })
  }

  /**
   * 取得交易的金額資訊
   * 
   * @param transaction - 交易資訊
   * @returns 交易金額資訊
   */
  const getTransactionAmountInfo = (transaction: StatisticFullTransaction): TransactionAmountInfo => {
    // 臨時變數
    let income = 0;
    let expense = 0;
    let transferIn = 0;
    let transferOut = 0;

    // 計算紀錄匯率金額
    for (const txnDetail of (transaction.details ?? [])) {
      const inAmount = txnDetail.accountInId
        ? txnDetail.amount * getRate(txnDetail.currency!, transaction.settlementCurrency!, transaction.exRateMap)
        : 0; // exRate[txnD->settlement]
      const outAmount = txnDetail.accountOutId
        ? txnDetail.amount * getRate(txnDetail.currency!, transaction.settlementCurrency!, transaction.exRateMap)
        : 0; // exRate[txnD->settlement]

      // 計算各類型金額
      if (txnDetail.accountInId && txnDetail.accountOutId) {
        transferIn += inAmount;
        transferOut += outAmount;
      } else if (txnDetail.accountInId) {
        income += inAmount;
      } else if (txnDetail.accountOutId) {
        expense += outAmount;
      }
    }

    return {
      income,
      expense,
      transferIn,
      transferOut,
    }
  }

  /**
   * 取得交易的金額及類型
   * 
   * @param transactionAmountInfo - 交易金額資訊
   * @returns 交易金額及類型
   */
  const getTransactionAmountWithType = (transactionAmountInfo: TransactionAmountInfo): {
    amount: number,
    amountType: '收入' | '支出' | '轉移',
  } => {
    const {
      income,
      expense,
      transferIn,
      transferOut,
    } = transactionAmountInfo;

    // 計算金額及類型
    let amount = 0;
    let amountType: '收入' | '支出' | '轉移' = '轉移';
    if (income > 0 && expense === 0) {
      // 純收入
      amount = income;
      amountType = '收入';
    } else if (expense > 0 && income === 0) {
      // 純支出
      amount = expense;
      amountType = '支出';
    } else if (transferIn === transferOut && transferIn > 0) {
      // 純轉帳（收支皆為0）
      amount = transferIn; // 或 transferOut，因為相等
      amountType = '轉移';
    } else {
      // 混合交易：有收支又有轉帳，或收支同時存在
      // 這種情況可能需要特別處理，或者計算淨額
      amount = income - expense + (transferIn - transferOut);
      amountType = amount === 0 ? '轉移' : amount > 0 ? '收入' : '支出';
    }

    return {
      amount,
      amountType,
    }
  }

  /**
   * 取得交易統計資訊的圖表資料
   * 
   * @param data - 資料
   * @param statisticInfo - 交易統計資訊
   * @param start - 開始日期
   * @param end - 結束日期
   * @param getAtMomentBalance - 取得某時間點的餘額
   * @returns 圖表資料
   */
  const getChartDataByStatisticInfo = <T>({
    data,
    statisticInfo,
    start,
    end,
    getPeriodKey,
    getAtMomentBalance,
  }: {
    data: T,
    statisticInfo: TransactionStatisticInfo[],
    start?: Date | null,
    end?: Date | null,
    // 回傳「期間鍵」：同期間需回相同鍵、不同期間回不同鍵；無週期概念者回固定值即可
    getPeriodKey: (data: T, date: Date) => string | number,
    getAtMomentBalance: (data: T, date: Date) => number,
  }): ComputedRef<{
    labels: string[],
    data: {
      balance: number[],
      expense: number[],
      income: number[],
    }
  }> => {
    return computed(() => {
      // 計算開始和結束日期
      const chartEndDate = getEndOfDate(end ?? statisticInfo[0]?.txnHeader.datetime ?? new Date());
      const chartStartDate = getStartOfDate(start ?? statisticInfo[statisticInfo.length - 1]?.txnHeader.datetime ?? chartEndDate);

      // 依日期聚合有交易的日子，作為後面快取，確保按日取值時複雜度為 O(1)
      const dayAgg: Record<string, { expense: number; income: number; balance?: number }> = {};
      for (const txnStatistic of statisticInfo) {
        const key = formatYYYYMMDDText(txnStatistic.txnHeader.datetime!);
        const agg = (dayAgg[key] ??= { expense: 0, income: 0, balance: undefined });
        // 支出與收入累加
        agg.expense += txnStatistic.expense;
        agg.income += txnStatistic.income;
        // 餘額取倒序資料的首見值，即當日最後一筆，作為當日收盤餘額
        if (agg.balance === undefined) {
          agg.balance = txnStatistic.balance;
        }
      }

      // 逐日（正序）產出圖表資料
      const labels: string[] = [];
      const balance: number[] = [];
      const expense: number[] = [];
      const income: number[] = [];
      // 昨日的期間鍵與餘額，供無交易日沿用
      let lastKey: string | number | null = null;
      let lastBalance: number | null = null;
      for (let iDate = new Date(chartStartDate); iDate <= chartEndDate; iDate.setDate(iDate.getDate() + 1)) {
        const day = new Date(iDate);
        const agg = dayAgg[formatYYYYMMDDText(day)];

        // 當日所屬期間的鍵，跨期間時鍵會改變
        const periodKey = getPeriodKey(data, day);
        let dayBalance: number;

        // 有交易日直接採用當日收盤餘額
        if (agg && agg.balance !== undefined) {
          dayBalance = agg.balance;
        }
        // 無交易日的計算
        else {
          // 首日（無昨日餘額可沿用）或跨入新週期時，計算當日餘額作為新的沿用基準
          if (lastBalance === null || (lastKey !== null && periodKey !== lastKey)) {
            lastBalance = getAtMomentBalance(data, getEndOfDate(day));
          }
          // 將今天的餘額設為昨天的餘額
          dayBalance = lastBalance;
        }

        // 放入數值清單中
        labels.push(formatMMDDText(day));
        balance.push(dayBalance);
        expense.push(agg?.expense ?? 0);
        income.push(agg?.income ?? 0);

        // 更新昨日資訊
        lastKey = periodKey;
        lastBalance = dayBalance;
      }

      // 回傳資料
      return {
        labels,
        data: { balance, expense, income },
      };
    })
  }

  /**
   * 取得交易統計資訊的類別金額對應表
   * 
   * @param statisticInfo - 交易統計資訊
   * @returns 圖表資料
   */
  const getCagetoryAmountMapByStatisticInfo = ({
    statisticInfo,
  }: {
    statisticInfo: TransactionStatisticInfo[]
  }): ComputedRef<Record<'支出' | '收入' | '轉移', CategoryStat[]>> => {
    return computed(() => {
      // 類別金額對應表
      const map = statisticInfo.reduce((acc, stat) => {
        // 取得類別資訊及金額 (因為無法得知是否有排除帳戶總額計算，所以使用 amount 計算)
        const category = allCategoryMap.value[stat.txnDetails[0]!.categoryId!]
        // 以淨額計算，再依群組的正負慣例轉向：支出以流出為正、收入以流入為正、轉移無方向取絕對值
        const netAmount = stat.income - stat.expense + stat.transferIn - stat.transferOut
        const amount = category!.group! === '支出'
          ? -netAmount
          : category!.group! === '收入'
            ? netAmount
            : Math.abs(netAmount)
        acc[category!.group!]![category!.id!] ??= {
          id: category!.id!,
          name: category!.name!,
          amount: 0,
          percentage: 0,
          icon: category!.iconPath!,
          color: category!.iconColor!,
        }
        // 累加金額
        acc[category!.group!]![category!.id!]!.amount += amount
        return acc
      }, { '支出': {}, '收入': {}, '轉移': {} } as Record<string, Record<string, CategoryStat>>)

      // 計算百分比 (分母只計正值類別，淨額為負的類別不列入佔比基準，佔比歸零與未繪製的扇形一致)
      const sumPositive = (categories: Record<string, CategoryStat>) => Object.values(categories)
        .reduce((sum, category) => sum + Math.max(category.amount, 0), 0)
      const totalExpense = sumPositive(map['支出'] ?? {})
      const totalIncome = sumPositive(map['收入'] ?? {})
      const totalTransfer = sumPositive(map['轉移'] ?? {})
      Object.entries(map).forEach(([group, categories]) => {
        Object.values(categories).forEach(category => {
          const amount = group === '支出' ? totalExpense : group === '收入' ? totalIncome : totalTransfer
          category.percentage = amount === 0 ? 0 : Math.max(Math.round((category.amount / amount) * 100), 0)
        })
      })
      return Object.fromEntries(Object.entries(map).map(([group, categories]) => [
        group,
        Object.values(categories).sort((a, b) => b.amount - a.amount)
      ])) as Record<'支出' | '收入' | '轉移', CategoryStat[]>
    })
  }

  return {
    getAccountTransactionStatisticInfo,
    getProjectTransactionStatisticInfo,
    getDetailTransactionStatisticInfo,
    getDetailTransactionStatisticInfoByCriteria,
    getHeaderTransactionStatisticInfo,
    getHeaderTransactionStatisticInfoByCriteria,
    getTransactionDetailInfo,
    getTransactionInfo,
    getTransactionInfoByHeaderId,
    getTransactionAmountInfo,
    getTransactionAmountWithType,
    getChartDataByStatisticInfo,
    getCagetoryAmountMapByStatisticInfo,
  };
}
