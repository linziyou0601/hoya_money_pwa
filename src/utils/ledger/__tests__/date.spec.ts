/** date.ts 的測試：日期與天數互換、當地的日與時刻、當地的日與時刻換回世界時間、一天的開始、日曆的加減與對齊、日期與時間的寫法、週期 */

import { describe, expect, it } from 'vitest'

import examples from '@/__fixtures__/examples.json'
import { intBetween, pick, randomOf } from '@/__fixtures__/random'

import {
  addUnit,
  bucketStart,
  clockOf,
  dayNumber,
  dayOf,
  dayText,
  instantOf,
  isDayText,
  isInstantText,
  localOf,
  rruleDays,
  rruleOk,
  rruleParses,
  startOf,
} from '../date'

/** 要檢查的寫法的判斷 */
interface Writing {
  /** 日期的寫法 */
  isDayText: typeof isDayText
  /** 世界時間的寫法 */
  isInstantText: typeof isInstantText
}

/** 執行環境的每一個時區 */
const ZONES = Intl.supportedValuesOf('timeZone')

/** 隨機的時間由這一刻起 */
const FIRST = Date.UTC(1990, 0, 1)

/** 隨機的時間到這一刻為止 */
const LAST = Date.UTC(2040, 0, 1)

/** 西元 0 年 1 月 1 日的毫秒 */
const YEAR_ZERO = new Date(Date.UTC(2000, 0, 1)).setUTCFullYear(0, 0, 1)

/** 西元 9999 年最後一刻的毫秒 */
const YEAR_LAST = Date.UTC(9999, 11, 31, 23, 59, 59, 999)

/** 時區 → 寫出時差的格式 */
const offsetFormats = new Map<string, Intl.DateTimeFormat>()

/**
 * 一刻在一個時區的時差，讀時區的名稱裡寫的時差，和當地的日不同的一條路。
 * @param t 毫秒
 * @param tz 時區
 * @returns 秒
 */
function offsetOf(t: number, tz: string): number {
  let format = offsetFormats.get(tz)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    offsetFormats.set(tz, format)
  }
  const m = /GMT(?:([+-])(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(format.format(new Date(t)))
  if (!m?.[1]) return 0
  const seconds = Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4] ?? 0)
  return m[1] === '-' ? -seconds : seconds
}

/**
 * 當地的日是那一刻加上時差之後的日期：每一個時區至少一次，其餘隨機。
 * @param impl 要檢查的當地的日
 * @returns 第一個反例，每一個時間都成立時是沒有
 */
function localDayCounterexample(impl: typeof dayOf): string | undefined {
  const random = randomOf(31)
  for (let run = 0; run < 200_000; run++) {
    const tz = ZONES[run] ?? pick(random, ZONES)
    const t = intBetween(random, FIRST, LAST)
    const at = new Date(t).toISOString()
    const want = new Date(t + offsetOf(t, tz) * 1000).toISOString().slice(0, 10)
    if (impl(at, tz) !== want) return `${at} 在 ${tz}：交出 ${impl(at, tz)}，應該是 ${want}`
  }
  return undefined
}

/**
 * 收下的寫法和交給 Date 再寫回來一字不差的寫法相同：幾個年份的每一個月與日配上幾種時間，亂數的時間與改掉、少掉一個字的。
 * @param impl 要檢查的寫法的判斷
 * @returns 第一個反例，每一個寫法都成立時是沒有
 */
function writingCounterexample(impl: Writing): string | undefined {
  const random = randomOf(11)
  const two = (n: number): string => String(n).padStart(2, '0')
  const day = (s: unknown): boolean =>
    typeof s === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) &&
    new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s
  const instant = (s: unknown): boolean =>
    typeof s === 'string' &&
    /^\d{4}-/.test(s) &&
    !Number.isNaN(Date.parse(s)) &&
    new Date(s).toISOString() === s
  const differs = (s: unknown): string | undefined =>
    impl.isDayText(s) !== day(s) || impl.isInstantText(s) !== instant(s)
      ? `${JSON.stringify(s)}：日期 ${impl.isDayText(s)}、時間 ${impl.isInstantText(s)}`
      : undefined

  // 幾個年份的每一個月、日由 0 到 32，配上幾種時間的寫法
  const times = ['', 'T00:00:00.000Z', 'T23:59:59.999Z', 'T24:00:00.000Z', 'T12:60:00.000Z']
  times.push('T12:00:60.000Z', 'T12:00:00Z', 'T12:00:00.000+08:00')
  for (const y of [0, 4, 99, 100, 400, 1900, 2000, 2023, 2024, 2026, 2100, 9999])
    for (let m = 0; m <= 13; m++)
      for (let d = 0; d <= 32; d++)
        for (const t of times) {
          const found = differs(`${String(y).padStart(4, '0')}-${two(m)}-${two(d)}${t}`)
          if (found) return found
        }

  // 亂數產生的時間，與改掉一個字、少一個字的
  const chars = [...'0123456789-T:.Z +']
  for (let i = 0; i < 40_000; i++) {
    const at = new Date(
      Date.UTC(
        intBetween(random, 0, 9999),
        intBetween(random, 0, 11),
        intBetween(random, 1, 28),
        intBetween(random, 0, 23),
        intBetween(random, 0, 59),
        intBetween(random, 0, 59),
        intBetween(random, 0, 999),
      ),
    ).toISOString()
    const k = intBetween(random, 0, at.length - 1)
    const changed = at.slice(0, k) + pick(random, chars) + at.slice(k + 1)
    for (const s of [
      at,
      at.slice(0, 10),
      changed,
      at.slice(0, k) + at.slice(k + 1),
      changed.slice(0, 10),
    ]) {
      const found = differs(s)
      if (found) return found
    }
  }

  // 其他的值
  for (const s of [
    undefined,
    null,
    0,
    20261207,
    '',
    {},
    [],
    ' 2026-12-07',
    '2026-12-07 ',
    '+002026-12-07T03:00:00.000Z',
  ]) {
    const found = differs(s)
    if (found) return found
  }
  return undefined
}

/**
 * 同一個時刻的世界時間只有一種寫法，字的順序和時間的順序相同。
 * @param impl 要檢查的世界時間的寫法的判斷
 * @returns 第一個反例，每一對時間都成立時是沒有
 */
function instantCounterexample(impl: typeof isInstantText): string | undefined {
  const random = randomOf(71)
  for (let run = 0; run < 100_000; run++) {
    const a = intBetween(random, YEAR_ZERO, YEAR_LAST)
    const b = intBetween(random, YEAR_ZERO, YEAR_LAST)
    const textA = new Date(a).toISOString()
    const textB = new Date(b).toISOString()
    if (!impl(textA)) return `${textA} 不收`
    if (a < b !== textA < textB) return `${textA} 與 ${textB}：時間的先後和字的順序不同`

    // 同一個時刻的別種寫法
    const others = [
      textA.replace('Z', '+00:00'),
      textA.replace('.', ','),
      `${textA.slice(0, 19)}Z`,
      textA.toLowerCase(),
      textA.replace('T', ' '),
      `+00${textA}`,
      new Date(a).toUTCString(),
    ]
    const other = others.find((x) => impl(x))
    if (other !== undefined) return `${textA} 的另一種寫法 ${other} 也收`
  }
  return ['+010000-01-01T00:00:00.000Z', '-000001-12-31T23:59:59.999Z'].find((x) => impl(x))
}

describe('date.ts', () => {
  describe('dayNumber', () => {
    it('1970-01-01 → 0', () => {
      expect(dayNumber('1970-01-01')).toBe(0)
    })

    it('一個日期 → 由 1970-01-01 起第幾天', () => {
      expect(dayNumber('2026-12-07')).toBe(20794)
    })

    it('只寫到月 → 那個月的 1 號', () => {
      expect(dayNumber('2026-12')).toBe(dayNumber('2026-12-01'))
    })

    it('讀不出年月 → NaN', () => {
      expect(dayNumber('abc')).toBeNaN()
    })
  })

  describe('dayOf', () => {
    for (const d of examples.examples.days)
      it(`${d.at} → 每一個時區當地的日和例子畫的相同`, () => {
        expect(dayOf(d.at, 'Asia/Taipei')).toBe(d['Asia/Taipei'])
        expect(dayOf(d.at, 'Asia/Tokyo')).toBe(d['Asia/Tokyo'])
        expect(dayOf(d.at, 'America/Los_Angeles')).toBe(d['America/Los_Angeles'])
      })

    it('隨機的時間與每一個時區 → 那一刻加上時差之後的日期', () => {
      expect(localDayCounterexample(dayOf)).toBeUndefined()
    })

    it('不看時區 → 找得到反例', () => {
      expect(localDayCounterexample((at) => at.slice(0, 10))).toBeDefined()
    })

    it('時差的正負寫反 → 找得到反例', () => {
      const backward: typeof dayOf = (at, tz) =>
        new Date(Date.parse(at) - offsetOf(Date.parse(at), tz) * 1000).toISOString().slice(0, 10)
      expect(localDayCounterexample(backward)).toBeDefined()
    })

    it('時鐘往回調整的那一刻 → 當地的日往前一天', () => {
      expect(dayOf('1990-10-28T03:00:59.999Z', 'America/Goose_Bay')).toBe('1990-10-28')
      expect(dayOf('1990-10-28T03:01:00.000Z', 'America/Goose_Bay')).toBe('1990-10-27')
    })

    it('時鐘往前調整一整天的那一刻 → 當地的日跳過一天', () => {
      expect(dayOf('2011-12-30T09:59:59.999Z', 'Pacific/Apia')).toBe('2011-12-29')
      expect(dayOf('2011-12-30T10:00:00.000Z', 'Pacific/Apia')).toBe('2011-12-31')
    })
  })

  describe('clockOf', () => {
    it('世界時間 → 當地的時與分，二十四小時制', () => {
      expect([
        clockOf('2026-12-07T06:30:00.000Z', 'Asia/Taipei'),
        clockOf('2026-12-07T16:05:00.000Z', 'America/Los_Angeles'),
      ]).toEqual(['14:30', '08:05'])
    })
  })

  describe('localOf', () => {
    it('世界時間 → 當地的日與時刻', () => {
      expect(localOf('2026-12-06T16:30:00.000Z', 'Asia/Taipei')).toEqual({
        day: '2026-12-07',
        time: '00:30',
      })
    })
  })

  describe('startOf', () => {
    it('沒有日光節約的時區 → 當地 00:00 的世界時間', () => {
      expect(startOf('2026-12-07', 'Asia/Taipei')).toBe('2026-12-06T16:00:00.000Z')
    })

    it('那一天沒有 00:00 → 當地那一天最早的一刻', () => {
      expect(startOf('2026-09-06', 'America/Santiago')).toBe('2026-09-06T04:00:00.000Z')
    })

    it('那一天的 00:00 出現兩次 → 早的那一次', () => {
      expect(startOf('2026-11-01', 'America/Havana')).toBe('2026-11-01T04:00:00.000Z')
    })

    it('隨機的日與時區 → 那一刻是那一天，前一秒是前一天', () => {
      const random = randomOf(7)
      for (let run = 0; run < 2000; run++) {
        const tz = pick(random, ZONES)
        const day = dayText(intBetween(random, dayNumber('1990-01-01'), dayNumber('2040-01-01')))
        const at = startOf(day, tz)
        expect(dayOf(at, tz)).toBe(day)
        expect(dayOf(new Date(Date.parse(at) - 1000).toISOString(), tz) < day).toBe(true)
      }
    })
  })

  describe('instantOf', () => {
    it('當地的日與時刻 → 世界時間，換回當地相同', () => {
      expect(instantOf('2026-12-07', '09:30', 'Asia/Taipei')).toBe('2026-12-07T01:30:00.000Z')
      expect(localOf(instantOf('2026-12-07', '09:30', 'Asia/Taipei'), 'Asia/Taipei')).toEqual({
        day: '2026-12-07',
        time: '09:30',
      })
    })

    it('洛杉磯日光節約的開始與結束、倫敦的開始那一天選的鐘點 → 換成世界時間再換回來相同', () => {
      const cases: Array<[string, string, string]> = [
        ['2026-03-08', '14:30', 'America/Los_Angeles'],
        ['2026-11-01', '14:30', 'America/Los_Angeles'],
        ['2026-03-29', '10:00', 'Europe/London'],
      ]
      expect(
        cases.map(([d, t, tz]) => [instantOf(d, t, tz), localOf(instantOf(d, t, tz), tz).time]),
      ).toEqual([
        ['2026-03-08T21:30:00.000Z', '14:30'],
        ['2026-11-01T22:30:00.000Z', '14:30'],
        ['2026-03-29T09:00:00.000Z', '10:00'],
      ])
    })
  })

  describe('dayText', () => {
    it('第幾天 → YYYY-MM-DD', () => {
      expect(dayText(0)).toBe('1970-01-01')
      expect(dayText(20794)).toBe('2026-12-07')
      expect(dayText(-1)).toBe('1969-12-31')
    })

    it('西元 1000 到 9999 年的每一天 → 讀回來是同一天', () => {
      const failed: number[] = []
      for (let n = dayNumber('1000-01-01'); n <= dayNumber('9999-12-31'); n++)
        if (dayNumber(dayText(n)) !== n) failed.push(n)
      expect(failed).toEqual([])
    })

    it('NaN → 寫成它自己的字', () => {
      expect(dayText(Number.NaN)).toBe('NaN')
    })
  })

  describe('addUnit', () => {
    it('日與週 → 加那麼多天', () => {
      expect(dayText(addUnit(dayNumber('2026-12-07'), 3, 'day'))).toBe('2026-12-10')
      expect(dayText(addUnit(dayNumber('2026-12-07'), -2, 'week'))).toBe('2026-11-23')
    })

    it('加到沒有那一天的月 → 那個月的最後一天', () => {
      expect(dayText(addUnit(dayNumber('2026-01-31'), 1, 'month'))).toBe('2026-02-28')
      expect(dayText(addUnit(dayNumber('2024-02-29'), 1, 'year'))).toBe('2025-02-28')
    })

    it('往前跨年的月 → 前一年的那個月', () => {
      expect(dayText(addUnit(dayNumber('2026-01-15'), -1, 'month'))).toBe('2025-12-15')
      expect(dayText(addUnit(dayNumber('2026-03-31'), -13, 'month'))).toBe('2025-02-28')
    })
  })

  describe('bucketStart', () => {
    it('週 → 由帳本的一週的開始算起', () => {
      const wednesday = dayNumber('2026-12-09')
      expect(dayText(bucketStart(wednesday, 'week'))).toBe('2026-12-07')
      expect(dayText(bucketStart(wednesday, 'week', 'SU'))).toBe('2026-12-06')
      expect(dayText(bucketStart(wednesday, 'week', 'WE'))).toBe('2026-12-09')
    })

    it('日、月與年 → 那一天、1 號與 1 月 1 號', () => {
      const day = dayNumber('2026-12-09')
      expect(bucketStart(day, 'day')).toBe(day)
      expect(dayText(bucketStart(day, 'month'))).toBe('2026-12-01')
      expect(dayText(bucketStart(day, 'year'))).toBe('2026-01-01')
    })
  })

  describe('isDayText', () => {
    it('存在的日期 → 合格', () => {
      expect(isDayText('2024-02-29')).toBe(true)
    })

    it('那個月沒有那一天、月日少一位或數字 → 不合格', () => {
      expect(isDayText('2026-02-29')).toBe(false)
      expect(isDayText('2026-2-1')).toBe(false)
      expect(isDayText(20261207)).toBe(false)
    })

    it('幾個年份的每一個月與日、亂數的時間與改掉一個字的 → 收下的和 Date 寫回來一字不差的相同', () => {
      expect(writingCounterexample({ isDayText, isInstantText })).toBeUndefined()
    })

    it('每一個月都當成 31 天 → 找得到反例', () => {
      const loose: typeof isDayText = (s): s is string =>
        typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s)
      expect(writingCounterexample({ isDayText: loose, isInstantText })).toBeDefined()
    })
  })

  describe('isInstantText', () => {
    it('toISOString 寫出來的 → 合格', () => {
      expect(isInstantText('2026-10-07T16:30:00.000Z')).toBe(true)
    })

    it('別的時區、沒有毫秒或時分秒超出範圍 → 不合格', () => {
      expect(isInstantText('2026-10-07T16:30:00.000+08:00')).toBe(false)
      expect(isInstantText('2026-10-07T16:30:00Z')).toBe(false)
      expect(isInstantText('2026-10-07T24:00:00.000Z')).toBe(false)
    })

    it('時間不看時分秒的範圍 → 找得到反例', () => {
      const loose: typeof isInstantText = (s): s is string =>
        typeof s === 'string' &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s) &&
        isDayText(s.slice(0, 10))
      expect(writingCounterexample({ isDayText, isInstantText: loose })).toBeDefined()
    })

    it('例子裡的每一個時間 → 都是 toISOString 的寫法', () => {
      const all = [
        ...examples.examples.cases.map((c) => c.entry.at),
        ...examples.examples.order.entries.map((e) => e.at),
        ...examples.examples.days.map((d) => d.at),
      ]
      expect(all.filter((at) => !isInstantText(at) || new Date(at).toISOString() !== at)).toEqual(
        [],
      )
      expect([...all].sort()).toEqual([...all].sort((a, b) => Date.parse(a) - Date.parse(b)))
    })

    it('西元 0 年到 9999 年的隨機時間 → 只收一種寫法，字的順序和時間的順序相同', () => {
      expect(instantCounterexample(isInstantText)).toBeUndefined()
    })

    it('只看解析得過 → 找得到反例', () => {
      expect(
        instantCounterexample(
          (s): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s)),
        ),
      ).toBeDefined()
    })
  })

  describe('rruleDays', () => {
    it('每個月 1 號 → 那一段裡的每一個 1 號', () => {
      const days = rruleDays(
        '2026-01-01',
        'FREQ=MONTHLY;BYMONTHDAY=1',
        dayNumber('2026-01-01'),
        dayNumber('2026-04-01'),
      )
      expect(days.map(dayText)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01'])
    })

    it('展開過更遠的之後再問近的 → 前面那一段', () => {
      const days = rruleDays(
        '2026-01-01',
        'FREQ=MONTHLY;BYMONTHDAY=1',
        dayNumber('2026-01-01'),
        dayNumber('2026-02-15'),
      )
      expect(days.map(dayText)).toEqual(['2026-01-01', '2026-02-01'])
    })

    it('隔週 → 由開始的那一天起每兩週', () => {
      const days = rruleDays(
        '2026-10-05',
        'FREQ=WEEKLY;INTERVAL=2',
        dayNumber('2026-10-01'),
        dayNumber('2026-11-10'),
      )
      expect(days.map(dayText)).toEqual(['2026-10-05', '2026-10-19', '2026-11-02'])
    })
  })

  describe('rruleParses', () => {
    it('RRULE 的寫法 → 解析得過', () => {
      expect(rruleParses('FREQ=MONTHLY;BYHOUR=1')).toBe(true)
    })

    it('小寫、未知的鍵、空字串或數字 → 解析不過', () => {
      expect(rruleParses('freq=monthly')).toBe(false)
      expect(rruleParses('FREQ=MONTHLY;FOO=1')).toBe(false)
      expect(rruleParses('')).toBe(false)
      expect(rruleParses(1)).toBe(false)
    })
  })

  describe('rruleOk', () => {
    it('以日、週、月、年為單位 → 合格', () => {
      for (const freq of ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'])
        expect(rruleOk(`FREQ=${freq}`)).toBe(true)
    })

    it('以時為單位或指定時分秒 → 不合格', () => {
      expect(rruleOk('FREQ=HOURLY')).toBe(false)
      expect(rruleOk('FREQ=MONTHLY;BYHOUR=1')).toBe(false)
    })
  })
})
