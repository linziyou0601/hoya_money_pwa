/** 算式的每一個函式的參數、只能在接著計算裡用的序列函式，與畫面上的四則的符號 */

/**
 * 每一個函式的參數的種類，順序和語系的參數名稱相同。
 * n 是數值，一個數字或一段一個的序列；s 是字串，只用來指名；w 是幾段，寫成數字時要是 1 以上的整數；d 是日，名稱 day 或日期的字串。
 * 後面加 ? 是選填；最後一個是 + 表示可以再接同一種。
 */
export const SIGNATURES: Record<string, Array<'+' | 'd' | 'n' | 'n?' | 's' | 'w' | 'w?'>> = {
  abs: ['n'],
  round: ['n'],
  floor: ['n'],
  ceil: ['n'],
  min: ['n', 'n', '+'],
  max: ['n', 'n', '+'],
  pmt: ['n', 'n', 'n'],
  above: ['n', 'n'],
  below: ['n', 'n'],
  within: ['n', 'n', 'n'],
  if: ['n', 'n', 'n'],
  pow: ['n', 'n'],
  log: ['n'],
  mean: ['n', 'w?'],
  std: ['n', 'w?'],
  lowest: ['n', 'w?'],
  highest: ['n', 'w?'],
  total: ['n', 'w?'],
  cum: ['n'],
  ema: ['n', 'w', 'n?'],
  wilder: ['n', 'w', 'n?'],
  shift: ['n', 'w?'],
  diff: ['n', 'w?'],
  ratio: ['n', 'w?'],
  cross: ['n', 'n'],
  since: ['n'],
  times: ['n'],
  streak: ['n'],
  sum: ['n'],
  quantity: ['n'],
  count: ['n?'],
  entries: [],
  balance: [],
  worth: [],
  cost: [],
  result: ['s'],
  aim: ['s'],
  asif: ['n', 'd', 's'],
}

/** 序列的函式：一段一個的序列進、一段一個的序列出，只能在接著計算裡用 */
export const SERIES: string[] = [
  'mean',
  'std',
  'lowest',
  'highest',
  'total',
  'cum',
  'ema',
  'wilder',
  'shift',
  'diff',
  'ratio',
  'cross',
  'since',
  'times',
  'streak',
]

/** 四則的符號在畫面上的字，算式的樣子與鍵盤的鍵共用。照規格畫成全形的乘、除、減、加，字寫成 Unicode 的跳脫，原始碼裡沒有全形的加號與減號 */
export const SIGNS: Record<'*' | '+' | '-' | '/', string> = {
  '*': '×',
  '+': '＋',
  '-': '－',
  '/': '÷',
}
