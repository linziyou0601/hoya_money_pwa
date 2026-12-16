/** 科技樹：帳本與狀態裡有沒有每一種東西，每一個節點都由介面造得出來，由記帳長出收支、明細、轉帳與借出、單位、科目、規則、鏡頭與 K 線、畫面與島嶼 */

import type { Entry, Ledger, Line, Phase, TemplateLine } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { MessageKey } from '@/types/message'
import type { TechNode, WorldState } from '@/types/world'

import { minus, plus } from '@/utils/ledger/decimal'
import { isIndexSymbol } from '@/utils/ledger/market'
import { hasParams, isCutKey, keyName, sourcesOf } from '@/utils/lens/lensSpec'

/** 不算股票的市場：法幣與加密貨幣 */
const NOT_STOCKS = ['fiat', 'crypto']

/** 漲跌、買賣與收支的顏色在畫面的選擇裡的鍵 */
const COLORS = ['rise', 'trade', 'flow'] as const

/** 島主的穿戴在畫面的選擇裡的鍵 */
const WEAR = ['outfit', 'headwear', 'prop'] as const

/** 技術指標的函式：讀 K 棒的鏡頭用了其中一個是技術指標 */
const INDICATORS = ['ema(', 'wilder(', 'std(', 'cross(']

/** 一本帳的交易走過一次的結果，以交易的清單為鍵留著 */
const WALKED = new WeakMap<Entry[], { negative: boolean; repaid: boolean }>()

/** 一本帳的借出走過一次的結果，以交易的清單為鍵留著 */
const LENT = new WeakMap<Entry[], { lent: boolean; writtenOff: boolean }>()

/** 科技樹的每一個節點：鍵、上一個節點的鍵、帳本與狀態裡有沒有這一種東西，上一個節點都排在前面 */
const TECH: Array<{
  key: string
  name: MessageKey
  up: string | null
  has: (input: Parameters<typeof techOf>[0]) => boolean
}> = [
  {
    key: 'entry',
    name: 'world.tech.entry',
    up: null,
    has: ({ ledger }) => ledger.entries.length > 0,
  },
  // 收支
  {
    key: 'expense',
    name: 'world.tech.expense',
    up: 'entry',
    has: ({ held, ledger }) => linesOf(ledger).some((l) => held(l.from) && !held(l.to)),
  },
  {
    key: 'income',
    name: 'world.tech.income',
    up: 'entry',
    has: ({ held, ledger }) => linesOf(ledger).some((l) => !held(l.from) && held(l.to)),
  },
  {
    key: 'refund',
    name: 'world.tech.refund',
    up: 'expense',
    has: ({ held, ledger }) => {
      const spent = new Set(
        linesOf(ledger)
          .filter((l) => held(l.from) && !held(l.to))
          .map((l) => l.to),
      )
      return linesOf(ledger).some((l) => spent.has(l.from) && held(l.to))
    },
  },
  {
    key: 'reimburse',
    name: 'world.tech.reimburse',
    up: 'refund',
    has: ({ held, ledger }) => reimbursed(ledger, held),
  },
  {
    key: 'note',
    name: 'world.tech.note',
    up: 'entry',
    has: ({ ledger }) => ledger.entries.some((e) => e.note.trim()),
  },
  {
    key: 'future',
    name: 'world.tech.future',
    up: 'note',
    has: ({ ledger, today }) => ledger.entries.some((e) => Date.parse(e.at) > (today + 1) * 864e5),
  },
  // 明細
  {
    key: 'custom',
    name: 'world.tech.custom',
    up: 'entry',
    has: ({ ledger }) => ledger.entries.some((e) => e.lines.length > 1),
  },
  {
    key: 'split',
    name: 'world.tech.split',
    up: 'custom',
    has: ({ held, ledger }) =>
      ledger.entries.some(
        (e) => new Set(e.lines.filter((l) => !held(l.to)).map((l) => l.to)).size > 1,
      ),
  },
  {
    key: 'fee',
    name: 'world.tech.fee',
    up: 'custom',
    has: ({ held, ledger }) =>
      ledger.entries.some(
        (e) =>
          e.lines.some((l) => held(l.from) && held(l.to)) &&
          e.lines.some((l) => held(l.from) && !held(l.to)),
      ),
  },
  {
    key: 'tag',
    name: 'world.tech.tag',
    up: 'entry',
    has: ({ ledger }) => linesOf(ledger).some((l) => !!l.tags?.length),
  },
  {
    key: 'tags',
    name: 'world.tech.tags',
    up: 'tag',
    has: ({ ledger }) => linesOf(ledger).some((l) => (l.tags?.length ?? 0) > 1),
  },
  {
    key: 'on',
    name: 'world.tech.on',
    up: 'entry',
    has: ({ ledger }) => linesOf(ledger).some((l) => !!l.on),
  },
  // 轉帳
  {
    key: 'transfer',
    name: 'world.tech.transfer',
    up: 'entry',
    has: ({ held, ledger }) =>
      linesOf(ledger).some((l) => held(l.from) && held(l.to) && (l.toUnit ?? l.unit) === l.unit),
  },
  {
    key: 'exchange',
    name: 'world.tech.exchange',
    up: 'transfer',
    has: ({ held, ledger }) =>
      linesOf(ledger).some((l) => held(l.from) && held(l.to) && (l.toUnit ?? l.unit) !== l.unit),
  },
  {
    key: 'debt',
    name: 'world.tech.debt',
    up: 'transfer',
    has: ({ held, ledger }) => debtsOf(ledger, held).negative,
  },
  {
    key: 'repay',
    name: 'world.tech.repay',
    up: 'debt',
    has: ({ held, ledger }) => debtsOf(ledger, held).repaid,
  },
  {
    key: 'lend',
    name: 'world.tech.lend',
    up: 'transfer',
    has: ({ held, ledger }) => loansOf(ledger, held).lent,
  },
  {
    key: 'writeoff',
    name: 'world.tech.writeoff',
    up: 'lend',
    has: ({ held, ledger }) => loansOf(ledger, held).writtenOff,
  },
  // 單位
  {
    key: 'unit',
    name: 'world.tech.unit',
    up: 'entry',
    has: ({ ledger }) => ledger.units.length > 1,
  },
  {
    key: 'foreign',
    name: 'world.tech.foreign',
    up: 'unit',
    has: ({ ledger }) =>
      several(
        linesOf(ledger)
          .flatMap((l) => [l.unit, l.toUnit ?? l.unit])
          .filter((u) => isFiat(ledger, u)),
      ),
  },
  {
    key: 'account',
    name: 'world.tech.account',
    up: 'foreign',
    has: ({ held, ledger }) =>
      several(ledger.nodes.flatMap((n) => (n.unit && held(n.id) ? [n.unit] : []))),
  },
  {
    key: 'crypto',
    name: 'world.tech.crypto',
    up: 'unit',
    has: ({ ledger }) => ledger.units.some((u) => u.market === 'crypto'),
  },
  {
    key: 'stock',
    name: 'world.tech.stock',
    up: 'unit',
    has: ({ ledger }) => ledger.units.some((u) => isStock(ledger, u.code)),
  },
  {
    key: 'invest',
    name: 'world.tech.invest',
    up: 'stock',
    has: ({ held, ledger }) =>
      linesOf(ledger).some(
        (l) =>
          held(l.from) &&
          held(l.to) &&
          l.toUnit !== undefined &&
          isStock(ledger, l.toUnit) &&
          !isStock(ledger, l.unit),
      ),
  },
  {
    key: 'sell',
    name: 'world.tech.sell',
    up: 'invest',
    has: ({ held, ledger }) =>
      linesOf(ledger).some(
        (l) =>
          held(l.from) &&
          held(l.to) &&
          isStock(ledger, l.unit) &&
          l.toUnit !== undefined &&
          !isStock(ledger, l.toUnit),
      ),
  },
  {
    key: 'index',
    name: 'world.tech.index',
    up: 'stock',
    has: ({ ledger }) =>
      ledger.units.some((u) => u.symbol !== undefined && isIndexSymbol(u.symbol)),
  },
  {
    key: 'markets',
    name: 'world.tech.markets',
    up: 'stock',
    has: ({ ledger }) =>
      several(
        ledger.units.flatMap((u) =>
          u.market && isStock(ledger, u.code) && !isIndexSymbol(u.symbol ?? '') ? [u.market] : [],
        ),
      ),
  },
  {
    key: 'pricing',
    name: 'world.tech.pricing',
    up: 'unit',
    has: ({ ledger }) => ledger.units.some((u) => !!u.pricing),
  },
  {
    key: 'source',
    name: 'world.tech.source',
    up: 'stock',
    has: ({ ledger }) => ledger.sources.length > 0,
  },
  {
    key: 'url',
    name: 'world.tech.url',
    up: 'source',
    has: ({ ledger }) => ledger.sources.some((s) => !!s.url),
  },
  // 科目
  {
    key: 'tree',
    name: 'world.tech.tree',
    up: 'entry',
    has: ({ ledger }) => ledger.nodes.some((n) => n.rank !== undefined),
  },
  {
    key: 'badge',
    name: 'world.tech.badge',
    up: 'tree',
    has: ({ ledger }) => ledger.nodes.some((n) => !!n.badge),
  },
  {
    key: 'archive',
    name: 'world.tech.archive',
    up: 'tree',
    has: ({ ledger }) => ledger.nodes.some((n) => !!n.hidden),
  },
  {
    key: 'worth',
    name: 'world.tech.worth',
    up: 'tree',
    has: ({ ledger }) => ledger.nodes.some((n) => n.worth !== undefined && n.worth !== 1),
  },
  {
    key: 'nodeNote',
    name: 'world.tech.nodeNote',
    up: 'tree',
    has: ({ ledger }) => ledger.nodes.some((n) => !!n.note),
  },
  // 規則
  {
    key: 'rule',
    name: 'world.tech.rule',
    up: 'entry',
    has: ({ ledger }) => ledger.rules.some((r) => r.phases.some((p) => !!p.rrule)),
  },
  {
    key: 'template',
    name: 'world.tech.template',
    up: 'rule',
    has: ({ ledger }) => ledger.rules.some((r) => r.phases.some((p) => !p.rrule)),
  },
  {
    key: 'realize',
    name: 'world.tech.realize',
    up: 'rule',
    has: ({ ledger }) => ledger.entries.some((e) => !!e.rule),
  },
  {
    key: 'phases',
    name: 'world.tech.phases',
    up: 'rule',
    has: ({ ledger }) => ledger.rules.some((r) => r.phases.length > 1),
  },
  {
    key: 'until',
    name: 'world.tech.until',
    up: 'rule',
    has: ({ ledger }) => ledger.rules.some((r) => !!r.until),
  },
  {
    key: 'ruleLines',
    name: 'world.tech.ruleLines',
    up: 'rule',
    has: ({ ledger }) => phasesOf(ledger).some((p) => p.lines.length > 1),
  },
  {
    key: 'ruleTag',
    name: 'world.tech.ruleTag',
    up: 'rule',
    has: ({ ledger }) => templatesOf(ledger).some((l) => !!l.tags?.length),
  },
  {
    key: 'ruleBadge',
    name: 'world.tech.ruleBadge',
    up: 'rule',
    has: ({ ledger }) => ledger.rules.some((r) => !!r.badge),
  },
  {
    key: 'vars',
    name: 'world.tech.vars',
    up: 'rule',
    has: ({ ledger }) => phasesOf(ledger).some((p) => !!p.vars?.length),
  },
  {
    key: 'formula',
    name: 'world.tech.formula',
    up: 'vars',
    has: ({ ledger }) => templatesOf(ledger).some((l) => typeof l.amount === 'string'),
  },
  {
    key: 'lineName',
    name: 'world.tech.lineName',
    up: 'formula',
    has: ({ ledger }) => templatesOf(ledger).some((l) => !!l.name),
  },
  {
    key: 'pmt',
    name: 'world.tech.pmt',
    up: 'formula',
    has: ({ ledger }) =>
      templatesOf(ledger).some((l) => typeof l.amount === 'string' && l.amount.includes('pmt(')),
  },
  {
    key: 'billVars',
    name: 'world.tech.billVars',
    up: 'vars',
    has: ({ ledger }) =>
      ledger.entries.some((e) =>
        ledger.rules.some((r) => r.id === e.rule && r.phases.some((p) => !!p.vars?.length)),
      ),
  },
  // 鏡頭
  {
    key: 'lens',
    name: 'world.tech.lens',
    up: 'entry',
    has: ({ ledger }) => ledger.lenses.some((l) => !l.show),
  },
  {
    key: 'budget',
    name: 'world.tech.budget',
    up: 'lens',
    has: ({ all }) => all.some((l) => l.show === 'budget'),
  },
  {
    key: 'goal',
    name: 'world.tech.goal',
    up: 'budget',
    has: ({ all }) => all.some((l) => l.show === 'goal'),
  },
  {
    key: 'flag',
    name: 'world.tech.flag',
    up: 'goal',
    has: ({ all }) => all.some((l) => l.show === 'goal' && sourcesOf(l.from).includes('@netWorth')),
  },
  {
    key: 'wonder',
    name: 'world.tech.wonder',
    up: 'goal',
    has: ({ all }) =>
      all.some((l) => l.show === 'goal' && !sourcesOf(l.from).includes('@netWorth')),
  },
  {
    key: 'checkpoint',
    name: 'world.tech.checkpoint',
    up: 'lens',
    has: ({ all }) => all.some((l) => l.show === 'checkpoint'),
  },
  {
    key: 'signal',
    name: 'world.tech.signal',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => l.show === 'signal'),
  },
  {
    key: 'group',
    name: 'world.tech.group',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => (l.by ?? []).some((k) => !isCutKey(k))),
  },
  {
    key: 'cut',
    name: 'world.tech.cut',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => (l.by ?? []).some(isCutKey)),
  },
  {
    key: 'range',
    name: 'world.tech.range',
    up: 'cut',
    has: ({ ledger }) => ledger.lenses.some((l) => l.range !== undefined && !('all' in l.range)),
  },
  {
    key: 'every',
    name: 'world.tech.every',
    up: 'cut',
    has: ({ ledger }) =>
      ledger.lenses.some((l) => (l.by ?? []).some((k) => keyName(k) === 'every')),
  },
  {
    key: 'test',
    name: 'world.tech.test',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => !!l.test?.length),
  },
  {
    key: 'ownTask',
    name: 'world.tech.ownTask',
    up: 'test',
    has: ({ ledger }) => ledger.lenses.some((l) => l.show === 'task'),
  },
  {
    key: 'ownCard',
    name: 'world.tech.ownCard',
    up: 'test',
    has: ({ ledger }) => ledger.lenses.some((l) => l.show === 'card'),
  },
  {
    key: 'tagLens',
    name: 'world.tech.tagLens',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => textOf(l).includes('"tags"')),
  },
  {
    key: 'dues',
    name: 'world.tech.dues',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => sourcesOf(l.from).includes('dues')),
  },
  {
    key: 'chain',
    name: 'world.tech.chain',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => textOf(l).includes('result(')),
  },
  {
    key: 'cost',
    name: 'world.tech.cost',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => textOf(l).includes('cost(')),
  },
  {
    key: 'asif',
    name: 'world.tech.asif',
    up: 'cost',
    has: ({ ledger }) => ledger.lenses.some((l) => textOf(l).includes('asif(')),
  },
  {
    key: 'inUnit',
    name: 'world.tech.inUnit',
    up: 'lens',
    has: ({ ledger }) => several(ledger.lenses.map((l) => l.in)),
  },
  {
    key: 'lensBadge',
    name: 'world.tech.lensBadge',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some((l) => !!l.badge),
  },
  {
    key: 'params',
    name: 'world.tech.params',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some(hasParams),
  },
  {
    key: 'board',
    name: 'world.tech.board',
    up: 'lens',
    has: ({ state }) => state.boards !== undefined,
  },
  // K 線：讀 K 棒的鏡頭、技術指標與技術指標的燈號
  {
    key: 'bars',
    name: 'world.tech.bars',
    up: 'lens',
    has: ({ ledger }) => ledger.lenses.some(readsBars),
  },
  {
    key: 'indicator',
    name: 'world.tech.indicator',
    up: 'bars',
    has: ({ ledger }) => ledger.lenses.some((l) => readsBars(l) && usesIndicator(l)),
  },
  {
    key: 'barSignal',
    name: 'world.tech.barSignal',
    up: 'indicator',
    has: ({ ledger }) =>
      ledger.lenses.some((l) => l.show === 'signal' && readsBars(l) && usesIndicator(l)),
  },
  // 畫面與島嶼：存在檔案裡的狀態
  {
    key: 'screen',
    name: 'world.tech.screen',
    up: 'entry',
    has: ({ state }) => Object.keys(state.screen ?? {}).length > 0,
  },
  {
    key: 'surface',
    name: 'world.tech.surface',
    up: 'screen',
    has: ({ state }) => state.screen?.surface !== undefined,
  },
  {
    key: 'colors',
    name: 'world.tech.colors',
    up: 'screen',
    has: ({ state }) => COLORS.some((k) => state.screen?.[k] !== undefined),
  },
  {
    key: 'style',
    name: 'world.tech.style',
    up: 'screen',
    has: ({ state }) => state.screen?.style !== undefined,
  },
  {
    key: 'sky',
    name: 'world.tech.sky',
    up: 'screen',
    has: ({ state }) => state.screen?.sky !== undefined,
  },
  {
    key: 'keeper',
    name: 'world.tech.keeper',
    up: 'screen',
    has: ({ state }) => state.screen?.keeper !== undefined,
  },
  {
    key: 'wear',
    name: 'world.tech.wear',
    up: 'keeper',
    has: ({ state }) => WEAR.some((k) => state.screen?.[k] !== undefined),
  },
  {
    key: 'island',
    name: 'world.tech.island',
    up: 'entry',
    has: ({ state }) => Object.keys(state.config ?? {}).length > 0,
  },
  {
    key: 'freedom',
    name: 'world.tech.freedom',
    up: 'island',
    has: ({ state }) => state.config?.freedom !== undefined,
  },
  {
    key: 'buffer',
    name: 'world.tech.buffer',
    up: 'island',
    has: ({ state }) => state.config?.buffer !== undefined,
  },
  {
    key: 'fog',
    name: 'world.tech.fog',
    up: 'island',
    has: ({ state }) => state.config?.fogDays !== undefined,
  },
]

/**
 * 帳本裡每一筆交易的每一筆明細。
 * @param ledger 帳本
 * @returns 每一筆明細
 */
function linesOf(ledger: Ledger): Line[] {
  return ledger.entries.flatMap((e) => e.lines)
}

/**
 * 帳本裡每一條規則的每一個階段。
 * @param ledger 帳本
 * @returns 每一個階段
 */
function phasesOf(ledger: Ledger): Phase[] {
  return ledger.rules.flatMap((r) => r.phases)
}

/**
 * 帳本裡每一個階段的範本的明細。
 * @param ledger 帳本
 * @returns 每一筆範本的明細
 */
function templatesOf(ledger: Ledger): TemplateLine[] {
  return phasesOf(ledger).flatMap((p) => p.lines)
}

/**
 * 一個單位的市場的鍵。
 * @param ledger 帳本
 * @param code 單位的代號
 * @returns 市場的鍵，單位不在帳本裡或沒有市場時是沒有
 */
function unitMarketOf(ledger: Ledger, code: string): string | undefined {
  return ledger.units.find((u) => u.code === code)?.market
}

/**
 * 判斷一個單位是股票：市場在法幣與加密貨幣以外。
 * @param ledger 帳本
 * @param code 單位的代號
 * @returns 是股票時是 true
 */
function isStock(ledger: Ledger, code: string): boolean {
  const market = unitMarketOf(ledger, code)
  return market !== undefined && !NOT_STOCKS.includes(market)
}

/**
 * 判斷一個單位是法幣。
 * @param ledger 帳本
 * @param code 單位的代號
 * @returns 市場是法幣時是 true
 */
function isFiat(ledger: Ledger, code: string): boolean {
  return unitMarketOf(ledger, code) === 'fiat'
}

/**
 * 判斷值的種類多於一種：外幣、外幣帳戶與用別的單位看都照單位的種類算，換了歸帳的單位樹也相同。
 * @param xs 每一個值
 * @returns 多於一種時是 true
 */
function several(xs: string[]): boolean {
  return new Set(xs).size > 1
}

/**
 * 持有的科目的餘額照時間走一次：負的是刷卡或借款，轉進餘額是負的科目是還款。
 * @param ledger 帳本
 * @param held 判斷一個科目是持有的科目
 * @returns 有沒有變成負的、有沒有轉進餘額是負的科目
 */
function debtsOf(
  ledger: Ledger,
  held: (node: string) => boolean,
): { negative: boolean; repaid: boolean } {
  const known = WALKED.get(ledger.entries)
  if (known) return known

  // 照時間走過每一筆明細，流入的那一端先加，流出的那一端再減
  const found = { negative: false, repaid: false }
  const balances = new Map<string, number>()
  const sorted = [...ledger.entries].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  for (const line of sorted.flatMap((e) => e.lines)) {
    if (held(line.to)) {
      const key = `${line.to}\u0000${line.toUnit ?? line.unit}`
      const before = balances.get(key) ?? 0
      if (before < 0 && held(line.from)) found.repaid = true
      balances.set(key, plus(before, line.toAmount ?? line.amount))
    }
    if (held(line.from)) {
      const key = `${line.from}\u0000${line.unit}`
      const after = minus(balances.get(key) ?? 0, line.amount)
      balances.set(key, after)
      if (after < 0) found.negative = true
    }
  }
  WALKED.set(ledger.entries, found)
  return found
}

/**
 * 持有的科目照時間走一次，找借出的科目：除了把餘額歸零的流出以外每一筆都是同一個單位的轉帳，餘額有一段時間是正的；歸零的流出是轉成呆帳。
 * @param ledger 帳本
 * @param held 判斷一個科目是持有的科目
 * @returns 有沒有借出的科目、借出的科目有沒有轉成呆帳
 */
function loansOf(
  ledger: Ledger,
  held: (node: string) => boolean,
): { lent: boolean; writtenOff: boolean } {
  const known = LENT.get(ledger.entries)
  if (known) return known

  // 每一個持有的科目：照時間走過碰到它的明細，記餘額、形狀還像不像借出、正過沒有、歸零過沒有
  const balances = new Map<string, number>()
  const nodes = new Map<string, { loan: boolean; positive: boolean; zeroed: boolean }>()
  const nodeOf = (id: string): { loan: boolean; positive: boolean; zeroed: boolean } => {
    const found = nodes.get(id) ?? { loan: true, positive: false, zeroed: false }
    nodes.set(id, found)
    return found
  }
  const sorted = [...ledger.entries].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  for (const line of sorted.flatMap((e) => e.lines)) {
    if (line.from === line.to) continue
    const transfer = held(line.from) && held(line.to) && (line.toUnit ?? line.unit) === line.unit

    // 流入的那一端：同一個單位的轉帳加上去，其餘的流入讓它不像借出
    if (held(line.to)) {
      const node = nodeOf(line.to)
      const key = `${line.to}\u0000${line.toUnit ?? line.unit}`
      const after = plus(balances.get(key) ?? 0, line.toAmount ?? line.amount)
      balances.set(key, after)
      if (!transfer) node.loan = false
      if (after > 0) node.positive = true
    }

    // 流出的那一端：轉帳減掉，流到收支那一側的要把正的餘額歸零
    if (held(line.from)) {
      const node = nodeOf(line.from)
      const key = `${line.from}\u0000${line.unit}`
      const before = balances.get(key) ?? 0
      const after = minus(before, line.amount)
      balances.set(key, after)
      if (!transfer && (held(line.to) || !(before > 0) || after !== 0)) node.loan = false
      if (!transfer && !held(line.to)) node.zeroed = true
    }
  }
  const loans = [...nodes.values()].filter((n) => n.loan && n.positive)
  const found = { lent: loans.length > 0, writtenOff: loans.some((n) => n.zeroed) }
  LENT.set(ledger.entries, found)
  return found
}

/**
 * 判斷有報帳：同一個標籤底下持有的科目有流出也有流入，同一個單位的合計是 0。
 * @param ledger 帳本
 * @param held 判斷一個科目是持有的科目
 * @returns 有一個標籤報帳了時是 true
 */
function reimbursed(ledger: Ledger, held: (node: string) => boolean): boolean {
  // 標籤與單位 → 持有的科目那一側的合計、有沒有流出、有沒有流入
  const sums = new Map<string, { total: number; out: boolean; in: boolean }>()
  for (const line of linesOf(ledger)) {
    const out = held(line.from) && !held(line.to)
    const back = !held(line.from) && held(line.to)
    if (!out && !back) continue
    const unit = out ? line.unit : (line.toUnit ?? line.unit)
    const amount = out ? -line.amount : (line.toAmount ?? line.amount)
    for (const tag of line.tags ?? []) {
      const key = `${tag}\u0000${unit}`
      const sum = sums.get(key) ?? { in: false, out: false, total: 0 }
      sums.set(key, {
        in: sum.in || back,
        out: sum.out || out,
        total: plus(sum.total, amount),
      })
    }
  }
  return [...sums.values()].some((s) => s.out && s.in && s.total === 0)
}

/**
 * 判斷一個鏡頭讀 K 棒。
 * @param lens 鏡頭
 * @returns 來源有 K 棒時是 true
 */
function readsBars(lens: Lens): boolean {
  return sourcesOf(lens.from).includes('bars')
}

/**
 * 判斷一個鏡頭用了技術指標的函式。
 * @param lens 鏡頭
 * @returns 算式或接著計算裡有技術指標的函式時是 true
 */
function usesIndicator(lens: Lens): boolean {
  const text = textOf(lens)
  return INDICATORS.some((f) => text.includes(f))
}

/**
 * 一個鏡頭讀了哪些寫成一段字：算式、分組、篩選與接著計算，找函式與鍵用。
 * @param lens 鏡頭
 * @returns 一段字
 */
function textOf(lens: Lens): string {
  return JSON.stringify([lens.take, lens.by, lens.where, lens.then])
}

/**
 * 科技樹的每一個節點亮了沒有。
 * @param input 帳本、全部的鏡頭、判斷持有的科目、今天與存在檔案裡的狀態
 * @param input.ledger 帳本
 * @param input.all 全部的鏡頭
 * @param input.held 判斷一個科目是持有的科目
 * @param input.today 今天，由 1970-01-01 起第幾天
 * @param input.state 存在檔案裡的狀態
 * @returns 每一個節點，上一個節點都排在前面
 */
export function techOf(input: {
  ledger: Ledger
  all: readonly Lens[]
  held: (node: string) => boolean
  today: number
  state: WorldState
}): TechNode[] {
  return TECH.map((node) => ({ key: node.key, lit: node.has(input), name: node.name, up: node.up }))
}
