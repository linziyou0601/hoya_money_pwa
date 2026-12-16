/** 成就卡與它讀的鏡頭：先分領域，每一個領域照形狀排，徽章的底形照形狀、主色照領域，每一張的名稱是語系的鍵 */

import type { BadgeBase, Hue } from '@/types/ledger'
import type { BuiltinLens, Lens } from '@/types/lens'
import type { MessageKey } from '@/types/message'
import type { CardArea, CardDef, CardShape } from '@/types/world'

import { WHERES } from './lens'
import { COIN } from './world'

/** 成就卡讀的鏡頭：沒有用途，成就卡的鏡頭讀它 */
export const HELPERS: BuiltinLens[] = [
  {
    id: '@bookedYears',
    name: 'cards.names.bookedYears',
    from: 'results',
    where: { lenses: ['@booked'] },
    by: ['year'],
    take: 'count(result)',
    test: [['value >= 1', 'good']],
    in: COIN,
  },
  {
    id: '@bookedWeeks',
    name: 'cards.names.bookedWeeks',
    from: 'results',
    where: { lenses: ['@booked'] },
    by: ['week'],
    take: 'count(result)',
    test: [['value >= 1', 'good']],
    in: COIN,
  },
  {
    id: '@paidMonth',
    name: 'cards.names.paidMonth',
    where: WHERES.held(),
    by: ['node', 'month'],
    take: { w: 'worth()' },
    then: [{ neg: 'w < 0' }, { run: 'streak(neg)' }, { hit: 'w >= 0 and shift(run, 1) >= 3' }],
    test: [['hit', 'good']],
    in: COIN,
  },
]

/** 成就卡：領域是鏡頭讀的是什麼，形狀是怎麼算達成，單位都是島嶼幣、用途都是 card */
export const CARDS: CardDef[] = [
  // 習慣：累積
  card('habit', 'accumulate', 'ph:calendar-check', {
    id: '@h_days',
    name: 'cards.names.hDays',
    from: 'results',
    where: { lenses: ['@bookDays'] },
    take: 'sum(result)',
    test: [['value >= 1', 'good']],
  }),
  card('habit', 'accumulate', 'ph:calendar', {
    id: '@h_months',
    name: 'cards.names.hMonths',
    from: 'results',
    where: { lenses: ['@bookedMonths'] },
    take: 'count(passed)',
    test: [['value >= 1', 'good']],
  }),
  card('habit', 'accumulate', 'ph:calendar-star', {
    id: '@h_years',
    name: 'cards.names.hYears',
    from: 'results',
    where: { lenses: ['@bookedYears'] },
    take: 'count(passed)',
    test: [['value >= 1', 'good']],
  }),
  card('habit', 'accumulate', 'ph:calendar-dots', {
    id: '@h_twelve',
    name: 'cards.names.hTwelve',
    from: 'results',
    where: { lenses: ['@task_twelve'] },
    take: 'count(passed)',
    test: [['value >= 1', 'good']],
  }),
  card('habit', 'accumulate', 'ph:receipt', {
    id: '@h_entries',
    name: 'cards.names.hEntries',
    where: WHERES.held(),
    take: 'entries()',
    test: [['value >= 1', 'good']],
  }),
  each('@h_full', 'cards.names.hFull', 'habit', 'ph:sun', monthFull(), 'n >= 28 and d == n'),
  each('@h_y50', 'cards.names.hY50', 'habit', 'ph:notebook', yearDays(), 'd >= 50'),
  each('@h_y100', 'cards.names.hY100', 'habit', 'ph:notebook', yearDays(), 'd >= 100'),
  each('@h_y200', 'cards.names.hY200', 'habit', 'ph:notebook', yearDays(), 'd >= 200'),
  each('@h_y300', 'cards.names.hY300', 'habit', 'ph:notebook', yearDays(), 'd >= 300'),
  each(
    '@h_weeks',
    'cards.names.hWeeks',
    'habit',
    'ph:calendar-blank',
    {
      from: 'results',
      where: { lenses: ['@bookedWeeks'] },
      by: ['year'],
      take: { k: 'count(passed)' },
    },
    'k >= 50',
  ),
  // 習慣：連續
  streakDays('@h_s7', 'cards.names.hS7', 7),
  streakDays('@h_s14', 'cards.names.hS14', 14),
  streakDays('@h_s30', 'cards.names.hS30', 30),
  streakDays('@h_s60', 'cards.names.hS60', 60),
  streakDays('@h_s100', 'cards.names.hS100', 100),
  streakDays('@h_s200', 'cards.names.hS200', 200),
  streakDays('@h_s365', 'cards.names.hS365', 365),
  run('@h_w4', 'cards.names.hW4', 'habit', 'ph:pencil-simple', weekTask(), 'p >= 1', 4),
  run('@h_w12', 'cards.names.hW12', 'habit', 'ph:pencil-simple', weekTask(), 'p >= 1', 12),
  run('@h_w26', 'cards.names.hW26', 'habit', 'ph:pencil-simple', weekTask(), 'p >= 1', 26),
  run('@h_w52', 'cards.names.hW52', 'habit', 'ph:pencil-simple', weekTask(), 'p >= 1', 52),
  run('@h_w104', 'cards.names.hW104', 'habit', 'ph:pencil-simple', weekTask(), 'p >= 1', 104),
  run(
    '@h_full_run3',
    'cards.names.hFullRun3',
    'habit',
    'ph:sun',
    monthFull(),
    'n >= 28 and d == n',
    3,
  ),
  run(
    '@h_full_run6',
    'cards.names.hFullRun6',
    'habit',
    'ph:sun',
    monthFull(),
    'n >= 28 and d == n',
    6,
  ),
  run(
    '@h_month_run12',
    'cards.names.hMonthRun12',
    'habit',
    'ph:calendar',
    monthBooked(),
    'p >= 1',
    12,
  ),
  run(
    '@h_month_run24',
    'cards.names.hMonthRun24',
    'habit',
    'ph:calendar',
    monthBooked(),
    'p >= 1',
    24,
  ),
  // 習慣：轉折，隔了三十天以上沒有記帳之後又記了一筆
  card('habit', 'turn', 'ph:arrow-counter-clockwise', {
    id: '@h_back',
    name: 'cards.names.hBack',
    where: WHERES.held(),
    by: ['day'],
    take: { has: 'count() > 0' },
    then: [
      { s: 'since(has)' },
      { gap: 'shift(s, 1)' },
      { back: 'has and gap >= 30' },
      { n: 'min(times(back), 1)' },
    ],
    aim: 1,
    test: [['n >= aim', 'good']],
  }),
  // 習慣：數量
  card('habit', 'count', 'ph:shapes', {
    id: '@h_kinds',
    name: 'cards.names.hKinds',
    by: ['kind'],
    take: 'count()',
    test: [['value > 0', 'good']],
  }),
  card('habit', 'count', 'ph:bank', {
    id: '@h_held',
    name: 'cards.names.hHeld',
    where: WHERES.held(),
    by: ['node'],
    take: 'count()',
    test: [['value > 0', 'good']],
  }),
  card('habit', 'count', 'ph:squares-four', {
    id: '@h_nodes',
    name: 'cards.names.hNodes',
    where: WHERES.pnl(),
    by: ['node'],
    take: 'count()',
    test: [['value > 0', 'good']],
  }),
  card('habit', 'count', 'ph:coins', {
    id: '@h_units',
    name: 'cards.names.hUnits',
    by: ['unit'],
    take: 'count()',
    test: [['value > 0', 'good']],
  }),
  // 收支：累積
  each('@f_save10', 'cards.names.fSave10', 'flow', 'ph:piggy-bank', monthFlow(), 'r >= 0.1'),
  each('@f_save20', 'cards.names.fSave20', 'flow', 'ph:piggy-bank', monthFlow(), 'r >= 0.2'),
  each('@f_save30', 'cards.names.fSave30', 'flow', 'ph:piggy-bank', monthFlow(), 'r >= 0.3'),
  each('@f_save40', 'cards.names.fSave40', 'flow', 'ph:piggy-bank', monthFlow(), 'r >= 0.4'),
  each('@f_save50', 'cards.names.fSave50', 'flow', 'ph:piggy-bank', monthFlow(), 'r >= 0.5'),
  each('@f_plus_m', 'cards.names.fPlusM', 'flow', 'ph:plus-circle', monthFlow(), 'net > 0'),
  each('@f_plus_y', 'cards.names.fPlusY', 'flow', 'ph:coins', yearFlow(), 'net > 0'),
  each('@f_save_y30', 'cards.names.fSaveY30', 'flow', 'ph:vault', yearFlow(), 'r >= 0.3'),
  each('@f_less', 'cards.names.fLess', 'flow', 'ph:arrow-fat-down', monthOut(), 'o < p'),
  each(
    '@f_less_y',
    'cards.names.fLessY',
    'flow',
    'ph:arrow-fat-lines-down',
    {
      where: WHERES.spend(),
      by: ['year'],
      take: { o: 'abs(sum(amount))' },
      then: [{ p: 'shift(o, 1)' }],
    },
    'o < p',
  ),
  each(
    '@f_inc_high',
    'cards.names.fIncHigh',
    'flow',
    'ph:rocket',
    {
      where: WHERES.income(),
      by: ['month'],
      take: { i: 'abs(sum(amount))' },
      then: [{ hi: 'highest(i)' }, { b: 'shift(hi, 1)' }],
    },
    'i > b',
  ),
  each(
    '@f_inc_y',
    'cards.names.fIncY',
    'flow',
    'ph:arrow-fat-lines-up',
    {
      where: WHERES.income(),
      by: ['year'],
      take: { i: 'abs(sum(amount))' },
      then: [{ p: 'shift(i, 1)' }],
    },
    'i > p',
  ),
  // 收支：連續
  run('@f_run3', 'cards.names.fRun3', 'flow', 'ph:chart-line-up', monthFlow(), 'net > 0', 3),
  run('@f_run6', 'cards.names.fRun6', 'flow', 'ph:chart-line-up', monthFlow(), 'net > 0', 6),
  run('@f_run12', 'cards.names.fRun12', 'flow', 'ph:chart-line-up', monthFlow(), 'net > 0', 12),
  run('@f_run24', 'cards.names.fRun24', 'flow', 'ph:chart-line-up', monthFlow(), 'net > 0', 24),
  run('@f_run36', 'cards.names.fRun36', 'flow', 'ph:chart-line-up', monthFlow(), 'net > 0', 36),
  run(
    '@f_save10_run6',
    'cards.names.fSave10Run6',
    'flow',
    'ph:hand-coins',
    monthFlow(),
    'r >= 0.1',
    6,
  ),
  run(
    '@f_save10_run12',
    'cards.names.fSave10Run12',
    'flow',
    'ph:hand-coins',
    monthFlow(),
    'r >= 0.1',
    12,
  ),
  run('@f_save_run3', 'cards.names.fSaveRun3', 'flow', 'ph:vault', monthFlow(), 'r >= 0.3', 3),
  run('@f_save_run6', 'cards.names.fSaveRun6', 'flow', 'ph:vault', monthFlow(), 'r >= 0.3', 6),
  run('@f_save_run12', 'cards.names.fSaveRun12', 'flow', 'ph:vault', monthFlow(), 'r >= 0.3', 12),
  run('@f_save_run24', 'cards.names.fSaveRun24', 'flow', 'ph:vault', monthFlow(), 'r >= 0.3', 24),
  run('@f_less_run3', 'cards.names.fLessRun3', 'flow', 'ph:trend-down', monthOut(), 'o < p', 3),
  run('@f_y_run3', 'cards.names.fYRun3', 'flow', 'ph:chart-bar', yearFlow(), 'net > 0', 3),
  // 收支：轉折，赤字或支出變多連續一季以上之後，第一個盈餘或支出變少的月
  card('flow', 'turn', 'ph:arrow-bend-up-right', {
    id: '@f_turn',
    name: 'cards.names.fTurn',
    ...followed(monthFlow(), [
      { neg: 'net < 0' },
      { run: 'streak(neg)' },
      { hit: 'net > 0 and shift(run, 1) >= 3' },
      { n: 'min(times(hit), 1)' },
    ]),
    aim: 1,
    test: [['n >= aim', 'good']],
  }),
  card('flow', 'turn', 'ph:hand-palm', {
    id: '@f_spend_turn',
    name: 'cards.names.fSpendTurn',
    ...followed(monthOut(), [
      { up: 'o > p' },
      { run: 'streak(up)' },
      { hit: 'o < p and shift(run, 1) >= 3' },
      { n: 'min(times(hit), 1)' },
    ]),
    aim: 1,
    test: [['n >= aim', 'good']],
  }),
  // 收支：數量
  card('flow', 'count', 'ph:briefcase', {
    id: '@f_sources',
    name: 'cards.names.fSources',
    where: WHERES.income(),
    by: ['level'],
    take: 'abs(sum(amount))',
    test: [['value > 0', 'good']],
  }),
  card('flow', 'count', 'ph:shopping-cart', {
    id: '@f_cats',
    name: 'cards.names.fCats',
    where: WHERES.spend(),
    by: ['node'],
    take: 'abs(sum(amount))',
    test: [['value > 0', 'good']],
  }),
  // 資產：累積
  each(
    '@a_high',
    'cards.names.aHigh',
    'assets',
    'ph:mountains',
    { ...monthWorth(), then: [{ hi: 'highest(w)' }, { before: 'shift(hi, 1)' }] },
    'w > before',
  ),
  each('@a_grow5', 'cards.names.aGrow5', 'assets', 'ph:plant', yearGrowth(), 'b > 0 and g >= 0.05'),
  each('@a_grow', 'cards.names.aGrow', 'assets', 'ph:plant', yearGrowth(), 'b > 0 and g >= 0.1'),
  each(
    '@a_grow20',
    'cards.names.aGrow20',
    'assets',
    'ph:plant',
    yearGrowth(),
    'b > 0 and g >= 0.2',
  ),
  each(
    '@a_grow50',
    'cards.names.aGrow50',
    'assets',
    'ph:plant',
    yearGrowth(),
    'b > 0 and g >= 0.5',
  ),
  each(
    '@a_settle',
    'cards.names.aSettle',
    'assets',
    'ph:hand-arrow-down',
    monthTask('@task_settle'),
    'p >= 1',
  ),
  // 資產：連續
  run('@a_up3', 'cards.names.aUp3', 'assets', 'ph:trend-up', monthWorth(), 'w > shift(w, 1)', 3),
  run('@a_up6', 'cards.names.aUp6', 'assets', 'ph:trend-up', monthWorth(), 'w > shift(w, 1)', 6),
  run('@a_up12', 'cards.names.aUp12', 'assets', 'ph:trend-up', monthWorth(), 'w > shift(w, 1)', 12),
  run('@a_up24', 'cards.names.aUp24', 'assets', 'ph:trend-up', monthWorth(), 'w > shift(w, 1)', 24),
  run('@a_up36', 'cards.names.aUp36', 'assets', 'ph:trend-up', monthWorth(), 'w > shift(w, 1)', 36),
  run(
    '@a_y_up3',
    'cards.names.aYUp3',
    'assets',
    'ph:chart-line',
    yearWorth(),
    'w > shift(w, 1)',
    3,
  ),
  // 資產：轉折，淨值由負轉正、一年翻倍、跌破高點的八成之後又創新高
  card('assets', 'turn', 'ph:anchor', {
    id: '@a_ashore',
    name: 'cards.names.aAshore',
    ...monthWorth(),
    then: [{ lo: 'lowest(w)' }, { up: 'lo < 0 and w > 0' }, { n: 'min(times(up), 1)' }],
    aim: 1,
    test: [['n >= aim', 'good']],
  }),
  card('assets', 'turn', 'ph:number-square-two', {
    id: '@a_double',
    name: 'cards.names.aDouble',
    ...monthWorth(),
    then: [{ b: 'shift(w, 12)' }, { hit: 'b > 0 and w >= b * 2' }, { n: 'min(times(hit), 1)' }],
    aim: 1,
    test: [['n >= aim', 'good']],
  }),
  card('assets', 'turn', 'ph:arrow-u-up-right', {
    id: '@a_back',
    name: 'cards.names.aBack',
    ...monthWorth(),
    then: [
      { hi: 'highest(w)' },
      { prev: 'shift(hi, 1)' },
      { low: 'prev > 0 and w < prev * 0.8' },
      { hit: 'w > prev and times(low) > 0' },
      { n: 'min(times(hit), 1)' },
    ],
    aim: 1,
    test: [['n >= aim', 'good']],
  }),
  // 資產：數量
  card('assets', 'count', 'ph:coins', {
    id: '@a_units',
    name: 'cards.names.aUnits',
    where: WHERES.held(),
    by: ['unit'],
    take: 'balance()',
    test: [['value > 0', 'good']],
  }),
  card('assets', 'count', 'ph:island', {
    id: '@a_isles',
    name: 'cards.names.aIsles',
    where: WHERES.held(),
    by: ['level'],
    take: 'worth()',
    test: [['value > 0', 'good']],
  }),
  card('assets', 'count', 'ph:map-trifold', {
    id: '@a_lands',
    name: 'cards.names.aLands',
    where: WHERES.held(),
    by: ['node', 'unit'],
    take: 'worth()',
    test: [['value > 0', 'good']],
  }),
  card('assets', 'count', 'ph:currency-circle-dollar', {
    id: '@a_gain',
    name: 'cards.names.aGain',
    where: WHERES.held(),
    by: ['node', 'unit'],
    take: { c: 'cost()', w: 'worth()' },
    test: [['c > 0 and w > c', 'good']],
  }),
  // 負債：累積
  each('@d_down', 'cards.names.dDown', 'debts', 'ph:key', monthDebt(), 'p > 0 and d < p'),
  each('@d_free', 'cards.names.dFree', 'debts', 'ph:feather', monthDebt(), 'k >= 1 and d == 0'),
  // 負債：連續
  run('@d_run3', 'cards.names.dRun3', 'debts', 'ph:trend-down', monthDebt(), 'p > 0 and d < p', 3),
  run('@d_run6', 'cards.names.dRun6', 'debts', 'ph:trend-down', monthDebt(), 'p > 0 and d < p', 6),
  run(
    '@d_run12',
    'cards.names.dRun12',
    'debts',
    'ph:trend-down',
    monthDebt(),
    'p > 0 and d < p',
    12,
  ),
  run(
    '@d_free_run6',
    'cards.names.dFreeRun6',
    'debts',
    'ph:bird',
    monthDebt(),
    'k >= 1 and d == 0',
    6,
  ),
  run(
    '@d_free_run12',
    'cards.names.dFreeRun12',
    'debts',
    'ph:bird',
    monthDebt(),
    'k >= 1 and d == 0',
    12,
  ),
  // 負債：轉折，還清之後三十天的收支與最後一筆負債還清
  card('debts', 'turn', 'ph:confetti', {
    id: '@d_after',
    name: 'cards.names.dAfter',
    where: WHERES.flow(),
    range: { after: { lens: '@paidMonth', n: 30, unit: 'day' } },
    take: 'sum(amount)',
    aim: 0,
    test: [['value > aim', 'good']],
  }),
  card('debts', 'turn', 'ph:lock-key-open', {
    id: '@d_last',
    name: 'cards.names.dLast',
    ...followed(monthDebt(), [{ hit: 'p > 0 and d == 0' }, { n: 'min(times(hit), 1)' }]),
    aim: 1,
    test: [['n >= aim', 'good']],
  }),
  // 負債：數量
  card('debts', 'count', 'ph:handshake', {
    id: '@d_paid',
    name: 'cards.names.dPaid',
    where: WHERES.held(),
    by: ['node', 'month'],
    take: { w: 'worth()' },
    then: [{ lo: 'lowest(w)' }],
    test: [['lo < 0 and w >= 0', 'good']],
  }),
  card('debts', 'count', 'ph:seal-check', {
    id: '@d_class',
    name: 'cards.names.dClass',
    where: WHERES.held(),
    by: ['level', 'month'],
    take: { w: 'worth()' },
    then: [{ lo: 'lowest(w)' }],
    test: [['lo < 0 and w >= 0', 'good']],
  }),
  // 配置：持有之間的移動，累積
  each('@i_months', 'cards.names.iMonths', 'allocation', 'ph:swap', monthExchange(), 'n >= 1'),
  each(
    '@i_years',
    'cards.names.iYears',
    'allocation',
    'ph:arrows-clockwise',
    { where: WHERES.exchange(), by: ['year'], take: { n: 'count()' } },
    'n >= 1',
  ),
  // 配置：連續
  run('@i_run3', 'cards.names.iRun3', 'allocation', 'ph:repeat', monthExchange(), 'n >= 1', 3),
  run('@i_run6', 'cards.names.iRun6', 'allocation', 'ph:repeat', monthExchange(), 'n >= 1', 6),
  run('@i_run12', 'cards.names.iRun12', 'allocation', 'ph:repeat', monthExchange(), 'n >= 1', 12),
  run('@i_run24', 'cards.names.iRun24', 'allocation', 'ph:repeat', monthExchange(), 'n >= 1', 24),
  run('@i_run36', 'cards.names.iRun36', 'allocation', 'ph:repeat', monthExchange(), 'n >= 1', 36),
  // 配置：轉折與數量
  card('allocation', 'turn', 'ph:arrows-left-right', {
    id: '@i_first',
    name: 'cards.names.iFirst',
    where: WHERES.exchange(),
    take: 'count()',
    aim: 1,
    test: [['value >= aim', 'good']],
  }),
  card('allocation', 'count', 'ph:globe', {
    id: '@i_units',
    name: 'cards.names.iUnits',
    where: WHERES.exchange(),
    by: ['unit'],
    take: 'count()',
    test: [['value > 0', 'good']],
  }),
  // 規劃：累積
  each(
    '@p_budget',
    'cards.names.pBudget',
    'planning',
    'ph:wallet',
    monthBudget(),
    'n >= 1 and ok == n',
  ),
  each(
    '@p_match',
    'cards.names.pMatch',
    'planning',
    'ph:scales',
    monthMatch(),
    'n >= 1 and ok == n',
  ),
  card('planning', 'accumulate', 'ph:flag-checkered', {
    id: '@p_checks',
    name: 'cards.names.pChecks',
    from: 'results',
    where: { shows: ['checkpoint'] },
    take: 'count(passed)',
    test: [['value >= 1', 'good']],
  }),
  card('planning', 'accumulate', 'ph:flag', {
    id: '@p_goals',
    name: 'cards.names.pGoals',
    from: 'results',
    where: { shows: ['goal'] },
    take: 'count(passed)',
    test: [['value >= 1', 'good']],
  }),
  card('planning', 'accumulate', 'ph:stamp', {
    id: '@p_realize',
    name: 'cards.names.pRealize',
    from: 'results',
    where: { lenses: ['@task_realize'] },
    take: 'count(passed)',
    aim: 1,
    test: [['value >= aim', 'good']],
  }),
  each(
    '@p_signals',
    'cards.names.pSignals',
    'planning',
    'ph:traffic-signal',
    monthSignal(),
    'n >= 1 and ok == n',
  ),
  // 規劃：連續
  run(
    '@p_budget_run3',
    'cards.names.pBudgetRun3',
    'planning',
    'ph:shield-check',
    monthBudget(),
    'n >= 1 and ok == n',
    3,
  ),
  run(
    '@p_budget_run6',
    'cards.names.pBudgetRun6',
    'planning',
    'ph:shield-check',
    monthBudget(),
    'n >= 1 and ok == n',
    6,
  ),
  run(
    '@p_budget_run12',
    'cards.names.pBudgetRun12',
    'planning',
    'ph:shield-check',
    monthBudget(),
    'n >= 1 and ok == n',
    12,
  ),
  run(
    '@p_budget_run24',
    'cards.names.pBudgetRun24',
    'planning',
    'ph:shield-check',
    monthBudget(),
    'n >= 1 and ok == n',
    24,
  ),
  run(
    '@p_match_run3',
    'cards.names.pMatchRun3',
    'planning',
    'ph:check-circle',
    monthMatch(),
    'n >= 1 and ok == n',
    3,
  ),
  run(
    '@p_match_run6',
    'cards.names.pMatchRun6',
    'planning',
    'ph:check-circle',
    monthMatch(),
    'n >= 1 and ok == n',
    6,
  ),
  run(
    '@p_match_run12',
    'cards.names.pMatchRun12',
    'planning',
    'ph:check-circle',
    monthMatch(),
    'n >= 1 and ok == n',
    12,
  ),
  run(
    '@p_signal_run3',
    'cards.names.pSignalRun3',
    'planning',
    'ph:lightbulb',
    monthSignal(),
    'n >= 1 and ok == n',
    3,
  ),
  run(
    '@p_signal_run6',
    'cards.names.pSignalRun6',
    'planning',
    'ph:lightbulb',
    monthSignal(),
    'n >= 1 and ok == n',
    6,
  ),
  run(
    '@p_signal_run12',
    'cards.names.pSignalRun12',
    'planning',
    'ph:lightbulb',
    monthSignal(),
    'n >= 1 and ok == n',
    12,
  ),
  // 規劃：轉折，一年裡每個月都成立
  card('planning', 'turn', 'ph:medal', {
    id: '@p_budget_year',
    name: 'cards.names.pBudgetYear',
    from: 'results',
    where: { lenses: ['@p_budget'] },
    by: ['year'],
    take: 'count(passed)',
    aim: 12,
    test: [['value >= aim', 'good']],
  }),
  card('planning', 'turn', 'ph:magnifying-glass', {
    id: '@p_match_year',
    name: 'cards.names.pMatchYear',
    from: 'results',
    where: { lenses: ['@monthsPassed'] },
    by: ['year'],
    take: 'count(result)',
    aim: 12,
    test: [['value >= aim', 'good']],
  }),
  card('planning', 'turn', 'ph:certificate', {
    id: '@p_signal_year',
    name: 'cards.names.pSignalYear',
    from: 'results',
    where: { lenses: ['@p_signals'] },
    by: ['year'],
    take: 'count(passed)',
    aim: 12,
    test: [['value >= aim', 'good']],
  }),
  // 規劃：數量，淨值夠過幾個月
  card('planning', 'count', 'ph:airplane-takeoff', {
    id: '@p_runway',
    name: 'cards.names.pRunway',
    take: 'result("@freedom")',
    test: [['value >= 1', 'good']],
  }),
]

/**
 * 一個月一段的收支：收入、結餘與結餘佔收入的比例。
 * @returns 鏡頭的讀法
 */
function monthFlow(): Pick<Lens, 'by' | 'take' | 'then' | 'where'> {
  return {
    where: WHERES.flow(),
    by: ['month'],
    take: { inc: 'sum(max(amount, 0))', net: 'sum(amount)' },
    then: [{ r: 'net / inc' }],
  }
}

/**
 * 一年一段的收支：收入、結餘與結餘佔收入的比例。
 * @returns 鏡頭的讀法
 */
function yearFlow(): Pick<Lens, 'by' | 'take' | 'then' | 'where'> {
  return { ...monthFlow(), by: ['year'] }
}

/**
 * 一個月一段的支出與上個月的支出。
 * @returns 鏡頭的讀法
 */
function monthOut(): Pick<Lens, 'by' | 'take' | 'then' | 'where'> {
  return {
    where: WHERES.spend(),
    by: ['month'],
    take: { o: 'abs(sum(amount))' },
    then: [{ p: 'shift(o, 1)' }],
  }
}

/**
 * 一個月一段的淨值。
 * @returns 鏡頭的讀法
 */
function monthWorth(): Pick<Lens, 'by' | 'take' | 'where'> {
  return { where: WHERES.held(), by: ['month'], take: { w: 'worth()' } }
}

/**
 * 一年一段的淨值。
 * @returns 鏡頭的讀法
 */
function yearWorth(): Pick<Lens, 'by' | 'take' | 'where'> {
  return { ...monthWorth(), by: ['year'] }
}

/**
 * 一年一段的淨值、前一年的淨值與比前一年成長的比例，比例在前一年的淨值是正的時才有意義。
 * @returns 鏡頭的讀法
 */
function yearGrowth(): Pick<Lens, 'by' | 'take' | 'then' | 'where'> {
  return { ...yearWorth(), then: [{ b: 'shift(w, 1)' }, { g: 'ratio(w, 1)' }] }
}

/**
 * 一個月一段的負債：內建的每個月底的負債有沒有讀到、加總，與上個月底的加總。
 * @returns 鏡頭的讀法
 */
function monthDebt(): Pick<Lens, 'by' | 'from' | 'take' | 'then' | 'where'> {
  return {
    from: 'results',
    where: { lenses: ['@debtsMonthly'] },
    by: ['month'],
    take: { k: 'count()', d: 'sum(result)' },
    then: [{ p: 'shift(d, 1)' }],
  }
}

/**
 * 一個月一段的記帳：記了幾天與那個月有幾天。
 * @returns 鏡頭的讀法
 */
function monthFull(): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return {
    from: 'results',
    where: { lenses: ['@booked'] },
    by: ['month'],
    take: { d: 'count(result)', n: 'count()' },
  }
}

/**
 * 一年一段記了幾天。
 * @returns 鏡頭的讀法
 */
function yearDays(): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return {
    from: 'results',
    where: { lenses: ['@booked'] },
    by: ['year'],
    take: { d: 'count(result)' },
  }
}

/**
 * 一個月一段有沒有記帳：內建的有記帳的月份通過了沒有。
 * @returns 鏡頭的讀法
 */
function monthBooked(): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return monthTask('@bookedMonths')
}

/**
 * 一週一段的記帳任務有沒有通過。
 * @returns 鏡頭的讀法
 */
function weekTask(): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return { ...monthTask('@task_book'), by: ['week'] }
}

/**
 * 一個月一段的一個鏡頭有沒有通過。
 * @param id 鏡頭的識別
 * @returns 鏡頭的讀法
 */
function monthTask(id: string): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return { from: 'results', where: { lenses: [id] }, by: ['month'], take: { p: 'count(passed)' } }
}

/**
 * 一個月一段的預算有沒有全部通過。
 * @returns 鏡頭的讀法
 */
function monthBudget(): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return monthShows('budget')
}

/**
 * 一個月一段的對帳點有沒有全部通過。
 * @returns 鏡頭的讀法
 */
function monthMatch(): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return monthShows('checkpoint')
}

/**
 * 一個月一段的燈號有沒有全部良好。
 * @returns 鏡頭的讀法
 */
function monthSignal(): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return monthShows('signal')
}

/**
 * 一個月一段的一種用途的鏡頭：有幾個與通過了幾個。
 * @param show 用途
 * @returns 鏡頭的讀法
 */
function monthShows(show: string): Pick<Lens, 'by' | 'from' | 'take' | 'where'> {
  return {
    from: 'results',
    where: { shows: [show] },
    by: ['month'],
    take: { n: 'count()', ok: 'count(passed)' },
  }
}

/**
 * 一個月一段的兌換筆數。
 * @returns 鏡頭的讀法
 */
function monthExchange(): Pick<Lens, 'by' | 'take' | 'where'> {
  return { where: WHERES.exchange(), by: ['month'], take: { n: 'count()' } }
}

/**
 * 一個讀法接著多算幾步。
 * @param base 鏡頭的讀法
 * @param steps 接在後面的每一步
 * @returns 接著計算多了那幾步的讀法
 */
function followed<T extends Partial<Lens>>(base: T, steps: Array<Record<string, string>>): T {
  return { ...base, then: [...(base.then ?? []), ...steps] }
}

/**
 * 連續記帳的天數到過幾天：內建的連續記帳的天數到過那個天數的有幾天，達成一次。
 * @param id 鏡頭的識別
 * @param name 名稱的語系的鍵
 * @param days 天數
 * @returns 一張成就卡
 */
function streakDays(id: string, name: MessageKey, days: number): CardDef {
  return card('habit', 'streak', 'ph:fire', {
    id,
    name,
    from: 'results',
    where: { lenses: ['@streakDays'] },
    take: `count(result >= ${days})`,
    aim: 1,
    test: [['value >= aim', 'good']],
  })
}

/**
 * 累積：條件在一期裡成立就算一次。
 * @param id 鏡頭的識別
 * @param name 名稱的語系的鍵
 * @param area 領域
 * @param main 徽章的主體
 * @param base 鏡頭讀什麼、怎麼分段
 * @param cond 一期成立的條件
 * @returns 一張成就卡
 */
function each(
  id: string,
  name: MessageKey,
  area: CardArea,
  main: string,
  base: Partial<Lens> & Pick<Lens, 'take'>,
  cond: string,
): CardDef {
  return card(area, 'accumulate', main, { ...base, id, name, test: [[cond, 'good']] })
}

/**
 * 連續：條件連續成立到過指定的期數就達成一次。
 * @param id 鏡頭的識別
 * @param name 名稱的語系的鍵
 * @param area 領域
 * @param main 徽章的主體
 * @param base 鏡頭讀什麼、怎麼分段
 * @param cond 一期成立的條件
 * @param n 連續的期數
 * @returns 一張成就卡
 */
function run(
  id: string,
  name: MessageKey,
  area: CardArea,
  main: string,
  base: Partial<Lens> & Pick<Lens, 'take'>,
  cond: string,
  n: number,
): CardDef {
  return card(area, 'streak', main, {
    ...followed(base, [{ hit: cond }, { s: 'streak(hit)' }, { best: 'highest(s)' }]),
    id,
    name,
    aim: n,
    test: [['best >= aim', 'good']],
  })
}

/**
 * 一張成就卡：領域、形狀與它的鏡頭，單位是島嶼幣，用途是 card，徽章的底形照形狀、主色照領域。
 * @param area 領域
 * @param shape 形狀
 * @param main 徽章的主體
 * @param lens 鏡頭，沒有單位、用途與徽章
 * @returns 一張成就卡
 */
function card(
  area: CardArea,
  shape: CardShape,
  main: string,
  lens: Omit<Lens, 'badge' | 'in' | 'name' | 'show'> & { name: MessageKey },
): CardDef {
  // 徽章：底形照形狀、主色照領域
  const bases: Record<CardShape, BadgeBase> = {
    accumulate: 'circle',
    streak: 'burst',
    turn: 'diamond',
    count: 'hex',
  }
  const hues: Record<CardArea, Hue> = {
    habit: 'sky',
    flow: 'green',
    assets: 'violet',
    debts: 'orange',
    allocation: 'yellow',
    planning: 'blue',
  }
  const badge = { base: bases[shape], hue: hues[area], main }
  return { area, shape, lens: { ...lens, badge, in: COIN, show: 'card' } }
}
