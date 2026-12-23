/** 百科的常見問題：疑難排解 */

/** 這個領域的字 */
export default {
  name: 'Questions',
  questions: {
    name: 'Troubleshooting',
    note: 'Look here first when something is off',
    p1: {
      title: 'The balance differs from the bank',
      text: 'Add a checkpoint to find the day it starts to differ, then record what was missed.',
      marks: 'Checkpoint',
    },
    p2: {
      title: 'Recorded the wrong way round',
      text: 'Open the entry, tap Edit, then tap Swap ends.',
      marks: 'From\nTo',
    },
    p3: {
      title: 'A currency stays out of the totals',
      text: 'That unit cannot be converted to the home unit, so give it a market or a price.',
      marks: 'A unit with a price',
    },
    p4: {
      title: 'A period differs from the bill',
      text: 'Change the amount on the sheet and save, and the rule stays the same.',
      marks: 'What you fill in when recording',
    },
    p5: {
      title: 'Two devices show different data',
      text: 'Sync on both, and pick a side if both changed.',
      marks: 'Sync state',
    },
  },
}
