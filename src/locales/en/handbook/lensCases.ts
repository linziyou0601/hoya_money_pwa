/** 百科的鏡頭的情境：要指名自己的科目、標籤或目標的鏡頭怎麼建，與建好之後看到什麼 */

/** 這個領域的字 */
export default {
  name: 'Lens situations',
  emergency: {
    name: 'Emergency fund',
    note: 'How many months your savings last',
    p1: {
      title: 'Build a lens',
      text: 'Add a lens, put the accounts that hold the fund under accounts, and write the formula as value divided by the built-in average monthly spending. The result is how many months it lasts.',
      marks:
        'Under accounts: checking and cash\nFormula: value ÷ average monthly spending\nTarget: 3 to 6 months is the usual advice\nTest: reach the target',
    },
    p2: {
      title: 'Afterwards',
      text: 'The number card shows how many months the fund lasts now, and the bar below shows how far along the target it is.',
      marks:
        'Emergency fund: months it lasts\nAverage monthly spending: full months of the past year',
      tip: 'With an unsteady income or one income at home, set the target to 12 months.',
    },
  },
  mix: {
    name: 'Allocation drift',
    note: 'How far each account is from its target share',
    p1: {
      title: 'Build a lens',
      text: 'First build a lens for the total of savings and investments. The allocation lens reads the same accounts and groups by account, and its formula is value divided by that total. Once it is grouped the form lists every account; press a row and type its target share on the keypad.',
      marks:
        'Under accounts: savings and investment accounts\nGroup by: account, one row per account\nFormula: value ÷ savings and investments\nTarget for each row: one target share per account, typed as a percentage\nTest: none',
    },
    p2: {
      title: 'Afterwards',
      text: 'A lens with a target for each row draws a deviation ruler. Each row centers on its own target, the band is the range that is allowed, the dot is the share now, and a row outside its band takes the warning color.',
      marks: 'Deviation ruler: each row ends with now / target',
      more: 'With no test, or when the test gives no range, the band is the target plus or minus the smaller of 5 points and a fifth of the target.',
    },
  },
  loan: {
    name: 'Loan to income',
    note: 'Your loans as months of income',
    p1: {
      title: 'Build a lens',
      text: 'First build a lens for the average income of the last three months. The loan lens reads every loan, its formula is minus value divided by that average, and its test is within the target.',
      marks:
        'Under accounts: personal loan\nFormula: minus value ÷ average income, last three months\nTarget: 22 times monthly income\nTest: within the target',
    },
    p2: {
      title: 'Afterwards',
      text: 'The number card shows your loans as a multiple of monthly income. Reaching 80% of the target is a warning, and going over it is critical.',
      marks: 'Loan to income: times monthly income\nAverage income, last three months',
      tip: 'Banks reviewing a personal loan often cap unsecured debt at 22 times monthly income.',
    },
  },
  subs: {
    name: 'Subscription spending',
    note: 'Tag your subscriptions and give them a monthly budget',
    p1: {
      title: 'Build a lens',
      text: 'Add a subscription tag to every subscription and to the rule’s template, so posted periods carry it. The budget lens filters that tag on the category side, one cell a month.',
      marks:
        'Use: budget\nTarget: 500 a month\nWhich side: categories\nTag: subscription\nSplit by: monthly\nTest: within the target',
    },
    p2: {
      title: 'Afterwards',
      text: 'One bar a month. September and October are 390, and the price went up to 490 in November, close to the budget of 500 a month.',
      marks: 'Subscription spending each month',
    },
  },
}
