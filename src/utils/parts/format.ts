/** 零件的字與數：金額的字、數字自己的小數位數、簡短的數字、佔比的字、刻度、月曆的格子、一週的順序、星期與月份的名稱、搜尋、提示的寫法、標籤最少留的字數、個人的金額的寫法、字裡的小數與個人的金額、條款修改的日期的寫法，與連結連到的地方在站內的判斷 */

import type { CalendarDay, FractionPiece, TipLine } from '@/types/parts'

import { MAX_DECIMALS } from '@/constants/ledger'

/** 個人的金額前後的隔離符號 */
const MONEY = /(⁨[^⁩]*⁩)/

/** 字裡以點相接的數字：只有一個點的是帶小數的數字 */
const DECIMAL = /\d+(?:\.\d+)+/g

/** 一個星期日，世界時間，一週每一天的名稱由它往後數 */
const SUNDAY = Date.UTC(1970, 0, 4)

/** 一天的毫秒數 */
const DAY_MS = 864e5

/** 站內的連結：一條斜線開頭的路徑與錨點 */
const IN_SITE = /^(?:\/(?!\/)|#)/

/** 標籤最少留幾個字的上限：照一列裡標籤的數目由少到多排，超過的數目用 KEPT_REST */
const KEPT_CAPS = [8, 5, 3]

/** 標籤比 KEPT_CAPS 列的多時，每一個最少留的字數 */
const KEPT_REST = 2

/** 寫成簡短的數字的門檻 */
const SHORT_FROM = 1e4

/**
 * 字裡的小數分成一段：帶小數的數字，小數點與後面的數字是一段；點不只一個的是版本這樣的編號，照原樣。
 * @param text 字
 * @returns 一般的字與小數
 */
function decimalsOf(text: string): Array<{ kind: 'text' | 'fraction'; text: string }> {
  const out: Array<{ kind: 'text' | 'fraction'; text: string }> = []
  let at = 0
  for (const match of text.matchAll(DECIMAL)) {
    const dot = match[0].indexOf('.')
    if (dot !== match[0].lastIndexOf('.')) continue
    const fraction = match[0].slice(dot)
    const start = match.index + dot
    if (start > at) out.push({ kind: 'text', text: text.slice(at, start) })
    out.push({ kind: 'fraction', text: fraction })
    at = start + fraction.length
  }
  if (at < text.length) out.push({ kind: 'text', text: text.slice(at) })
  return out
}

/**
 * 金額的字：千分位、固定的小數位數；負數帶負號，四捨五入之後是零的不帶符號。
 * @param value 數值
 * @param locale 語系
 * @param decimals 小數位數
 * @param signed 正數也帶正號
 * @returns 字
 */
export function amountText(value: number, locale: string, decimals = 0, signed = false): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
    signDisplay: signed ? 'exceptZero' : 'negative',
  }).format(value)
}

/**
 * 數字自己的小數位數：到最後一位非零的數字為止，最多到寫得下的位數。
 * @param value 數值
 * @returns 小數位數
 */
export function decimalsIn(value: number): number {
  return (
    value
      .toFixed(MAX_DECIMALS)
      .replace(/\.?0+$/, '')
      .split('.')[1] ?? ''
  ).length
}

/**
 * 簡短的數字：一萬以上照語系寫成簡短的單位，最多一位小數；其餘照金額的字。
 * @param value 數值
 * @param locale 語系
 * @param signed 正數前面加正號
 * @returns 字
 */
export function shortText(value: number, locale: string, signed = false): string {
  const sign = signed && value > 0 ? '+' : ''
  if (Math.abs(value) < SHORT_FROM) return `${sign}${amountText(value, locale)}`
  return `${sign}${new Intl.NumberFormat(locale, { maximumFractionDigits: 1, notation: 'compact' }).format(value)}`
}

/**
 * 佔比寫成百分比：到小數一位。
 * @param share 佔的比例，0 到 1
 * @returns 字
 */
export function shareText(share: number): string {
  return `${(share * 100).toFixed(1)}%`
}

/**
 * 刻度：間距是 1、2、5 乘上 10 的次方裡放得下的最小的那一個，第一個不大於最小、最後一個不小於最大。
 * @param lo 最小
 * @param hi 最大
 * @param count 大約幾格
 * @returns 每一個刻度，最小等於最大時多一格
 */
export function ticksOf(lo: number, hi: number, count = 4): number[] {
  const top = hi === lo ? lo + (Math.abs(lo) || 1) : hi
  const raw = (top - lo) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw - 1e-12) ?? 10 * mag
  const from = Math.floor(lo / step + 1e-9) * step
  const to = Math.ceil(top / step - 1e-9) * step
  return Array.from(
    { length: Math.round((to - from) / step) + 1 },
    (_, i) => +(from + i * step).toPrecision(12),
  )
}

/**
 * 月曆的格子：一週一列，列數是放得下這個月的最少幾週。
 * @param year 年
 * @param month 月，1 到 12
 * @param weekStart 一週由星期幾開始，0 是星期日
 * @returns 每一週的每一天
 */
export function monthGrid(year: number, month: number, weekStart = 0): CalendarDay[][] {
  const at = (n: number): Date => new Date(Date.UTC(year, month - 1, n))
  const lead = (at(1).getUTCDay() - weekStart + 7) % 7
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Array.from({ length: Math.ceil((lead + days) / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const t = at(1 - lead + w * 7 + d)
      return { day: t.toISOString().slice(0, 10), inside: t.getUTCMonth() === month - 1 }
    }),
  )
}

/**
 * 一週每一天的順序：由指定的那一天開始，名稱照語系。
 * @param weekStart 一週由星期幾開始，0 是星期日
 * @returns 每一天是星期幾，0 是星期日
 */
export function weekdayOrder(weekStart = 0): number[] {
  return Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7)
}

/**
 * 一週每一天的名稱：由指定的那一天開始，照語系。
 * @param locale 語系
 * @param weekStart 一週由星期幾開始，0 是星期日
 * @param width narrow 是最短的寫法，short 是「週一」這一種
 * @returns 每一天的名稱
 */
export function weekdayNames(
  locale: string,
  weekStart = 0,
  width: 'narrow' | 'short' = 'narrow',
): string[] {
  const name = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: width })
  return weekdayOrder(weekStart).map((d) => name.format(SUNDAY + d * DAY_MS))
}

/**
 * 月份的簡短名稱：照語系。
 * @param locale 語系
 * @param year 年
 * @param month 月，1 到 12
 * @returns 名稱
 */
export function monthShort(locale: string, year: number, month: number): string {
  return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(
    Date.UTC(year, month - 1, 1),
  )
}

/**
 * 搜尋：關鍵字用空白分開，每一個都要出現，不分大小寫。
 * @param items 項目
 * @param query 關鍵字
 * @param textOf 一個項目要比對的字
 * @returns 符合的項目，順序不變；沒有關鍵字時是全部
 */
export function search<T>(items: T[], query: string, textOf: (item: T) => string): T[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return items
  return items.filter((item) => {
    const text = textOf(item).toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

/**
 * 字裡的小數與個人的金額：帶小數的數字的小數是一段，前後包著隔離符號的是個人的金額。
 * @param text 字
 * @returns 每一段，空字串是空的
 */
export function fractionsOf(text: string): FractionPiece[] {
  return text
    .split(MONEY)
    .filter((x) => x !== '')
    .flatMap((x): FractionPiece[] =>
      x.startsWith('⁨') ? [{ kind: 'money', pieces: decimalsOf(x.slice(1, -1)) }] : decimalsOf(x),
    )
}

/**
 * 提示的寫法：放在零件的 data-tip，提示框讀它。
 * @param lines 每一行：字，或字與快捷鍵；沒有與空字串的行略過
 * @returns data-tip 的值
 */
export function tipOf(lines: Array<TipLine | null | undefined>): string {
  return JSON.stringify(lines.filter((line) => line !== null && line !== undefined && line !== ''))
}

/**
 * 標籤最少留幾個字：上限照一列裡標籤的數目，比上限短的標籤整個留著；半形的字算 0.6，前面有圖示時多算一。
 * @param chips 每一個標籤的名稱與有沒有圖示
 * @returns 每一個標籤留的字數，到小數一位
 */
export function keptCharsOf(chips: Array<{ icon?: boolean; name: string }>): number[] {
  const cap = KEPT_CAPS[chips.length - 1] ?? KEPT_REST
  return chips.map(({ icon, name }) => {
    const width = [...name].reduce(
      (sum, ch) => sum + (ch.charCodeAt(0) < 128 ? 0.6 : 1),
      icon ? 1 : 0,
    )
    return Math.min(cap, Math.ceil(width * 10) / 10)
  })
}

/**
 * 個人的金額：前後包上隔離符號，畫的時候隱藏金額換成點。
 * @param text 字
 * @returns 包好的字
 */
export function moneyOf(text: string): string {
  return `\u2068${text}\u2069`
}

/**
 * 條款修改的日期的幾種寫法：年、兩位數的月與日給中文的「西元 年 月 日」，英文的長日期給英文。
 * @param day 一天，YYYY-MM-DD
 * @returns 年、月、日與英文的長日期
 */
export function legalDay(day: string): { date: string; day: string; month: string; year: string } {
  const [year = '', month = '', date = ''] = day.split('-')
  const english = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  }).format(new Date(`${day}T00:00:00Z`))
  return { date: english, day: date, month, year }
}

/**
 * 連結連到站內：一條斜線開頭的路徑與錨點在站內，由路由換頁；其餘的網址是一般的連結。
 * @param href 連到的路徑或網址
 * @returns 站內的路徑與錨點時是 true
 */
export function inSite(href: string): boolean {
  return IN_SITE.test(href)
}
