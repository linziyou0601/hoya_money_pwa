import type { ComposerTranslation } from 'vue-i18n';
import type { Account, ReportCriterion, TxnDetail } from '~/database/schemas';
import type { HierarchyNodeType, ReportCellData, ReportData, ReportNode, ReportPeriodType } from '~/types/report';

export const useReportData = () => {

  // Related data
  const {
    useRateMapState,
    useAccountMapState,
    useTxnHeaderMapState,
    useTxnDetailMapState
  } = useStates();
  const { getCurrency } = useProfile();
  const allAccountMap = useAccountMapState();
  const allTxnHeaderMap = useTxnHeaderMapState();
  const allTxnDetailMap = useTxnDetailMapState();
  const rateMap = useRateMapState()

  /**
   * 取得月份區間的Map
   * @param baseDate 報表基準日期
   * @returns { [key: string]: Date } 日期區間的Map
   */
  const _getMonthGroupMap = (baseDate: Date): { [key: string]: Date } => {
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const endDateOfLastMonth = getEndDateOfMonth(new Date(year, month - 1, 1));
    const endDateOfMonth = getEndDateOfMonth(new Date(year, month, 1));
    const result: { [key: string]: Date } = {};
    let index = 0;
    let curDate = new Date(endDateOfLastMonth);
    while (curDate < endDateOfMonth) {
      result[(index++).toString()] = new Date(curDate);
      curDate = getDateAddDays(curDate, 1);
    }
    return result;
  }

  /**
   * 取得年份區間的Map
   * @param baseDate 報表基準日期
   * @returns { [key: string]: Date } 日期區間的Map
   */
  const _getYearGroupMap = (baseDate: Date): { [key: string]: Date } => {
    const year = baseDate.getFullYear();
    return {
      '0': getEndDateOfMonth(new Date(year - 1, 11, 1)),
      '1': getEndDateOfMonth(new Date(year, 0, 1)),
      '2': getEndDateOfMonth(new Date(year, 1, 1)),
      '3': getEndDateOfMonth(new Date(year, 2, 1)),
      '4': getEndDateOfMonth(new Date(year, 3, 1)),
      '5': getEndDateOfMonth(new Date(year, 4, 1)),
      '6': getEndDateOfMonth(new Date(year, 5, 1)),
      '7': getEndDateOfMonth(new Date(year, 6, 1)),
      '8': getEndDateOfMonth(new Date(year, 7, 1)),
      '9': getEndDateOfMonth(new Date(year, 8, 1)),
      '10': getEndDateOfMonth(new Date(year, 9, 1)),
      '11': getEndDateOfMonth(new Date(year, 10, 1)),
      '12': getEndDateOfMonth(new Date(year, 11, 1)),
    }
  }

  /**
   * 取得日期區間的Map
   * @param periodType 報表類型
   * @param baseDate 報表基準日期
   * @returns { [key: string]: Date } 日期區間的Map
   */
  const getTimeGroupMap = (periodType: ReportPeriodType, baseDate: Date): { [key: string]: Date } => {
    switch (periodType) {
      case 'MONTHLY':
        return _getMonthGroupMap(baseDate);
      case 'YEARLY':
        return _getYearGroupMap(baseDate);
      default:
        return {};
    }
  }

  /**
   * 取得上一期開始日期（for Category計算流量用）
   * @returns { Date } 上一期開始日期
   */
  const getStartOfLastPeriodForCategory = (periodType: ReportPeriodType, baseDate: Date): Date => {
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    switch (periodType) {
      case 'MONTHLY':
        return getStartDateOfMonth(new Date(year, month - 1, 1));
      case 'YEARLY':
        return getStartDateOfMonth(new Date(year - 1, 0, 1));
      default:
        return new Date();
    }
  }

  /**
   * 取得報表基本資料（尚未填入值）
   * @param hierarchy 報表分組層級資料節點
   * @param groupType 報表分組類型
   * @param timeGroupMap 時間區間Map
   * @returns { [key: string]: ReportNode } 報表資料
   */
  const _getReportBase = ({
    hierarchy,
    timeGroupMap,
  }: {
    hierarchy: HierarchyNodeType,
    timeGroupMap: { [key: string]: Date }
  }): { [key: string]: ReportNode } => {
    /**
     * 遞迴填入報表分組層級資料節點的初始值
     * @param node 報表分組層級資料節點
     */
    const _recursiveInitReportBaseFunc: (node: ReportNode) => void = (node) => {
      node.balanceAmount = 0;
      node.displayAmount = 0;
      node.children .forEach((it) => _recursiveInitReportBaseFunc(it));
    }

    /**
     * 遞迴填入報表分組層級資料節點的子層級深度
     * @param node 報表分組層級資料節點
     */
    const _recursiveInitChildDepthFunc: (node: ReportNode) => void = (node) => {
      if (node.children.length === 0) {
        node.childDepth = 0;
      } else {
        node.children.map((it) => _recursiveInitChildDepthFunc(it));
        node.childDepth = node.children.reduce((acc: number, it: ReportNode) => Math.max(acc, it.childDepth), 0) + 1;
      }
    }

    // 建立報表分組層級資料節點
    return Object.keys(timeGroupMap).reduce((result: { [key: string]: ReportNode }, key: string) => {
      result[key] = JSON.parse(JSON.stringify(hierarchy));
      _recursiveInitReportBaseFunc(result[key]!);
      _recursiveInitChildDepthFunc(result[key]!);
      return result;
    }, {});
  }

  /**
   * 遞迴取得總金額
   * @param node 報表分組層級資料節點
   * @returns { number } 總金額
   */
  const _recursiveGetNetAmount = (node: ReportNode): number => {
    if (node.children.length === 0) {
      return node.balanceAmount;
    } else {
      return node.children.reduce((acc, it) => acc + _recursiveGetNetAmount(it), 0);
    }
  };

  /**
   * 將報表分組後的層級資料（一組）轉換成報表儲存格（列）資料
   * @param groupData 報表分組後的層級資料（一組）
   * @param showDepth 報表需要顯示的層級深度
   * @returns { ReportCellData[] } 報表儲存格（列）資料
   */
  const _transformRowsOfGroupData = (groupData: ReportNode, showDepth: number): ReportCellData[] => {
    /**
     * 遞迴取得報表儲存格（列）資料
     * @param item 報表分組層級資料節點
     * @param depth 深度
     * @returns { ReportCellData[] } 報表儲存格（列）資料
     */
    const _recursiveGetDataUnit = (item: ReportNode, depth: number): ReportCellData[] => {
      if (item.children.length === 0 || depth === showDepth) {
        return [
          {
            balanceAmount: item.balanceAmount,
            displayAmount: item.displayAmount,
            cellType: 'amount',
            cellColor: item.colorType
          }
        ]
      } else {
        return [
          ...item.children.map((child) =>
            _recursiveGetDataUnit(child, depth + 1)
          ).flat(),
          {
            balanceAmount: item.balanceAmount,
            displayAmount: item.displayAmount,
            cellType: 'total',
            cellColor: item.colorType
          }
        ];
      }
    };

    // 遞迴取得報表儲存格（列）資料
    return _recursiveGetDataUnit(groupData, 0).flat();
  };

  /**
   * 將報表分組後的層級資料（全部）轉換成報表資料
   * @param reportGroupData 報表分組後的層級資料（全部）
   * @returns { ReportData } 報表資料
   */
  const _composeReportData = ({
    reportGroupData,
    periodType,
    baseDate,
    timeGroupMap,
    hideDepth,
    translate,
    accumulate,
  }: {
    reportGroupData: { [key: string]: ReportNode },
    periodType: ReportPeriodType,
    baseDate: Date,
    timeGroupMap: { [key: string]: Date },
    hideDepth: number,
    translate: ComposerTranslation,
    accumulate: boolean,
  }): ReportData => {
    const year = formatYYYYText(baseDate);
    const month = formatMMText(baseDate);
    const dataGroups = Object.values(reportGroupData);
    const showDepth = Math.max(1, (dataGroups[0]?.childDepth ?? 0) - hideDepth);
    const rowTitleHierarchy = JSON.parse(JSON.stringify(dataGroups[0]));

    /**
     * 遞迴補上列標題層級各級的Total欄位
     * @param node 報表分組層級資料節點
     * @param depth 深度
     */
    const _recursivePutTotelNodeOfHierarchy = (node: ReportNode, depth: number) => {
      node.children.forEach((it) => _recursivePutTotelNodeOfHierarchy(it, depth + 1));
      if (node.children.length > 0) {
        node.children.push({
          dataId: 'TOTAL',
          name: depth === 0 ? translate('report.total') : translate('report.sub_total', { name: node.name }),
          colorType: node.colorType,
          children: [],
          childDepth: 0,
          balanceAmount: 0,
          displayAmount: 0
        });
      }
    }

    // 計算淨值（因為有可能有轉移類別不計入總額），總計金額的顯示金額為淨值
    dataGroups.forEach((groupData) => {
      const amount = _recursiveGetNetAmount(groupData);
      groupData.balanceAmount = amount;
      groupData.displayAmount = amount;
    });

    // 實作累計邏輯：每期都要加上前期的餘額
    if (accumulate) {
      for (let i = 1; i < dataGroups.length; i++) {
        dataGroups[i]!.balanceAmount += dataGroups[i - 1]!.balanceAmount;
        dataGroups[i]!.displayAmount += dataGroups[i - 1]!.displayAmount;
      }
    }

    // 補上列標題層級各級的Total欄位
    _recursivePutTotelNodeOfHierarchy(rowTitleHierarchy, 0);

    return {
      title: periodType === 'MONTHLY' ? `${year}/${month}` : `${year}`,
      showDepth: showDepth,
      // 欄標題
      labels: Object.keys(timeGroupMap).map((key) => key === '0' ? translate('report.carry_forward') : key),
      // 列標題層級，其也可理解為dataGroups[0]的資料
      hierarchy: rowTitleHierarchy,
      // 階層式資料，為每一期的資料，且結構和hierarchy相同
      rawData: dataGroups,
      // 表格資料，為每一期的資料，且結構為rawData的每一欄/列資料打平成二維陣列以利顯示
      tableData: dataGroups.map((groupData) => _transformRowsOfGroupData(groupData, showDepth)),
    }
  }

  /**
   * 取得帳戶報表資料
   * @param data 報表資料
   * @param data.reportCriterion 報表條件
   * @param data.baseDate 報表日期
   * @returns { ReportData } 報表資料
   */
  const _getAccountReport = ({
    reportCriterion,
    baseDate,
    forceIncludeAccount,
    translate,
    hideDepth,
  }: {
    reportCriterion: ReportCriterion,
    baseDate: Date,
    forceIncludeAccount: boolean,
    translate: ComposerTranslation,
    hideDepth: number,
  }): ReportData => {
    // 取得匯率用的函數 (先從 txExRateMap 取得，如果沒有，則從 rateMap 取得)
    const rateFunc = (from: string, to: string, txExRateMap?: Record<string, number> | null) => {
      return txExRateMap?.[`${from}${to}`] ?? getRate(rateMap.value, from, to);
    };

    // 取得時間區間
    const timeGroupMap = getTimeGroupMap(reportCriterion.periodType as ReportPeriodType, baseDate);
    const timeGroupKey = Object.keys(timeGroupMap);

    /**
     * 取得指定日期後的時間區間鍵
     * @param date 日期
     * @returns { string[] } 時間區間鍵
     */
    const getKeysAfterDate: (date: Date) => string[] = (txnDate) => {
      const key = timeGroupKey.find((key) => !isAfter(txnDate, timeGroupMap[key]));
      if (!key) {
        return [];
      }
      return timeGroupKey.slice(timeGroupKey.indexOf(key));
    }

    /**
     * 遞迴填入初始餘額
     * @param node 報表分組層級資料節點
     * @param account 帳戶
     */
    const _recursiveInitBalanceFunc = (node: ReportNode, account: Account) => {
      if (node.children.length === 0) {
        if (node.dataId === account.id) {
          const included = account.toBeCounted || forceIncludeAccount;
          const amount = included
            ? (account.initialBalance ?? 0) * rateFunc(account.currency!, getCurrency.value)
            : 0;
          node.balanceAmount = amount;
          node.displayAmount = amount;
        }
      } else {
        node.children.forEach((it) => _recursiveInitBalanceFunc(it, account));
      }
    }

    /**
     * 遞迴計算餘額
     * @param node 報表分組層級資料節點
     * @param detail 交易詳情
     * @returns { { balanceAmount: number, displayAmount: number } } 餘額
     */
    const _recursiveSumFunc = (node: ReportNode, detail: TxnDetail): {
      balanceAmount: number,
      displayAmount: number,
    } => {
      if (node.children.length === 0) {
        const txnHeader = allTxnHeaderMap.value[detail.txnHeaderId]!;
        if (detail.accountInId === node.dataId) {
          const accountIn = allAccountMap.value[detail.accountInId!]!;
          const included = accountIn.toBeCounted || forceIncludeAccount;
          const amount = included
            ? (detail.amount
               * rateFunc(detail.currency!, accountIn.currency!, txnHeader.exRateMap)
               * rateFunc(accountIn.currency!, getCurrency.value, txnHeader.exRateMap))
            : 0;
          // 先 exRate[txnD->accountIn] (依交易當下匯率) 再 exRate[accountIn->currency] (優先依交易當下匯率，若沒有，則依目前匯率)
          node.balanceAmount += amount;
          node.displayAmount += amount;
        }
        if (detail.accountOutId === node.dataId) {
          const accountOut = allAccountMap.value[detail.accountOutId!]!;
          const included = accountOut.toBeCounted || forceIncludeAccount;
          const amount = included
            ? (detail.amount
               * rateFunc(detail.currency!, accountOut.currency!, txnHeader.exRateMap)
               * rateFunc(accountOut.currency!, getCurrency.value, txnHeader.exRateMap))
            : 0;
          // 先 exRate[txnD->accountOut] (依交易當下匯率) 再 exRate[accountOut->currency] (優先依交易當下匯率，若沒有，則依目前匯率)
          node.balanceAmount -= amount;
          node.displayAmount -= amount;
        }
      } else {
        const { balanceAmount, displayAmount } = node.children.reduce((acc, it) => {
          const { balanceAmount, displayAmount } = _recursiveSumFunc(it, detail);
          acc.balanceAmount += balanceAmount;
          acc.displayAmount += displayAmount;
          return acc;
        }, { balanceAmount: 0, displayAmount: 0 });
        node.balanceAmount = balanceAmount;
        node.displayAmount = displayAmount;
      }
      return {
        balanceAmount: node.balanceAmount,
        displayAmount: node.displayAmount,
      };
    }

    // 組資料
    const report = _getReportBase({
      hierarchy: reportCriterion.hierarchy!,
      timeGroupMap: JSON.parse(JSON.stringify(timeGroupMap)),
    });
    Object.values(allAccountMap.value).forEach((account) => timeGroupKey.forEach((key) => _recursiveInitBalanceFunc(report[key]!, account)));
    Object.values(allTxnDetailMap.value).forEach((detail) => {
      const txnHeader = allTxnHeaderMap.value[detail.txnHeaderId]!;
      getKeysAfterDate(txnHeader.datetime!).forEach((key) => _recursiveSumFunc(report[key]!, detail))
    });

    // 回傳資料
    return _composeReportData({
      reportGroupData: report,
      periodType: reportCriterion.periodType! as ReportPeriodType,
      baseDate: baseDate,
      timeGroupMap: JSON.parse(JSON.stringify(timeGroupMap)),
      hideDepth: hideDepth,
      translate: translate,
      accumulate: false,
    });
  }

  /**
   * 取得類別報表資料
   * @param data 報表資料
   * @param data.reportCriterion 報表條件
   * @param data.baseDate 報表日期
   * @param data.forceIncludeAccount 是否計入排除總額的帳戶
   * @param data.translate 翻譯函數
   * @param data.hideDepth 收合深度
   * @returns { ReportData } 報表資料
   */
  const _getCategoryReport = ({
    reportCriterion,
    baseDate,
    forceIncludeAccount,
    translate,
    hideDepth,
  }: {
    reportCriterion: ReportCriterion,
    baseDate: Date,
    forceIncludeAccount: boolean,
    translate: ComposerTranslation,
    hideDepth: number,
  }): ReportData => {
    // 取得匯率用的函數 (先從 txExRateMap 取得，如果沒有，則從 rateMap 取得)
    const rateFunc = (from: string, to: string, txExRateMap?: Record<string, number> | null) => {
      return txExRateMap?.[`${from}${to}`] ?? getRate(rateMap.value, from, to);
    };

    // 取得時間區間
    const timeGroupMap = getTimeGroupMap(reportCriterion.periodType! as ReportPeriodType, baseDate);
    const timeGroupKey = Object.keys(timeGroupMap);
    const startDateOfLastPeriod = getStartOfLastPeriodForCategory(reportCriterion.periodType! as ReportPeriodType, baseDate);

    /**
     * 取得指定日期後的時間區間鍵
     * @param date 日期
     * @returns { string[] } 時間區間鍵
     */
    const getKey: (date: Date) => string | undefined = (txnDate) => {
      // 計入 >= 上一期開始日 且 <= 本期結束日
      return timeGroupKey.find((key) => !isBefore(txnDate, startDateOfLastPeriod) && !isAfter(txnDate, timeGroupMap[key]));
    }

    /**
     * 遞迴計算餘額
     * @param node 報表分組層級資料節點
     * @param detail 交易詳情
     * @returns { { balanceAmount: number, displayAmount: number } } 餘額
     */
    const _recursiveSumFunc = (node: ReportNode, detail: TxnDetail): {
      balanceAmount: number,
      displayAmount: number,
    } => {
      if (node.children.length === 0) {
        // 1. 子類別有對應；2. 主類別有對應；3. 沒有子類別但主類別有對應
        if (detail.subcategoryId === node.dataId
            || detail.categoryId === node.dataId
            || (!detail.subcategoryId && `${detail.categoryId}_NOSUB` === node.dataId)) {
          const txnHeader = allTxnHeaderMap.value[detail.txnHeaderId]!;

          // 1. 收入交易且允記總額 記正數
          if (detail.accountInId && !detail.accountOutId) {
            const accountIn = allAccountMap.value[detail.accountInId!]!;
            const included = accountIn.toBeCounted || forceIncludeAccount;
            const amount = included
              ? (detail.amount
                 * rateFunc(detail.currency!, accountIn.currency!, txnHeader.exRateMap)
                 * rateFunc(accountIn.currency!, getCurrency.value, txnHeader.exRateMap))
              : 0;
            // 先 exRate[txnD->accountIn] (依交易當下匯率) 再 exRate[accountIn->currency] (優先依交易當下匯率，若沒有，則依目前匯率)
            node.balanceAmount += amount;
            node.displayAmount += amount;

          }
          // 2. 支出交易且允記總額 記負數
          else if (detail.accountOutId && !detail.accountInId) {
            const accountOut = allAccountMap.value[detail.accountOutId!]!;
            const included = accountOut.toBeCounted || forceIncludeAccount;
            const amount = included
              ? (detail.amount
                 * rateFunc(detail.currency!, accountOut.currency!, txnHeader.exRateMap)
                 * rateFunc(accountOut.currency!, getCurrency.value, txnHeader.exRateMap))
              : 0;
            // 先 exRate[txnD->accountOut] (依交易當下匯率) 再 exRate[accountOut->currency] (優先依交易當下匯率，若沒有，則依目前匯率)
            node.balanceAmount -= amount;
            node.displayAmount -= amount;
          }
          // 3. 轉移交易
          else if (detail.accountInId && detail.accountOutId) {
            const accountIn = allAccountMap.value[detail.accountInId!]!;
            const includedIn = accountIn.toBeCounted || forceIncludeAccount;
            const accountOut = allAccountMap.value[detail.accountOutId!]!;
            const includedOut = accountOut.toBeCounted || forceIncludeAccount;

            // 計算顯示用金額（雙方都允記，所以取結算貨幣匯率）
            const amountCommon = (detail.amount
                                  * rateFunc(detail.currency!, txnHeader.settlementCurrency!, txnHeader.exRateMap)
                                  * rateFunc(txnHeader.settlementCurrency!, getCurrency.value, txnHeader.exRateMap));
            // 先 exRate[txnD->settlement] (依交易當下匯率) 再 exRate[settlement->currency] (優先依交易當下匯率，若沒有，則依目前匯率)

            // 計算收入用金額（正方允計，所以取入帳戶匯率）
            const amountIn = (detail.amount
                              * rateFunc(detail.currency!, accountIn.currency!, txnHeader.exRateMap)
                              * rateFunc(accountIn.currency!, getCurrency.value, txnHeader.exRateMap));
            // 先 exRate[txnD->accountIn] (依交易當下匯率) 再 exRate[accountIn->currency] (優先依交易當下匯率，若沒有，則依目前匯率)

            // 計算支出用金額（負方允計，所以取出帳戶匯率）
            const amountOut = (detail.amount
                               * rateFunc(detail.currency!, accountOut.currency!, txnHeader.exRateMap)
                               * rateFunc(accountOut.currency!, getCurrency.value, txnHeader.exRateMap));
            // 先 exRate[txnD->accountOut] (依交易當下匯率) 再 exRate[accountOut->currency] (優先依交易當下匯率，若沒有，則依目前匯率)

            // 顯示值永遠是正數，當淨值不為0時，畫面會有差額標記；當淨值為0時，畫面不會有差額標記，會依 displayAmount 顯示
            node.displayAmount += Math.abs(amountCommon);

            // 雙方都允記，不影響淨值
            if (includedIn && includedOut) {
              node.balanceAmount += 0;
            }
            // 任一筆交易在本儲存格內只有正方允計，則計入正值，此影響讓淨值不為0時，畫面會有差額標記
            else if (includedIn && !includedOut) {
              node.balanceAmount += amountIn;
            }
            // 任一筆交易在本儲存格內只有負方允計，則計入負值，此影響讓淨值不為0時，畫面會有差額標記
            else if (!includedIn && includedOut) {
              node.balanceAmount -= amountOut;
            }
          }
        }
      } else {
        const { balanceAmount, displayAmount } = node.children.reduce((acc, it) => {
          const { balanceAmount, displayAmount } = _recursiveSumFunc(it, detail);
          acc.balanceAmount += balanceAmount;
          acc.displayAmount += displayAmount;
          return acc;
        }, { balanceAmount: 0, displayAmount: 0 });
        node.balanceAmount = balanceAmount;
        node.displayAmount = displayAmount;
      }
      // 因為前面 _getReportBase 會處理是否需要計入總額，所以這邊只回傳儲存格內的每一個子節點的數值
      return {
        balanceAmount: node.balanceAmount,
        displayAmount: node.displayAmount,
      };
    }

    // 組資料
    const report = _getReportBase({
      hierarchy: reportCriterion.hierarchy!,
      timeGroupMap: JSON.parse(JSON.stringify(timeGroupMap)),
    });

    // 計算各期的交易金額
    Object.values(allTxnDetailMap.value).forEach((detail) => {
      const txnHeader = allTxnHeaderMap.value[detail.txnHeaderId]!;

      // 先嘗試取得區間內的key值
      const key = getKey(txnHeader.datetime!);
      if (key) {
        _recursiveSumFunc(report[key]!, detail);
      }
      // 如果不在區間內但早於區間，可計入上期結轉
      else if (isBefore(txnHeader.datetime!, startDateOfLastPeriod)) {
        _recursiveSumFunc(report['0']!, detail);
      }
    });

    // 回傳資料
    return _composeReportData({
      reportGroupData: report,
      periodType: reportCriterion.periodType! as ReportPeriodType,
      baseDate: baseDate,
      timeGroupMap: JSON.parse(JSON.stringify(timeGroupMap)),
      hideDepth: hideDepth,
      translate: translate,
      accumulate: true,
    });
  }

  /**
   * 取得報表資料
   * @param data 報表資料
   * @param data.reportCriterion 報表條件
   * @param data.baseDate 報表日期
   * @param data.forceIncludeAccount 是否計入排除總額的帳戶
   * @param data.translate 翻譯函數
   * @param data.hideDepth 收合深度
   * @returns { ReportData } 報表資料
   */
  const getReportData = (data: {
    reportCriterion: ReportCriterion,
    baseDate: Date,
    forceIncludeAccount: boolean,
    translate: ComposerTranslation,
    hideDepth: number,
  }): ReportData => {
    if (data.reportCriterion.groupType === 'ACCOUNT') {
      return _getAccountReport(data);
    } else {
      return _getCategoryReport(data);
    }
  }

  return {
    getReportData,
  };
}
