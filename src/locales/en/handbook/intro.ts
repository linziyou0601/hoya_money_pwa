/** 百科的前言：記帳的用處、科目、兩端、島嶼的比喻與這本書的讀法 */

/** 這個領域的字 */
export default {
  name: 'Introduction',
  why: {
    name: 'What bookkeeping is for',
    note: 'See what you have and where your money goes',
    p1: {
      title: 'See clearly',
      text: 'Record every entry and you know what you own, what you owe and where it went.',
      marks:
        'Net worth: assets minus liabilities\nAssets: the total of every account\nLiabilities: money you still have to pay',
    },
    p2: {
      title: 'Keep it going',
      text: 'Start with the amount, where it came from and where it went. Add tags and rules once it is a habit.',
      marks: 'Money in this month\nMoney out this month',
      tip: 'Keeping it simple for a year beats keeping it detailed for three days.',
    },
  },
  model: {
    name: 'The account tree',
    note: 'Accounts hold money, categories record why it moves',
    p1: {
      title: 'Accounts',
      text: 'An account holds money, and its balance counts toward net worth. A bank, cash, a credit card and money you lent out are all accounts.',
      marks:
        'Switch between accounts and categories\nAn account and its balance\nAccounts can be nested',
    },
    p2: {
      title: 'Categories',
      text: 'A category is a reason money moves, and shows how much flowed in or out this month.',
      marks: 'Income categories\nExpense categories',
    },
  },
  ends: {
    name: 'From and To',
    note: 'Every line says where money came from and where it went',
    p1: {
      title: 'From and To',
      text: 'Whatever leaves the From end arrives at the To end, so the ledger always balances.',
      marks: 'From: where the money leaves\nTo: where the money goes',
    },
    p2: {
      title: 'The ends decide the kind',
      text: 'You never pick the kind. Whether each end is an account or a category tells it.',
      marks:
        'Account to category is spending\nCategory to account is income\nA transfer between units is an exchange\nAccount to account is a transfer',
    },
  },
  island: {
    name: 'The island metaphor',
    note: 'Your ledger drawn as a growing island',
    p1: {
      title: 'Accounts are land',
      text: 'More assets make a bigger island, and debts sink the land. Each month’s income and spending are ships sailing in and out.',
      marks: 'Net worth\nAssets are land\nDebts sink the land',
    },
    p2: {
      title: 'Eras and financial freedom',
      text: 'When net worth passes a step on the ladder, the era moves up. How many months of spending net worth covers is your progress toward financial freedom.',
      marks: 'Era and financial freedom',
    },
  },
  reading: {
    name: 'Reading this book',
    note: 'One picture per page, with numbers matching the numbered notes',
    p1: {
      title: 'Numbers on the picture',
      text: 'Each page shows a real screen of the app, and each number in the picture matches the note with the same number. Hover over either one to light up both. Buttons in the picture do nothing.',
      marks: 'Total, date and note\nFrom and To\nBooking date, tags and spreading',
      tip: 'Tap Next at the bottom right or use the left and right keys to turn pages. On a phone, swipe or tap either edge. Contents jumps to any topic.',
    },
  },
}
