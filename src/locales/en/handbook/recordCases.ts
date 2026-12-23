/** 百科的記帳的情境：每一個情境怎麼記，與記完之後看到什麼 */

/** 這個領域的字 */
export default {
  name: 'Recording situations',
  lend: {
    name: 'Lending and getting paid back',
    note: 'Money you lend is still your asset',
    p1: {
      title: 'Lend',
      text: 'Your friend is an account under People. Record checking to Alex, a transfer, and net worth stays the same.',
      marks: 'From checking\nTo Alex',
    },
    p2: {
      title: 'Get it back',
      text: 'When he pays back, record Alex to checking for what he returns. A balance of 0 means you are square.',
      marks: 'Alex’s balance now\nThe balance after each line',
      tip: 'Borrowing goes the other way, and the other person’s account goes negative to show what you owe.',
    },
  },
  advance: {
    name: 'Paying for someone else',
    note: 'Their share goes to their account',
    p1: {
      title: 'One bill, two lines',
      text: 'You paid the whole bill by card: your share goes to food, Mia’s share goes to Mia.',
      marks: 'Two lines\nTo Mia',
    },
    p2: {
      title: 'Get it back',
      text: 'When Mia pays you back, record Mia to checking and her balance returns to 0. This month’s food grows by your share only.',
      marks: 'Mia’s balance\nPaid for her and paid back',
    },
  },
  badDebt: {
    name: 'Money you will not get back',
    note: 'Once you give up, record the rest as an expense',
    p1: {
      title: 'Turn it into an expense',
      text: 'Add bad debt under expenses and record Alex to bad debt for what he still owes.',
      marks: 'From Alex\nTo bad debt',
    },
    p2: {
      title: 'Afterwards',
      text: 'Alex goes to 0, this month’s spending grows, net worth drops and the island shrinks a little.',
      marks: 'Alex at 0\nBad debt this month',
      tip: 'Before you are sure, lower the share counted of People to keep net worth on the safe side.',
    },
  },
  refund: {
    name: 'Refunds and expense claims',
    note: 'Spent money comes back, so record a line the other way',
    p1: {
      title: 'Refund',
      text: 'Go from the original category back to the account that gets the money, and that category’s total drops.',
      marks: 'From home\nBack to the credit card',
    },
    p2: {
      title: 'Expense claim',
      text: 'Record the spending as usual with a claim tag. When work pays you back, record it the other way with the same tag. A total of 0 means every claim was paid.',
      marks: 'A refund looks like income\nThe repayment from work',
    },
  },
  exchange: {
    name: 'Exchanging currency',
    note: 'Each end has its own amount and unit',
    p1: {
      title: 'Buy US dollars',
      text: 'Checking to the USD account: out is what the bank took, in is the dollars that arrived.',
      marks: 'Taiwan dollars out\nUS dollars in',
    },
    p2: {
      title: 'Afterwards',
      text: 'The USD account shows dollars, and net worth converts them at each day’s rate.',
      marks: 'The USD account’s balance\nThe exchange',
    },
  },
  stock: {
    name: 'Stocks and dividends',
    note: 'Shares are a unit, dividends are income',
    p1: {
      title: 'Buy',
      text: 'USD account to brokerage: out is what you paid, in is the shares, and the fee is another line.',
      marks: 'The purchase and its fee\nShares in',
    },
    p2: {
      title: 'Dividends',
      text: 'Record dividends to the USD account, with dividends as an income category. The brokerage is valued at the market price.',
      marks: 'Shares and roughly what they are worth\nDividends this month',
    },
  },
  trade: {
    name: 'Selling investments',
    note: 'A sale is an exchange the other way',
    p1: {
      title: 'Sell',
      text: 'Brokerage to the USD account: out is the shares, in is the money you got.',
      marks: 'Shares out\nDollars in',
    },
    p2: {
      title: 'Afterwards',
      text: 'The shares left are valued at the market price, and a lens can work out the cost and the gain.',
      marks: 'Shares left\nThe sale',
    },
  },
  fee: {
    name: 'Fees',
    note: 'A fee is another line in the same entry',
    p1: {
      title: 'Record it with the entry',
      text: 'For a trading or transfer fee, add a line to fees.',
      marks: 'The fee line\nTo fees',
    },
    p2: {
      title: 'Afterwards',
      text: 'Fees and interest are each a category, so you see what they cost each month.',
      marks: 'Fees\nInterest',
    },
  },
  loan: {
    name: 'Loans',
    note: 'The payout is a transfer, principal and interest are separate',
    p1: {
      title: 'Payout',
      text: 'The loan is an account under liabilities. Record the loan to checking, and the loan’s balance is negative.',
      marks: 'From the loan\nTo checking',
    },
    p2: {
      title: 'Monthly payments',
      text: 'Set the payment as a rule: principal to the loan, interest by a formula. Record each period when it is due.',
      marks: 'The rule\nThe period due now\nPeriods already recorded',
    },
  },
  installment: {
    name: 'Installments',
    note: 'Record what you bought, then each payment',
    p1: {
      title: 'When you buy',
      text: 'Installments is an account under liabilities. Record installments to gadgets, and the cost counts on the day you bought it.',
      marks: 'From installments\nTo gadgets',
    },
    p2: {
      title: 'Each payment',
      text: 'Each payment goes from the credit card to installments, as a rule with an end day.',
      marks: 'The rule\nA payment already made',
    },
  },
  card: {
    name: 'Credit card bills',
    note: 'Card purchases are spending, payments are transfers',
    p1: {
      title: 'Pay the bill',
      text: 'Each purchase is already on the card. When you pay, record checking to the credit card.',
      marks: 'From checking\nTo the credit card',
    },
    p2: {
      title: 'The statement',
      text: 'The card’s ledger lists every purchase and payment, and its balance is what you still owe.',
      marks: 'What you owe\nThis month’s lines',
    },
  },
  deposit: {
    name: 'Deposits and final payments',
    note: 'A deposit waits in prepaid',
    p1: {
      title: 'Pay the deposit',
      text: 'The deposit has not bought anything yet, so record checking to prepaid, an account under assets.',
      marks: 'From checking\nTo prepaid',
    },
    p2: {
      title: 'Pay the rest',
      text: 'One entry with two lines: the rest from checking to fun, and the deposit from prepaid to fun.',
      marks: 'The rest and the deposit\nThe deposit becomes spending',
    },
  },
  opening: {
    name: 'Balances before you start',
    note: 'Record the starting day with opening',
    p1: {
      title: 'Opening',
      text: 'One entry records every balance on the starting day: opening to each account, and each debt from its loan to opening.',
      marks: 'Each balance\nStudent loan to opening',
    },
    p2: {
      title: 'Afterwards',
      text: 'Opening is archived with a share counted of 0, and only balances the starting amounts.',
      marks: 'The student loan shows what you owe',
    },
  },
  salary: {
    name: 'Salary and regular income',
    note: 'A rule, recorded when due',
    p1: {
      title: 'A salary payment',
      text: 'Salary to checking is income.',
      marks: 'From salary\nTo checking',
    },
    p2: {
      title: 'Every month',
      text: 'Salary is a rule on the 5th of each month, moved earlier on weekends.',
      marks: 'The rule\nEvery period recorded',
    },
  },
  subscription: {
    name: 'Subscription phases',
    note: 'A price rise or a yearly plan is a new phase',
    p1: {
      title: 'Record a period',
      text: 'Tap Record when a period is due, and the sheet follows the current phase.',
      marks: 'Credit card to fun\nThis period’s amount',
    },
    p2: {
      title: 'Change phase',
      text: 'When the price changes, add a new phase. Earlier periods stay as they were.',
      marks: 'Coming periods follow the new phase\nPast periods name their phase',
    },
  },
  bill: {
    name: 'Bills that change',
    note: 'The amount is a value you fill in when recording',
    p1: {
      title: 'Fill it in',
      text: 'The rule’s amount is a value, and you type this period’s bill when recording.',
      marks: 'The value to fill in\nThe amount worked out',
    },
    p2: {
      title: 'Afterwards',
      text: 'Recorded periods show what you typed, and coming ones show the formula.',
      marks: 'Coming periods\nRecorded periods',
    },
  },
  travel: {
    name: 'Travelling abroad',
    note: 'Paying in a foreign currency',
    p1: {
      title: 'Pay in dollars',
      text: 'Pay from the USD account in dollars and add a trip tag.',
      marks: 'From the USD account\nTags',
    },
    p2: {
      title: 'Afterwards',
      text: 'The USD account shows the dollars left, and net worth uses that day’s rate.',
      marks: 'The USD account and roughly what it is worth',
      tip: 'Paying abroad with a local card, record what the statement charged and put the foreign amount in the note.',
    },
  },
  budget: {
    name: 'Budgets',
    note: 'Compare each month with a limit',
    p1: {
      title: 'Add a budget',
      text: 'Add a lens used as a budget that totals food each month, with the limit as its target.',
      marks: 'Use: budget\nTarget: the limit\nTest',
    },
    p2: {
      title: 'Afterwards',
      text: 'Budgets show on the budgets board and change to the warning color near the limit. If an entry you save brings a budget near or over its limit, “Needs attention” opens.',
      marks: 'How much this month used',
    },
  },
  saving: {
    name: 'Saving goals',
    note: 'How much net worth you want',
    p1: {
      title: 'Add a goal',
      text: 'Pick goal as the use and the amount you want as the target.',
      marks: 'Use: goal\nTarget',
    },
    p2: {
      title: 'Afterwards',
      text: 'A net worth goal is a flag on the island, raised when you reach it.',
      marks: 'How far you are',
    },
  },
  reconcile: {
    name: 'Reconciling',
    note: 'Compare with the statement and fill the gap',
    p1: {
      title: 'Record what was missed',
      text: 'The statement shows a fee you never recorded, so record it first.',
      marks: 'To fees\nNote',
    },
    p2: {
      title: 'Checkpoints',
      text: 'A checkpoint compares checking’s balance on a day with the statement and passes when they match.',
      marks: 'A passing checkpoint',
      tip: 'Land whose checkpoint has not passed for too long fogs over.',
    },
  },
}
