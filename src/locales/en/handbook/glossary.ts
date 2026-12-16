/** 百科的詞彙表：名詞 */

/** 這個領域的字 */
export default {
  name: 'Glossary',
  terms: {
    name: 'Terms',
    note: 'Every term the app uses',
    p1: {
      title: 'Bookkeeping terms',
      text: 'One name for each idea.',
      marks: 'One term per row',
      table:
        'Term｜Meaning\nLedger｜The whole of your data\nAccounts and categories｜The tree of places and reasons\nAccount｜Holds money, counted in net worth\nCategory｜A reason money moves\nEntry｜One event, with one or more lines\nLine｜An amount moving from one end to the other\nEnds｜From and To of a line\nUnit｜What you count\nHome unit｜The unit totals and net worth use\nBooking date｜The day the category side counts\nShare counted｜How much of a balance counts in net worth\nRule｜An entry that repeats\nPhase｜A rule’s settings for a stretch of time\nTemplate｜A rule with no cycle\nRecording a period｜Turning a period into an entry',
    },
    p2: {
      title: 'Island and lens terms',
      text: 'Everything on the island is worked out by lenses.',
      marks: 'One term per row',
      table:
        'Term｜Meaning\nLens｜A saved question\nView｜One way to draw a lens\nBoard｜A page of cards\nBudget｜A lens compared with a limit each period\nGoal｜A lens that checks whether a number is reached\nCheckpoint｜A lens compared with a statement\nSignal｜A lens that lights up when its condition holds\nNet worth｜Assets minus liabilities\nEra｜The step net worth is on\nFinancial freedom｜How many months of spending net worth covers\nFog｜Land not reconciled for too long\nSource｜Where prices come from\nStorage｜Where the ledger and backups are kept',
    },
  },
}
