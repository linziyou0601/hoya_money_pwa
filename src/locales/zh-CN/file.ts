/** 保存與同步的字：讀檔的問題、內建的儲存的地方與轉移到其他裝置 */

/** 這個領域的字 */
export default {
  ledgerInvalid: '文件里的账本不合格：{counted}。{item}：{problem}',
  newer: '这个文件的格式 {format} 比本应用的 {mine} 新，请先更新应用',
  unreadable: '无法读取这个文件',
  stores: {
    browser: {
      name: '这个浏览器',
      note: '存在这个浏览器的数据库里，清除浏览器的数据时会一起清除',
    },
    file: { name: '本机的文件', note: '选一个文件夹，最新的一份与每一份备份存成里面的 JSON 文件' },
    github: {
      name: 'GitHub',
      note: '存在你自己的私有 repo，密钥是只开放那一个 repo 读写内容的 fine-grained 令牌',
      field: 'repo',
      fieldHint: 'owner/name',
    },
    drive: {
      name: 'Google 云端硬盘',
      note: '存在你云端硬盘里的 Hoya 文件夹，用 Google 账号连接，文件在云端硬盘里看得到。Google 的登录大约一小时过期，过期之后同步时再登录一次',
      field: 'OAuth 客户端 ID',
      fieldHint: '0000-abc.apps.googleusercontent.com',
      login: '连接 Google 云端硬盘',
    },
    unreachable: '连不上保存的地方：{status}',
    offline: '连不上保存的地方，检查网络之后再试一次',
    noFolder: '没有可以读写的文件夹',
    noUrl: '还没有填这个保存的地方的 repo 或网址',
    noSecret: '还没有这个保存的地方的密钥或登录',
    loginAgain: '这个保存的地方的登录过期了，重新登录之后才能继续',
    malformed: '保存的地方交回的文件读不出来',
  },
  transfer: {
    shortCode: '转移码至少要 {n} 个字',
    unreadable: '读不出转移的内容',
    wrongCode: '转移码不符，或转移的内容不完整',
    expired: '这一次转移过期了，请在原本的装置重新转移',
  },
}
