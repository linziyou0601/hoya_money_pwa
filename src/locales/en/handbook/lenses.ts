/** 百科的鏡頭：鏡頭庫、篩選與期間、分段與計算、用途與判定、視角、面板與報表 */

/** 這個領域的字 */
export default {
  name: 'Lenses',
  lens: {
    name: 'The lens library',
    note: 'A saved question',
    p1: {
      title: 'The lens list',
      text: 'Lenses are grouped by use: goals, budgets and checkpoints, then plain and system ones.',
      marks: 'Goals\nBudgets\nCheckpoints',
    },
    p2: {
      title: 'The lens form',
      text: 'The number it works out is at the top, then which entries, how to count and what to compare with.',
      marks: 'Preview\nName\nSource',
    },
  },
  where: {
    name: 'Filters and periods',
    note: 'Kinds, side, accounts, tags and period',
    p1: {
      title: 'Filters',
      text: 'Every condition must hold, and conditions left empty filter nothing.',
      marks: 'Kinds\nAccounts or categories\nUnder these accounts',
    },
    p2: {
      title: 'Tags and period',
      text: 'Pick any number of tags, and the period follows the span the lens looks at.',
      marks: 'Tags\nPeriod',
    },
  },
  take: {
    name: 'Splitting and counting',
    note: 'By month or week, grouped by account or tag',
    p1: {
      title: 'How to count',
      text: 'Pick the unit, how to split, how to group, then what to count.',
      marks: 'Unit\nSplit\nGroup\nTotal, balance, value or count\nYour own formula',
      more: 'When split by week, month or year, pick the day it starts on: with May 1, a year runs from May to April.',
    },
    p2: {
      title: 'Then',
      text: 'After each period is counted, count once more: an average, a running total or a comparison with earlier periods.',
      marks: 'What each period counts\nThen',
      more: 'Each step of Then is a name and its formula, and later steps can use earlier names.',
    },
  },
  aim: {
    name: 'Use and test',
    note: 'What to compare with, and which color it shows',
    p1: {
      title: 'Compare',
      text: 'The use decides where it appears, and the target and test decide its color.',
      marks: 'Use\nTarget\nTest\nBadge',
    },
  },
  views: {
    name: 'Views',
    note: 'One lens drawn several ways',
    p1: {
      title: 'Several ways to draw',
      text: 'One lens can be a number, a trend, bars, a pie or a table. A lens that reads lines also has an entry list: every entry the filter keeps, for a period you choose.',
      marks: 'Number\nTrend\nBars',
    },
  },
  boards: {
    name: 'Boards',
    note: 'Several cards side by side',
    p1: {
      title: 'Boards',
      text: 'A new ledger comes with overview, assets, reports and budgets boards.',
      marks: 'Each card on the overview board',
      tip: 'Tap Edit to add a card, change its view and size, or drag it. Cards pinned to the island show in the task tracker.',
    },
    p2: {
      title: 'Editing a board',
      text: 'After tapping Edit, rename the board and drag cards around, and each card can change its view and size.',
      marks: 'Board name\nDrag to move\nAdd a card',
    },
  },
  reports: {
    name: 'Reports',
    note: 'Income statement and balance sheet',
    p1: {
      title: 'Income statement',
      text: 'The income statement lists each month’s income and spending by category.',
      marks: 'Income statement',
    },
    p2: {
      title: 'Balance sheet',
      text: 'The balance sheet lists assets and liabilities at each month end.',
      marks: 'Balance sheet',
    },
  },
}
