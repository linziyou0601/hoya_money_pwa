/** 百科的事前準備：帳本與歸帳的單位、帳戶、分類、科目的整理、單位與資料源 */

/** 這個領域的字 */
export default {
  name: 'Setup',
  ledger: {
    name: 'The ledger and its home unit',
    note: 'One ledger holds everything, totals are in the home unit',
    p1: {
      title: 'A new ledger',
      text: 'The first time you open the app, it starts a ledger for your language with assets, liabilities, income and expenses at the top.',
      marks: 'Assets\nLiabilities',
    },
    p2: {
      title: 'The home unit',
      text: 'Totals and net worth are converted into the home unit, which you can change in Settings.',
      marks: 'Home unit\nFirst day of the week\nWhich level of the tree categories use',
    },
  },
  accounts: {
    name: 'Accounts',
    note: 'One account for each place that holds money',
    p1: {
      title: 'Add an account',
      text: 'On the Accounts page, tap Add, type a name, choose a parent and pick account as the kind.',
      marks:
        'Name\nParent: where it sits in the tree\nAccount or category\nBadge: its mark in lists and on the island',
    },
    p2: {
      title: 'Share counted and more',
      text: 'The share counted sets how much of the balance counts toward net worth, so something you own half of is 0.5. Advanced holds the default unit, archiving and merging.',
      marks: 'Share counted\nAdvanced',
      tip: 'A phone wallet charges the card it is linked to, so record on that card without a separate account.',
      more: 'The share counted runs from 0 to 1 and follows the parent when left empty. Set People to 0 and money you lent stays out of net worth.',
    },
  },
  categories: {
    name: 'Categories',
    note: 'Record why money comes and goes',
    p1: {
      title: 'Income and expenses',
      text: 'Categories sit under income or expenses, split as finely as you like.',
      marks: 'Categories under income\nCategories under expenses',
    },
    p2: {
      title: 'Add a category',
      text: 'Pick category as the kind, and income, expenses or another category as the parent.',
      marks: 'Parent\nThe kind is category',
    },
  },
  tree: {
    name: 'Tidying the tree',
    note: 'Sort, archive and merge',
    p1: {
      title: 'Sort',
      text: 'Tap Sort, then drag each row by its handle. Children move with their parent.',
      marks: 'Drag handles',
    },
    p2: {
      title: 'Archive and merge',
      text: 'Archive what you no longer use: pickers and lists hide it, and its balance keeps counting. Two duplicates can be merged into one.',
      marks: 'Archive and merge in Advanced',
      tip: 'A merge cannot be undone, so back up first.',
    },
  },
  units: {
    name: 'Units',
    note: 'Currencies, stocks and points are all units',
    p1: {
      title: 'The unit list',
      text: 'Each unit shows what it is worth in the home unit today and where its price comes from.',
      marks: 'The home unit\nPointing to the fiat market\nPointing to the US market',
    },
    p2: {
      title: 'Add a unit',
      text: 'Type a code and decimal places, then choose where its price comes from: a market or your own price.',
      marks: 'Code\nDecimal places\nMarket\nSymbol in that market',
    },
    p3: {
      title: 'Your own price',
      text: 'A unit without a market takes your own price: from which day, and how much of another unit one is worth.',
      marks: 'Prices\nFrom which day\nWhat one is worth\nPriced in',
    },
  },
  sources: {
    name: 'Sources',
    note: 'Who to ask for prices',
    p1: {
      title: 'The source list',
      text: 'Units pointing to a market ask the sources for each day’s price, in order.',
      marks: 'The last day it was read\nLower in the order\nTurned off and no longer asked',
      tip: 'For a source that needs a key, enter your own key, which stays on this device.',
    },
    p2: {
      title: 'Pick one and its address',
      text: 'Pick which source to use, and those that need an address get an address box. Drag in the list to change the order.',
      marks: 'Which source\nTurned on\nAddress',
    },
    p3: {
      title: 'Keys',
      text: 'Sources that need a key get a key box. The key stays on this device, so enter it again on another one.',
      marks: 'Which source\nKey',
    },
    p4: {
      title: 'Your own service',
      text: 'For a service following the hoya open interface, type its address and check the service. It saves only once the service can answer prices. The markets the service declares are saved with the source, show up in the unit form and check symbols against the pattern the service gives; an OAuth2 service signs you in through a pop-up window.',
      marks: 'Address\nCheck the service',
    },
  },
}
