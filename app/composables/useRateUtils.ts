export const useRateUtils = () => {

  // Related data
  const { useRateMapState } = useStates();
  const rateMap = useRateMapState()

  /**
   * 取得轉換貨幣匯率 (先從 txExRateMap 取得，如果沒有，則從 rateMap 取得)
   * @param from - 來源貨幣
   * @param to - 目標貨幣
   * @param txExRateMap - 交易匯率資料
   * @returns 匯率
   */
  const getRate = (from: string, to: string, txExRateMap?: Record<string, number> | null) => {
    if (from === to) return 1;
    const forward = txExRateMap?.[`${from}${to}`];
    if (forward) return forward;
    const reverse = txExRateMap?.[`${to}${from}`];
    if (reverse) return 1 / reverse;
    return getDefaultRate(rateMap.value, from, to);
  };

  return { getRate };
}
