/** 問資料源：照帳本裡的資料源接上內建與自訂的實作，自訂的帶著它宣告的市場，候選照啟用的實作宣告的市場問；更新記下來的市場時每一個指到市場的單位由起點起問還沒有的那一段與最晚的幾天，還沒用到的由今天起，問到的計價的單位下一輪接著問，每一個回答併進記下來的市場；市場那一頁與單位那一頁打開時問那個單位每一天的 K 棒；單位的表單照打的代號問候選；憑證用本裝置存的金鑰與可以用的權杖，OAuth2 過期時換新的 */

import type { Secret } from '@/types/file'
import type { Ledger } from '@/types/ledger'
import type { BarsReply, Candidate, KeptMarket, Market, Plug, Quote } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import { COIN } from '@/constants/world'
import { asksOf, connect, declaredOf, keptWith, listOf, marketOf } from '@/utils/ledger/market'
import { isCustom } from '@/utils/pages/openApi'

import { builtinPlugs } from './builtinPlugs'
import { tokenFor } from './oauth'
import { hoya } from './plugs/hoya'

/**
 * 照帳本裡的資料源接上實作：內建的加上帳本裡自訂的，自訂的帶著它宣告的市場；憑證用本裝置存的金鑰與可以用的權杖，OAuth2 過期又換不到新的時不帶；候選照內建的市場與啟用的實作宣告的市場問。
 * @param ledger 帳本
 * @param secrets 本裝置存的憑證：資料源的鍵 → 憑證
 * @param plugs 內建的實作
 * @returns 向資料源詢問的市場
 */
async function marketFor(
  ledger: Ledger,
  secrets: Record<string, Secret>,
  plugs: Plug[],
): Promise<Market> {
  // 內建的實作加上帳本裡自訂的，自訂的帶著它宣告的市場
  const custom = ledger.sources.filter((s) => isCustom(s.key))
  const all = [...plugs, ...custom.map((s) => hoya(s.key, declaredOf(s)))]
  const list = listOf(ledger.sources, all)

  // 每一份資料源可以用的金鑰或權杖：自訂的過期時讀它的規格換新的
  const keys: Record<string, string> = {}
  for (const s of list) {
    const token = await tokenFor(s.key, secrets, isCustom(s.key) ? s.url : undefined).catch(
      () => undefined,
    )
    if (token !== undefined) keys[s.key] = token
  }

  // 啟用的實作宣告的市場：候選照它的代號的寫法檢查
  const on = new Set(list.filter((s) => s.on).map((s) => s.key))
  const markets = all.filter((p) => on.has(p.key)).flatMap((p) => p.markets)
  return marketOf(connect(list, all, keys), [...Object.values(BUILTIN_MARKETS), ...markets])
}

/**
 * 更新記下來的市場：一輪把每一段要問的一起問完，再照併進去的回答算下一輪，沒有要問的時候停；島嶼幣的單位另外要看成，起點是整本帳的第一天。
 * @param ledger 帳本
 * @param kept 記下來的市場
 * @param secrets 本裝置存的憑證：資料源的鍵 → 憑證，金鑰與可以用的 OAuth2 權杖交給實作
 * @param tz 時區
 * @param today 今天
 * @param plugs 內建的實作，預設是這個應用程式的每一份
 * @returns 新的記下來的市場，什麼都沒有問到時是交進來的那一份
 */
export async function refreshKept(
  ledger: Ledger,
  kept: KeptMarket[],
  secrets: Record<string, Secret>,
  tz: string,
  today: string,
  plugs: Plug[] = builtinPlugs(),
): Promise<KeptMarket[]> {
  const market = await marketFor(ledger, secrets, plugs)

  // 一輪一輪問：同一輪的一起問，問過的記下它的起點，答得出來的照問的順序併進記下來的市場
  let next = kept
  const asked: Array<Quote & { start: string }> = []
  for (
    let asks = asksOf(ledger, next, asked, tz, today, [COIN]);
    asks.length;
    asks = asksOf(ledger, next, asked, tz, today, [COIN])
  ) {
    asked.push(...asks)
    const answers = await Promise.all(
      asks.map((ask) =>
        market.price(ask.market, ask.symbol, ask.since, ask.until).catch(() => undefined),
      ),
    )
    asks.forEach((ask, i) => {
      const answer = answers[i]
      if (answer) next = keptWith(next, ask, answer)
    })
  }
  return next
}

/**
 * 一個市場上的東西每一天的 K 棒：照資料源的順序問，第一個答得出來的是答案；這台裝置沒有網路時不問。
 * @param ledger 帳本
 * @param secrets 本裝置存的憑證：資料源的鍵 → 憑證
 * @param thing 市場與代號
 * @param since 期間的第一天
 * @param until 期間的最後一天
 * @param plugs 內建的實作，預設是這個應用程式的每一份
 * @returns 問到的每一根，問不到時是空的並寫原因
 */
export async function barsOf(
  ledger: Ledger,
  secrets: Record<string, Secret>,
  thing: Quote,
  since: string,
  until: string,
  plugs: Plug[] = builtinPlugs(),
): Promise<BarsReply> {
  if (navigator.onLine === false) return { bars: [], why: 'offline' }
  const answer = await (
    await marketFor(ledger, secrets, plugs)
  )
    .bars(thing.market, thing.symbol, since, until, 'day')
    .catch(() => undefined)
  return answer ? { bars: answer.bars } : { bars: [], why: 'unanswered' }
}

/**
 * 一個市場裡照打的代號找得到的候選：照資料源的順序問，第一個答得出來的是答案。
 * @param ledger 帳本
 * @param secrets 本裝置存的憑證：資料源的鍵 → 憑證
 * @param market 市場的鍵
 * @param query 打的代號
 * @param plugs 內建的實作，預設是這個應用程式的每一份
 * @returns 每一筆候選，沒有時是空的
 */
export async function candidatesOf(
  ledger: Ledger,
  secrets: Record<string, Secret>,
  market: string,
  query: string,
  plugs: Plug[] = builtinPlugs(),
): Promise<Candidate[]> {
  return (await marketFor(ledger, secrets, plugs)).candidates(market, query)
}
