/** 保存與同步的字：讀檔的問題、內建的儲存的地方與轉移到其他裝置 */

/** 這個領域的字 */
export default {
  ledgerInvalid: '檔案裡的帳本不合格：{counted}。{item}：{problem}',
  newer: '這個檔案的格式 {format} 比本應用程式的 {mine} 新，請先更新應用程式',
  unreadable: '無法讀取這個檔案',
  stores: {
    browser: {
      name: '這個瀏覽器',
      note: '存在這個瀏覽器的資料庫裡，清除瀏覽器的資料時會一起清除',
    },
    file: { name: '本機的檔案', note: '選一個資料夾，最新的一份與每一份備份存成裡面的 JSON 檔' },
    github: {
      name: 'GitHub',
      note: '存在你自己的私有 repo，金鑰是只開放那一個 repo 讀寫內容的 fine-grained 權杖',
      field: 'repo',
      fieldHint: 'owner/name',
    },
    drive: {
      name: 'Google 雲端硬碟',
      note: '存在你雲端硬碟裡的 Hoya 資料夾，用 Google 帳號連結，檔案在雲端硬碟裡看得到。Google 的登入大約一小時過期，過期之後同步時再登入一次',
      field: 'OAuth 用戶端 ID',
      fieldHint: '0000-abc.apps.googleusercontent.com',
      login: '連結 Google 雲端硬碟',
    },
    unreachable: '連不上儲存的地方：{status}',
    offline: '連不上儲存的地方，檢查網路之後再試一次',
    noFolder: '沒有可以讀寫的資料夾',
    noUrl: '還沒有填這個儲存的地方的 repo 或網址',
    noSecret: '還沒有這個儲存的地方的金鑰或登入',
    loginAgain: '這個儲存的地方的登入過期了，重新登入之後才能繼續',
    malformed: '儲存的地方交回的檔案讀不出來',
  },
  transfer: {
    shortCode: '轉移碼至少要 {n} 個字',
    unreadable: '讀不出轉移的內容',
    wrongCode: '轉移碼不符，或轉移的內容不完整',
    expired: '這一次轉移過期了，請在原本的裝置重新轉移',
  },
}
