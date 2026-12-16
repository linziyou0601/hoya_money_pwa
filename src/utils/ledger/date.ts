/** 日期與週期：日期與天數互換、一個時間在當地是哪一天與幾點、當地的日與時刻換回世界時間、一天的開始、日曆的加減與對齊、日期與時間的寫法、週期的每一天 */

import { rrulestr } from 'rrule'

import type { LocalTime } from '@/types/app'
import type { Weekday } from '@/types/ledger'
import type { Grain } from '@/types/lens'

/** 一秒的毫秒 */
const SECOND_MS = 1000

/** 一小時的毫秒 */
const HOUR_MS = 36e5

/** 一天的毫秒 */
const DAY_MS = 864e5

/** 時差的絕對值的上限：世界上每一個時區的時差都在 15 小時以內 */
const WIDEST_OFFSET_MS = 15 * HOUR_MS

/** 直接由數字讀寫日期的第一年，到西元 9999 年為止 */
const FAST_FIRST_YEAR = 1000

/** 西元 1000 年 1 月 1 日是第幾天 */
const FAST_FIRST_DAY = -354285

/** 西元 9999 年 12 月 31 日是第幾天 */
const FAST_LAST_DAY = 2932896

/** 由 0000-03-01 到 1970-01-01 的天數：天數換成年月日時由 3 月起算，閏日落在一年的最後 */
const EPOCH_SHIFT = 719468

/** 四百年的天數：格里曆每四百年重複一次 */
const DAYS_PER_ERA = 146097

/** 週期一次展開的天數的整段 */
const EXPAND_STEP = 512

/** 留著的週期展開的結果的上限 */
const EXPANDED_LIMIT = 200

/** 留著的週期的寫法的解析結果的上限 */
const PARSED_LIMIT = 300

/** 檢查週期的寫法時用的開始時間，哪一天都可以 */
const PARSE_SINCE = '20260101T000000Z'

/** 時區 → 寫出當地日期的格式 */
const dayFormats = new Map<string, Intl.DateTimeFormat>()

/** 時區 → 寫出當地時與分的格式 */
const timeFormats = new Map<string, Intl.DateTimeFormat>()

/** 時區 → 寫出當地日期與時刻的格式 */
const clockFormats = new Map<string, Intl.DateTimeFormat>()

/** 一週的每一天，照 getUTCDay 的順序 */
const WEEKDAYS: Weekday[] = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/** 週期展開的結果：由哪一天起、週期與從第幾天 → 展開到第幾天與那幾天，最近用到的排在最後 */
const expandedRules = new Map<string, { to: number; days: number[] }>()

/** 週期的寫法 → 解析得過，最近用到的排在最後 */
const parsedRules = new Map<string, boolean>()

/**
 * 字串裡一個位置的數字。
 * @param s 字串
 * @param i 位置
 * @returns 那一位的數字 0 到 9，其餘的字是 NaN
 */
function digitAt(s: string, i: number): number {
  const c = s.charCodeAt(i) - 48
  return c >= 0 && c <= 9 ? c : NaN
}

/**
 * 補成兩位數。
 * @param n 0 以上的整數
 * @returns 兩位數的字
 */
function twoDigits(n: number): string {
  return (n < 10 ? '0' : '') + n
}

/**
 * 第幾天的年、月、日。
 * @param n 由 1970-01-01 起第幾天
 * @returns 年、月、日
 */
function dateOfDay(n: number): [number, number, number] {
  const t = new Date(n * DAY_MS)
  return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]
}

/**
 * 年、月、日是第幾天。
 * @param year 年
 * @param month 月
 * @param day 日
 * @returns 由 1970-01-01 起第幾天
 */
function dayFromDate(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS)
}

/**
 * 一個月有幾天。
 * @param year 年
 * @param month 月
 * @returns 天數
 */
function daysInMonth(year: number, month: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31
}

/**
 * 字串裡連著的幾位數字讀成整數。
 * @param s 字串
 * @param i 由哪一個位置起
 * @param n 幾位
 * @returns 整數，有一位讀不出數字時是 NaN
 */
function integerAt(s: string, i: number, n: number): number {
  let value = 0
  for (let k = i; k < i + n; k++) value = value * 10 + digitAt(s, k)
  return value
}

/**
 * 字串開頭的 YYYY-MM-DD 是存在的日期：月在 1 到 12、日在那個月的天數以內。
 * @param s 字串
 * @returns 存在時是 true
 */
function startsWithDate(s: string): boolean {
  const year = integerAt(s, 0, 4)
  const month = integerAt(s, 5, 2)
  const day = integerAt(s, 8, 2)
  return (
    !Number.isNaN(year) &&
    s[4] === '-' &&
    s[7] === '-' &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  )
}

/**
 * 日期是由 1970-01-01 起第幾天：YYYY-MM-DD 直接讀數字，其餘的寫法照 - 分開來讀，沒有寫日時是 1 號。
 * @param s 日期的寫法
 * @returns 第幾天，讀不出來時是 NaN
 */
export function dayNumber(s: string): number {
  if (s.length === 10 && s[4] === '-' && s[7] === '-') {
    const year = integerAt(s, 0, 4)
    const month = integerAt(s, 5, 2)
    const day = integerAt(s, 8, 2)
    if (year >= FAST_FIRST_YEAR && !Number.isNaN(month) && !Number.isNaN(day))
      return Math.round(Date.UTC(year, month - 1, day || 1) / DAY_MS)
  }

  // 其餘的寫法
  const [year = NaN, month = NaN, day = 0] = s.split('-').map(Number)
  return Math.round(Date.UTC(year, month - 1, day || 1) / DAY_MS)
}

/**
 * 一個時間在當地是哪一天。
 * @param at 世界時間
 * @param tz 時區
 * @returns 日期，寫成 YYYY-MM-DD
 */
export function dayOf(at: string, tz: string): string {
  let format = dayFormats.get(tz)
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      day: '2-digit',
      month: '2-digit',
      timeZone: tz,
      year: 'numeric',
    })
    dayFormats.set(tz, format)
  }
  return format.format(new Date(at))
}

/**
 * 一個時間在當地是幾點：二十四小時制的時與分。
 * @param at 世界時間
 * @param tz 時區
 * @returns 時刻，寫成 HH:MM
 */
export function clockOf(at: string, tz: string): string {
  let format = timeFormats.get(tz)
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
      timeZone: tz,
    })
    timeFormats.set(tz, format)
  }
  return format.format(new Date(at))
}

/**
 * 當地的時間：一個世界時間在時區當地的日與時刻。
 * @param at 世界時間
 * @param tz 時區
 * @returns 日與時刻
 */
export function localOf(at: string, tz: string): LocalTime {
  return { day: dayOf(at, tz), time: clockOf(at, tz) }
}

/**
 * 一天的開始：當地是那一天的最早的一刻。日光節約那一天沒有 00:00 的時區由找的得出。
 * @param day 日期
 * @param tz 時區
 * @returns 世界時間
 */
export function startOf(day: string, tz: string): string {
  const zero = Date.parse(`${day}T00:00:00Z`)
  let format = clockFormats.get(tz)
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
      month: '2-digit',
      second: '2-digit',
      timeZone: tz,
      year: 'numeric',
    })
    clockFormats.set(tz, format)
  }

  // 先猜：世界時間那一天的 00:00 在當地是幾點，往回退那麼多，猜的那一刻是那一天、前一秒是前一天時採用它
  const clock = /^(\d{4})-(\d{2})-(\d{2}), (\d{2}):(\d{2}):(\d{2})$/.exec(
    format.format(new Date(zero)),
  )
  if (clock) {
    const [, year = NaN, month = NaN, date = NaN, hour = NaN, minute = NaN, second = NaN] =
      clock.map(Number)
    const guess = zero - (Date.UTC(year, month - 1, date, hour, minute, second) - zero)
    const at = new Date(guess).toISOString()
    if (!(dayOf(at, tz) < day) && dayOf(new Date(guess - SECOND_MS).toISOString(), tz) < day)
      return at
  }

  // 猜不中時用找的：lo 還在前一天，hi 已經到了那一天
  let lo = zero - WIDEST_OFFSET_MS
  let hi = zero + WIDEST_OFFSET_MS
  while (hi - lo > SECOND_MS) {
    const mid = Math.floor((lo + hi) / (2 * SECOND_MS)) * SECOND_MS
    if (dayOf(new Date(mid).toISOString(), tz) < day) lo = mid
    else hi = mid
  }
  return new Date(hi).toISOString()
}

/**
 * 當地的日與時刻換成世界時間：先當成世界時間，再照那一刻在當地是幾點修正兩次，日光節約那一天的前後都對到當地的鐘點。
 * @param day 日期
 * @param time 時刻，寫成 HH:MM
 * @param tz 時區
 * @returns 世界時間
 */
export function instantOf(day: string, time: string, tz: string): string {
  const minutes = (clock: string): number => {
    const [h = 0, m = 0] = clock.split(':').map(Number)
    return (h * 60 + m) * 60_000
  }
  const want = dayNumber(day) * DAY_MS + minutes(time)
  let t = want
  for (let k = 0; k < 2; k++) {
    const at = new Date(t).toISOString()
    t += want - (dayNumber(dayOf(at, tz)) * DAY_MS + minutes(clockOf(at, tz)))
  }
  return new Date(t).toISOString()
}

/**
 * 第幾天寫成日期：西元 1000 到 9999 年的整數天直接由天數算出年月日，其餘的交給 Date。
 * @param n 由 1970-01-01 起第幾天
 * @returns YYYY-MM-DD，無限大與 NaN 寫成它自己的字
 */
export function dayText(n: number): string {
  if (Number.isInteger(n) && n >= FAST_FIRST_DAY && n <= FAST_LAST_DAY) {
    // 照四百年、一百年、四年的週期算出年，再由 3 月起算月與日
    const shifted = n + EPOCH_SHIFT
    const era = Math.floor(shifted / DAYS_PER_ERA)
    const dayOfEra = shifted - era * DAYS_PER_ERA
    const yearOfEra = Math.floor(
      (dayOfEra -
        Math.floor(dayOfEra / 1460) +
        Math.floor(dayOfEra / 36524) -
        Math.floor(dayOfEra / (DAYS_PER_ERA - 1))) /
        365,
    )
    const dayOfYear =
      dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100))
    const monthFromMarch = Math.floor((5 * dayOfYear + 2) / 153)
    const month = monthFromMarch < 10 ? monthFromMarch + 3 : monthFromMarch - 9
    const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0)
    const day = dayOfYear - Math.floor((153 * monthFromMarch + 2) / 5) + 1
    return `${year}-${twoDigits(month)}-${twoDigits(day)}`
  }
  return Number.isFinite(n) ? new Date(n * DAY_MS).toISOString().slice(0, 10) : String(n)
}

/**
 * 日曆的加減：月與年加到沒有那一天的月時取那個月的最後一天。
 * @param n 由 1970-01-01 起第幾天
 * @param k 加幾個，負的是減
 * @param unit 粒度
 * @returns 第幾天
 */
export function addUnit(n: number, k: number, unit: Grain): number {
  if (unit === 'day') return n + k
  if (unit === 'week') return n + 7 * k
  const [year, month, day] = dateOfDay(n)
  if (unit === 'year')
    return dayFromDate(year + k, month, Math.min(day, daysInMonth(year + k, month)))

  // 月：先換成由西元 0 年起第幾個月再加
  const months = year * 12 + month - 1 + k
  const toYear = Math.floor(months / 12)
  const toMonth = months - toYear * 12 + 1
  return dayFromDate(toYear, toMonth, Math.min(day, daysInMonth(toYear, toMonth)))
}

/**
 * 一天所在的那一段的第一天：週由帳本的一週的開始算起，月是 1 號，年是 1 月 1 號。
 * @param n 由 1970-01-01 起第幾天
 * @param unit 粒度
 * @param week 一週由哪一天開始
 * @returns 第幾天
 */
export function bucketStart(n: number, unit: Grain, week: Weekday = 'MO'): number {
  const [year, month] = dateOfDay(n)
  if (unit === 'day') return n
  if (unit === 'week')
    return n - ((new Date(n * DAY_MS).getUTCDay() - WEEKDAYS.indexOf(week) + 7) % 7)
  if (unit === 'month') return dayFromDate(year, month, 1)
  return dayFromDate(year, 1, 1)
}

/**
 * 日期的寫法：YYYY-MM-DD，而且那一天存在。
 * @param value 任何值
 * @returns 合格時是 true
 */
export function isDayText(value: unknown): value is string {
  return typeof value === 'string' && value.length === 10 && startsWithDate(value)
}

/**
 * 世界時間的寫法：toISOString 寫出來的 YYYY-MM-DDTHH:mm:ss.sssZ，時分秒在範圍裡。
 * @param value 任何值
 * @returns 合格時是 true
 */
export function isInstantText(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length === 24 &&
    startsWithDate(value) &&
    value[10] === 'T' &&
    value[13] === ':' &&
    value[16] === ':' &&
    value[19] === '.' &&
    value[23] === 'Z' &&
    integerAt(value, 11, 2) <= 23 &&
    integerAt(value, 14, 2) <= 59 &&
    integerAt(value, 17, 2) <= 59 &&
    integerAt(value, 20, 3) >= 0
  )
}

/**
 * 週期的每一天：同一條週期由同一天往後展開，留著展開得最遠的那一次。
 * @param since 由哪一天起
 * @param rrule 週期，寫法是 RRULE
 * @param from 從第幾天
 * @param to 到第幾天
 * @returns 那一段裡每一期的第幾天，由早到晚
 */
export function rruleDays(since: string, rrule: string, from: number, to: number): number[] {
  const key = `${since}\n${rrule}\n${from}`
  let hit = expandedRules.get(key)
  if (!hit || hit.to < to) {
    // 展開到比要的那一天再遠一點的整段，接下來要得稍微遠一點的沿用這一次
    const far = from + Math.ceil((to - from + 1) / EXPAND_STEP) * EXPAND_STEP
    const rule = rrulestr(`DTSTART:${since.replaceAll('-', '')}T000000Z\nRRULE:${rrule}`)
    const days = rule
      .between(new Date(from * DAY_MS), new Date(far * DAY_MS), true)
      .map((x) => Math.round(x.getTime() / DAY_MS))
    hit = { days, to: far }

    // 最近用到的排在最後，滿了時刪掉最久沒有用到的
    expandedRules.delete(key)
    const oldest = expandedRules.keys().next().value
    if (expandedRules.size >= EXPANDED_LIMIT && oldest !== undefined) expandedRules.delete(oldest)
    expandedRules.set(key, hit)
  }

  // 留下到那一天為止的
  let n = hit.days.length
  while (n && (hit.days[n - 1] ?? 0) > to) n--
  return hit.days.slice(0, n)
}

/**
 * 週期的寫法解析得過。
 * @param value 任何值
 * @returns 是 RRULE 的字而且解析得過時是 true
 */
export function rruleParses(value: unknown): boolean {
  if (typeof value !== 'string' || !/^[A-Z0-9=;,+-]+$/.test(value)) return false
  const known = parsedRules.get(value)
  if (known !== undefined) return known

  // 解析一次，留著結果
  let ok = true
  try {
    rrulestr(`DTSTART:${PARSE_SINCE}\nRRULE:${value}`)
  } catch {
    ok = false
  }
  const oldest = parsedRules.keys().next().value
  if (parsedRules.size >= PARSED_LIMIT && oldest !== undefined) parsedRules.delete(oldest)
  parsedRules.set(value, ok)
  return ok
}

/**
 * 週期合格：解析得過，以日、週、月、年為單位，一天最多一期。規則的階段與鏡頭的 every 共用。
 * @param value 任何值
 * @returns 合格時是 true
 */
export function rruleOk(value: unknown): boolean {
  return (
    rruleParses(value) &&
    typeof value === 'string' &&
    /(^|;)FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;|$)/.test(value) &&
    !/BY(HOUR|MINUTE|SECOND)=/.test(value)
  )
}
