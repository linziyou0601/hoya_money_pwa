/** 百科的記帳：記帳單的每一格與記帳的方式 */

/** 這個領域的字 */
export default {
  name: 'Recording',
  sheet: {
    name: 'The entry sheet',
    note: 'One sheet is one entry',
    p1: {
      title: 'Open the sheet',
      text: 'Tap the plus next to the navigation, or press N on a computer.',
      marks:
        'Templates fill the sheet with a tap\nTotal, date, time and note\nFrom and To\nBooking date, tags and spreading',
    },
    p2: {
      title: 'What goes in each box',
      text: 'Only From, To and the amount are required, the rest as you need.',
      marks:
        'From: the account that pays\nTo: the category it was spent on\nBooking date: the day it counts\nTags\nSpread over months',
    },
  },
  amount: {
    name: 'Amounts and formulas',
    note: 'The amount can be a formula',
    p1: {
      title: 'The keypad',
      text: 'Tap the amount to open the keypad. Add, subtract, multiply or divide, then press equals.',
      marks: 'Formula and keys',
      tip: 'On a computer, type straight away and press Enter to save.',
    },
  },
  lines: {
    name: 'Lines',
    note: 'One receipt as several lines',
    p1: {
      title: 'Several lines in an entry',
      text: 'A receipt with food and household goods becomes two lines, each with its own category.',
      marks: 'Each line\nAdd a line\nThe selected line’s ends',
    },
  },
  spread: {
    name: 'Spreading and merging',
    note: 'Share a yearly cost across the months',
    p1: {
      title: 'Spread',
      text: 'A yearly premium can be spread over 12 months, a share in each, while the account side stays on the day you paid.',
      marks: 'Spread over months',
      tip: 'Spread lines can be merged back into one if their ends, unit and tags match.',
    },
  },
  transfer: {
    name: 'Transfers',
    note: 'Account to account',
    p1: {
      title: 'Paying the card',
      text: 'Checking to the credit card is a transfer: net worth stays the same and the card owes less.',
      marks: 'From checking\nTo the credit card',
    },
  },
  currency: {
    name: 'Other currencies',
    note: 'Each end has its own amount and unit',
    p1: {
      title: 'Out and in',
      text: 'When the ends use different units, the sheet has an outgoing and an incoming amount for what was taken and what arrived.',
      marks: 'Out: Taiwan dollars\nIn: US dollars',
    },
    p2: {
      title: 'Paying in a foreign currency',
      text: 'Pay straight from the USD account in dollars, and net worth converts it at that day’s rate.',
      marks: 'USD account\nFood',
    },
  },
  tags: {
    name: 'Tags and notes',
    note: 'Group entries across accounts and categories',
    p1: {
      title: 'Tags and notes',
      text: 'The note sits at the top and tags sit on lines, and a line can have several tags.',
      marks: 'Note\nTags',
      tip: 'Rename or delete tags in Settings, and renaming to an existing name merges the two.',
    },
  },
  booking: {
    name: 'Booking date',
    note: 'The day it counts, apart from the day money moved',
    p1: {
      title: 'Paid the month after',
      text: 'November’s gas bill paid in December gets a November booking date, so it counts in November.',
      marks: 'Booking date',
    },
  },
  templates: {
    name: 'Templates',
    note: 'The entries you record often, filled in with a tap',
    p1: {
      title: 'Record from a template',
      text: 'A rule with no cycle is a template, and a new sheet lists every template in its top row.',
      marks: 'Each template',
    },
    p2: {
      title: 'Manage templates',
      text: 'Templates are in the templates section of the Rules page, edited and deleted like any rule.',
      marks: 'Templates',
    },
  },
  entries: {
    name: 'The Entries page',
    note: 'What you recorded each day',
    p1: {
      title: 'A page per month',
      text: 'Entries are grouped by month and day, with this month’s balance and due rules at the top.',
      marks: 'Change month\nThis month’s balance\nDue',
    },
    p2: {
      title: 'Edit, copy and delete',
      text: 'Tap an entry to open its sheet, where the title bar copies or deletes it.',
      marks: 'An entry\nAn entry with several lines',
    },
  },
  tips: {
    name: 'Tips',
    note: 'Record quickly, find it later',
    p1: {
      title: 'Search',
      text: 'Search in the top bar finds entries, accounts, rules, lenses and this handbook. On a computer press ⌘K or Ctrl+K.',
      marks: 'Type here\nEntries found',
      tip: 'A minute before bed each day is easier than catching up at the end of the month.',
    },
  },
}
