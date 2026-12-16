/** 百科的規則：會重複的交易、週期、階段、算式與參數、入帳 */

/** 這個領域的字 */
export default {
  name: 'Rules',
  rule: {
    name: 'Repeating entries',
    note: 'Set up as a rule that makes each period',
    p1: {
      title: 'The rule form',
      text: 'A rule has a name, a cycle and the lines of each period, filled in like the entry sheet.',
      marks: 'Name\nCycle and start and end days',
    },
    p2: {
      title: 'The Rules page',
      text: 'This month’s periods sit on the timeline, with recurring rules and templates below.',
      marks: 'This month’s timeline\nRecurring rules\nTemplates',
    },
    p3: {
      title: 'Values and badge',
      text: 'Values you fill in when recording are added as values, and the badge marks the rule in lists, the sheet and on the island.',
      marks: 'Values to fill in when recording\nAdd a value\nBadge',
    },
  },
  cycle: {
    name: 'Cycles',
    note: 'Weekly, monthly, yearly, and what happens on weekends',
    p1: {
      title: 'Pick a cycle',
      text: 'Daily, certain weekdays, a day of the month or its last day, a date each year, or every few periods. Weekend days can move earlier or later.',
      marks: 'The cycle picker',
    },
  },
  phases: {
    name: 'Phases',
    note: 'One rule with different settings over time',
    p1: {
      title: 'A template’s phases',
      text: 'When the price changes, add a phase. The current one is marked now, and earlier ones fade.',
      marks: 'The template\nEach phase',
    },
    p2: {
      title: 'A new phase',
      text: 'In the form, pick the phase to edit or add one with its start day. To pause, give the new phase no cycle.',
      marks: 'Pick a phase\nAdd or delete a phase',
    },
  },
  formula: {
    name: 'Formulas and values',
    note: 'Amounts from balances, days or values you fill in',
    p1: {
      title: 'Formulas',
      text: 'An amount can be a formula using an account’s balance, the days in the period and names of earlier lines.',
      marks: 'The line with a formula\nA name used in formulas',
      more: 'In a formula, balance reads an account’s balance for that period, days is the days in the period, and round and min work too.',
    },
    p2: {
      title: 'Values',
      text: 'Values are filled in when recording, so two coffees can be the price times the cups.',
      marks: 'The value to fill in\nThe amount worked out',
    },
  },
  realize: {
    name: 'Recording a period',
    note: 'Turn a due period into an entry with a tap',
    p1: {
      title: 'Due periods',
      text: 'A period not recorded by its day is due. Tap it to record it.',
      marks: 'The due period\nThis month’s timeline',
    },
    p2: {
      title: 'The task tracker',
      text: 'The task tracker also lists due periods, and a tap opens the sheet ready to save.',
      marks: 'Due\nTasks',
      tip: 'A charge a few days late is fine, because the recorded entry carries the rule’s stamp and matches its period.',
    },
  },
}
