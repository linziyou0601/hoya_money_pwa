/** 保存與同步的字：讀檔的問題、內建的儲存的地方與轉移到另一台裝置 */

/** 這個領域的字 */
export default {
  ledgerInvalid: 'The ledger in this file is invalid: {counted}. {item}: {problem}',
  newer:
    'This file uses format {format}, newer than format {mine} of this app. Update the app first',
  unreadable: 'This file cannot be read',
  stores: {
    browser: {
      name: 'This browser',
      note: 'Kept in a database of this browser; clearing the browser data clears it too',
    },
    file: {
      name: 'Files on this computer',
      note: 'Pick a folder; the latest copy and every backup are JSON files in it',
    },
    github: {
      name: 'GitHub',
      note: 'Kept in your own private repo; the key is a fine-grained token that can read and write the contents of that repo only',
      field: 'Repo',
      fieldHint: 'owner/name',
    },
    drive: {
      name: 'Google Drive',
      note: 'Kept in a Hoya folder in your Drive; connect your Google account and the files show up in Drive. The Google sign-in expires after about an hour; sign in again when syncing after that',
      field: 'OAuth client ID',
      fieldHint: '0000-abc.apps.googleusercontent.com',
      login: 'Connect Google Drive',
    },
    unreachable: 'Cannot reach the storage: {status}',
    offline: 'Cannot reach the storage. Check your network and try again.',
    noFolder: 'No folder to read and write',
    noUrl: 'This storage has no repo or address yet',
    noSecret: 'This storage has no key or sign-in yet',
    loginAgain: 'The sign-in for this storage has expired; sign in again to continue',
    malformed: 'The file from the storage cannot be read',
  },
  transfer: {
    shortCode: 'The transfer code needs at least {n} characters',
    unreadable: 'The transfer cannot be read',
    wrongCode: 'The transfer code does not match, or the transfer is incomplete',
    expired: 'This transfer has expired; transfer again from the other device',
  },
}
