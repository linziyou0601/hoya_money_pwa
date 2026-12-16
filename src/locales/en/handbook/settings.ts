/** 百科的設定：畫面、島嶼的配置、這一本帳與快捷鍵 */

/** 這個領域的字 */
export default {
  name: 'Settings',
  screen: {
    name: 'Look',
    note: 'Surface, colors, architecture and keeper',
    p1: {
      title: 'Surface and colors',
      text: 'Changes apply at once and are kept in the island’s state, so every device looks the same after syncing.',
      marks: 'Surface\nIncome and spending colors',
    },
    p2: {
      title: 'Architecture',
      text: 'Architecture sets the island’s buildings, bridges and ships.',
      marks: 'Architecture',
    },
    p3: {
      title: 'Island keeper',
      text: 'The keeper stands on the island and is your avatar in the top bar.',
      marks: 'Island keeper',
    },
    p4: {
      title: 'Time of day',
      text: 'The time of day sets the sky over the island.',
      marks: 'Time of day',
    },
  },
  island: {
    name: 'Island settings',
    note: 'Financial freedom, buffer and fog',
    p1: {
      title: 'Island settings',
      text: 'Each setting shows what it means with this ledger’s own numbers.',
      marks: 'Months for financial freedom\nEra buffer\nDays before fog',
    },
  },
  ledger: {
    name: 'This ledger',
    note: 'Home unit, week, categories and tags',
    p1: {
      title: 'Unit and week',
      text: 'These settings live in the ledger, so every device has the same after syncing.',
      marks: 'Home unit\nFirst day of the week',
    },
    p2: {
      title: 'Categories and tags',
      text: 'Categories use one level of the account tree, and tags are renamed and merged here.',
      marks: 'Category level\nManage tags',
    },
  },
  shortcuts: {
    name: 'Shortcuts',
    note: 'Every key on a computer',
    p1: {
      title: 'Keys for pages',
      text: 'Each page has a key that takes you there. Keys do nothing while you type.',
      marks: 'One page and its key per row',
    },
    p2: {
      title: 'Keys for actions',
      text: 'With a page open, only Esc and search work.',
      marks: 'One key and what it does per row',
    },
  },
}
