/** 百科的資料：儲存的地方、同步、兩邊都修改了、備份與還原、匯出與匯入、轉移到其他裝置、從其他裝置接收、清空與刪除 */

/** 這個領域的字 */
export default {
  name: 'Data',
  storage: {
    name: 'Storage',
    note: 'Where the ledger is kept',
    p1: {
      title: 'Choose storage',
      text: 'A file on this computer, a private GitHub repo, Google Drive, or a service following the hoya open interface.',
      marks: 'Storage',
      tip: 'Until you choose, the ledger and its backups stay in this browser.',
    },
    p2: {
      title: 'GitHub',
      text: 'Kept in your own private repo, written as owner and name, with a token that only opens that repo.',
      marks: 'Where it is kept\nRepo\nToken',
    },
    p3: {
      title: 'Google Drive',
      text: 'Kept in a Hoya folder in your Drive, the ledger as one file and each backup as a file of its own. Tap Connect Google Drive and sign in with your Google account. A self-hosted copy asks for your own OAuth client ID before connecting.',
      marks: 'The account signed in',
    },
    p4: {
      title: 'Your own service',
      text: 'A service following the hoya open interface must read, write, keep and list backups. Type its address and check the service. A service with a key takes your key; an OAuth2 service signs you in through a pop-up window, keeps the token on this device only, renews it when it expires and asks you to sign in again when it cannot.',
      marks: 'Address\nCheck the service',
    },
  },
  sync: {
    name: 'Sync',
    note: 'One ledger on several devices',
    p1: {
      title: 'Sync now',
      text: 'The top bar shows when changes are not synced yet, and a tap syncs. On opening and returning to the app it checks the cloud once, and takes the newer copy when another device has uploaded one.',
      marks: 'Sync state\nSync now and back up now',
    },
  },
  conflict: {
    name: 'Both sides changed',
    note: 'Keep one side, back up the other',
    p1: {
      title: 'Keep one side',
      text: 'When this device and the cloud both changed, choose which to keep, and the other copy is backed up.',
      marks: 'What each side holds\nWhat differs',
    },
  },
  backup: {
    name: 'Backup and restore',
    note: 'Every copy can be restored',
    p1: {
      title: 'Backups',
      text: 'The copy before a sync, a restore or an import is backed up, and you can back up at any time.',
      marks: 'Each backup',
    },
    p2: {
      title: 'Restore',
      text: 'Compare what both copies hold, and the current copy is backed up first.',
      marks: 'The copy to restore\nThe current copy',
    },
  },
  transfer: {
    name: 'Export and import',
    note: 'The whole ledger as one file',
    p1: {
      title: 'Export',
      text: 'The whole ledger becomes one file, and importing replaces this device’s copy as a whole.',
      marks: 'Export or import\nWhat the file holds',
    },
  },
  handoff: {
    name: 'Send to another device',
    note: 'Hand the ledger to another device without storage',
    p1: {
      title: 'Pack it',
      text: 'Type a transfer code or let the app make one, pack this device’s copy with encryption, then copy or download it for the other device.',
      marks: 'What it does\nTransfer code',
    },
  },
  receive: {
    name: 'Receive from another device',
    note: 'Paste, type the code, unpack',
    p1: {
      title: 'Receive',
      text: 'Paste what was sent or choose the file, type the same transfer code to unpack it, check what it holds, then tap Receive.',
      marks: 'Paste what was sent\nChoose a file\nTransfer code',
      tip: 'A wrong code or an incomplete copy cannot be unpacked, and an expired transfer has to be sent again from the first device.',
    },
  },
  wipe: {
    name: 'Clearing and deleting',
    note: 'Clear the bookkeeping data, or delete everything on this device',
    p1: {
      title: 'Clear bookkeeping data',
      text: 'Deletes entries, rules and your own lenses; accounts, units, sources and settings stay, and a backup is kept first.',
      marks: 'What gets deleted\nWhat stays\nA backup comes first',
    },
    p2: {
      title: 'Delete all data',
      text: 'Deletes everything this app keeps on this device, and the app opens as it did the first time. Files on GitHub, Google Drive or a local folder stay; delete them there yourself.',
      marks: 'What gets deleted\nFiles kept elsewhere',
    },
  },
}
