/** 百科的島嶼：地與船、時代與燈塔、旗、迷霧、進展與任務追蹤、成就卡與科技樹 */

/** 這個領域的字 */
export default {
  name: 'Island',
  island: {
    name: 'Land and ships',
    note: 'Accounts are land, income and spending are ships',
    p1: {
      title: 'Land',
      text: 'Accounts are land on the island, and a higher debt ratio sinks more of it.',
      marks: 'Sunken cells\nAll cells\nDebt ratio',
    },
    p2: {
      title: 'Ships',
      text: 'Each month’s income and spending are ships sailing in and out.',
      marks: 'Ships\nThe lens they read',
    },
  },
  era: {
    name: 'Eras and the lighthouse',
    note: 'The net worth ladder and days recorded',
    p1: {
      title: 'Eras',
      text: 'When net worth passes a step on the ladder, the era moves up, and it only steps back after falling past a buffer.',
      marks: 'Era and financial freedom',
    },
    p2: {
      title: 'The lighthouse',
      text: 'The tower grows with days recorded, the lamp room is the era, and the light is your progress toward financial freedom.',
      marks: 'Tower floors\nDays recorded',
    },
  },
  flags: {
    name: 'Flags',
    note: 'Net worth goals',
    p1: {
      title: 'Flags',
      text: 'Each net worth goal is a flag, placed on the ladder by size.',
      marks: 'Flags\nThe goal it reads',
    },
  },
  fog: {
    name: 'Fog',
    note: 'Land not reconciled for too long',
    p1: {
      title: 'Days before fog',
      text: 'Land whose checkpoint has not passed for too long fogs over, after the days set in Settings.',
      marks: 'Days before fog',
    },
  },
  progress: {
    name: 'Progress and the task tracker',
    note: 'What to do now',
    p1: {
      title: 'The task tracker',
      text: 'The switch at the top right opens the task tracker, listing due periods, tasks and signals.',
      marks: 'Due\nTasks\nSignals',
    },
    p2: {
      title: 'Progress',
      text: 'The Progress page lists the era, tasks, goals, cards and the tech tree.',
      marks: 'Era and financial freedom\nTasks',
    },
  },
  cards: {
    name: 'Cards and the tech tree',
    note: 'Features used and what you achieved',
    p1: {
      title: 'Cards',
      text: 'Days recorded, the share you save and debts paid off all level up the cards.',
      marks: 'Cards',
    },
    p2: {
      title: 'The tech tree',
      text: 'Each feature you use lights a cell of the tech tree: refunds, exchanges and rules each have one.',
      marks: 'Tech tree',
    },
  },
}
