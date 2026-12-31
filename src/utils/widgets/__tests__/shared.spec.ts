/** shared.ts 的測試：環境只算一次、照問到的 K 棒的求值、金額、比例與換不了的字、樣子與名稱、日子與期間的字、歸帳的日子、價格與定價的字、週期的分解、組合與寫成字、算式 */

import { describe, expect, it } from 'vitest'

import { ACME_BARS, lensLedger } from '@/__fixtures__/smallLedger'
import { cycleDays, widgetEnv } from '@/__fixtures__/widgetEnv'
import { dayNumber } from '@/utils/ledger/date'

import {
  amountOf,
  barsEvaluator,
  bookedDay,
  cellsText,
  countDecimals,
  countOf,
  cycleFrom,
  cycleParts,
  cycleRule,
  cycleText,
  daysOf,
  dotted,
  envOf,
  faceOf,
  failName,
  failOf,
  fullDay,
  kindName,
  lensName,
  levelName,
  lookOf,
  marketName,
  marketOptions,
  mergeKey,
  moneyText,
  monthEnd,
  monthName,
  monthPlus,
  monthSpan,
  nameOf,
  newestFirst,
  ownFace,
  pathName,
  pathOf,
  percentText,
  priceDecimals,
  pricingText,
  rangeText,
  reasonOf,
  roundTo,
  rowName,
  shiftsOf,
  shortDay,
  spanText,
  typedValue,
  unitFace,
  valueOf,
  weekdayName,
  weekKeyOf,
  weekStartOf,
} from '../shared'

/** 宣告了一個市場的自訂資料源 */
const DECLARING = {
  key: 'hoya:a.example',
  markets: [{ key: 'jp', name: '東京證券交易所', symbol: '[0-9]{4}' }],
  on: true,
  rank: 9,
  url: 'https://a.example',
}

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

describe('shared.ts', () => {
  describe('envOf', () => {
    it('同一本帳本、同一份狀態與同一天 → 交回同一個環境；世界與全部的鏡頭都算好', () => {
      const state = {}
      const options = { now: ENV.now, today: ENV.today, tz: ENV.tz }
      const one = envOf(LEDGER, options, state, ENV.say, 'zh-TW')
      expect(envOf(LEDGER, options, state, ENV.say, 'zh-TW')).toBe(one)
      expect(one.all.length).toBeGreaterThan(0)
      expect(one.world).toBeDefined()
    })

    it('正在問價格 → 另一個環境，求值與世界沿用算好的那一份；同樣的設定交回同一個', () => {
      const state = {}
      const options = { now: ENV.now, today: ENV.today, tz: ENV.tz }
      const calm = envOf(LEDGER, options, state, ENV.say, 'zh-TW')
      const asking = envOf(LEDGER, { ...options, asking: true }, state, ENV.say, 'zh-TW')
      expect([calm.asking, asking.asking, asking.evaluator === calm.evaluator]).toEqual([
        false,
        true,
        true,
      ])
      expect(envOf(LEDGER, { ...options, asking: true }, state, ENV.say, 'zh-TW')).toBe(asking)
    })

    it('同一天裡現在換了 → 環境的現在照新的，求值與世界沿用算好的那一份；同樣的現在交回同一個', () => {
      const state = {}
      const options = { now: ENV.now, today: ENV.today, tz: ENV.tz }
      const later = `${ENV.today}T23:00:00.000Z`
      const first = envOf(LEDGER, options, state, ENV.say, 'zh-TW')
      const moved = envOf(LEDGER, { ...options, now: later }, state, ENV.say, 'zh-TW')
      expect([moved.now, moved.evaluator === first.evaluator, moved.world === first.world]).toEqual(
        [later, true, true],
      )
      expect(envOf(LEDGER, { ...options, now: later }, state, ENV.say, 'zh-TW')).toBe(moved)
    })
  })

  describe('barsEvaluator', () => {
    it('問到的 ACME 日 K → 日 K 照原樣、週 K 一週一根；同一份 K 棒、同一個單位與長度建一次', () => {
      const weekly = barsEvaluator(ENV, 'ACME', ACME_BARS, 'week')
      const closes = (seen: typeof weekly): number[] =>
        seen.resultOf(seen.lensById('@ind_bars'), { unit: 'ACME' }).rows[0]?.columns.c ?? []
      expect([
        barsEvaluator(ENV, 'ACME', ACME_BARS, 'week') === weekly,
        barsEvaluator(ENV, 'ACME', [...ACME_BARS], 'week') === weekly,
        closes(barsEvaluator(ENV, 'ACME', ACME_BARS, 'day')).length,
        closes(weekly),
      ]).toEqual([true, false, 40, [105, 112, 114, 116, 122, 128]])
    })

    it('問到的是 ACME 的 K 棒 → 別的單位讀不到 K 棒，價格照環境的市場', () => {
      const seen = barsEvaluator(ENV, 'ACME', ACME_BARS, 'day')
      expect([
        seen.resultOf(seen.lensById('@ind_bars'), { unit: 'USD' }).rows[0]?.columns.c ?? [],
        seen.resultOf(seen.lensById('@netWorth')).value ===
          ENV.evaluator.resultOf(ENV.evaluator.lensById('@netWorth')).value,
      ]).toEqual([[], true])
    })
  })

  describe('moneyText', () => {
    it('金額 → 千分位的字，前後包著隔離符號', () => {
      expect(moneyText(ENV, -1234.5, 2)).toBe('⁨-1,234.50⁩')
    })
  })

  describe('percentText', () => {
    it('比例 → 四捨五入到整數的百分比', () => {
      expect([percentText(ENV, 0.456), percentText(ENV, 1), percentText(ENV, 0)]).toEqual([
        '46%',
        '100%',
        '0%',
      ])
    })
  })

  describe('cellsText', () => {
    it('格數 → 照小數位數寫出幾格', () => {
      expect([cellsText(ENV, 12), cellsText(ENV, 3.456, 1)]).toEqual(['12 格', '3.5 格'])
    })
  })

  describe('countDecimals', () => {
    it('整數 → 不寫小數；其餘 → 兩位', () => {
      expect([countDecimals(3), countDecimals(0), countDecimals(2.5)]).toEqual([0, 0, 2])
    })
  })

  describe('countOf', () => {
    it('整數 → 千分位不帶小數；其餘 → 兩位小數', () => {
      expect([countOf(ENV, 1234), countOf(ENV, 2.5), countOf(ENV, 1.234)]).toEqual([
        '1,234',
        '2.50',
        '1.23',
      ])
    })
  })

  describe('failName', () => {
    it('正在問價格 → 正在詢問價格；其餘 → 無法換算', () => {
      expect([failName({ ...ENV, asking: true }), failName(ENV)]).toEqual([
        '正在詢問價格',
        '無法換算',
      ])
    })
  })

  describe('failOf', () => {
    it('換不了的單位 → 錯誤的名稱與每一個單位一句提示；沒有換不了的 → 沒有', () => {
      expect(failOf(ENV, [['ZZZ', 2]], 'TWD')).toEqual({
        name: '無法換算',
        tip: ['2 筆 ZZZ 換不到 TWD'],
      })
      expect(failOf(ENV, [], 'TWD')).toBeUndefined()
    })
  })

  describe('levelName', () => {
    it('燈號的等級 → 名稱；沒有等級 → 沒有', () => {
      expect([levelName(ENV, 'critical'), levelName(ENV, 'neutral')]).toEqual(['危急', undefined])
    })
  })

  describe('kindName', () => {
    it('交易的種類 → 名稱', () => {
      expect(kindName(ENV, 'regroup')).toBe('重新歸類')
    })
  })

  describe('lensName', () => {
    it('內建的鏡頭 → 名稱照語系換成字；帳本裡的鏡頭 → 原樣', () => {
      expect(lensName(ENV, ENV.evaluator.lensById('@netWorth'))).toBe('淨值')
      expect(lensName(ENV, { id: 'x', in: 'TWD', name: '自己的鏡頭', take: 'count()' })).toBe(
        '自己的鏡頭',
      )
    })
  })

  describe('marketName', () => {
    it('內建的市場 → 名稱照語系；啟用的資料源宣告的 → 它寫的名稱；其餘的市場 → 市場的鍵', () => {
      const env = widgetEnv({ ...lensLedger(), sources: [DECLARING] })
      expect([
        marketName(ENV, 'us'),
        marketName(ENV, 'fiat'),
        marketName(env, 'jp'),
        marketName(ENV, 'moon'),
      ]).toEqual(['美國股市', '法定貨幣', '東京證券交易所', 'moon'])
    })
  })

  describe('marketOptions', () => {
    it('啟用與停用的自訂資料源 → 內建的市場加上啟用的宣告的，名稱與說明照語系', () => {
      const on = widgetEnv({ ...lensLedger(), sources: [DECLARING] })
      const off = widgetEnv({ ...lensLedger(), sources: [{ ...DECLARING, on: false }] })
      expect([
        marketOptions(on).map((m) => m.key),
        marketOptions(on).at(-1),
        marketOptions(off).map((m) => m.key),
      ]).toEqual([
        ['crypto', 'fiat', 'tw', 'us', 'jp'],
        { hint: '符合 [0-9]{4} 的寫法', key: 'jp', name: '東京證券交易所' },
        ['crypto', 'fiat', 'tw', 'us'],
      ])
    })
  })

  describe('dotted', () => {
    it('幾段字 → 以間隔號接起來，空的略過', () => {
      expect(dotted(ENV, ['甲', undefined, '', '乙'])).toBe('甲・乙')
    })
  })

  describe('weekdayName', () => {
    it('星期幾的鍵 → 照語系的短名稱與一個字；讀不懂的鍵 → 原樣', () => {
      expect([
        weekdayName(ENV, 'MO', 'short'),
        weekdayName(ENV, 'TH', 'narrow'),
        weekdayName(ENV, 'XX', 'short'),
      ]).toEqual(['週一', '四', 'XX'])
    })
  })

  describe('lookOf', () => {
    it('存下來的徽章 → 零件的屬性與主色；主體寫錯時沒有主體', () => {
      expect(lookOf({ base: 'hex', hue: 'teal', main: 'ph:bank' })).toEqual({
        badge: { base: 'hex', main: 'ph:bank', secondary: undefined, trim: undefined },
        hue: 'teal',
      })
      expect(lookOf({ hue: 'teal', main: 'bank' }).badge.main).toBeUndefined()
    })
  })

  describe('unitFace', () => {
    it('法幣 → 幣別的符號；股市 → 走勢，指數 → 長條；其餘 → 代號的第一個字', () => {
      expect(unitFace({ code: 'USD', decimals: 2, market: 'fiat', name: '美元' }, 'zh-TW')).toEqual(
        {
          badge: { name: '$' },
          hue: 'sky',
        },
      )
      expect(
        unitFace({ code: 'ACME', decimals: 2, market: 'us', name: 'ACME' }, 'zh-TW').badge.main,
      ).toBe('ph:chart-line-up')
      expect(
        unitFace({ code: 'SPX', decimals: 2, market: 'us', name: '標普', symbol: '^GSPC' }, 'zh-TW')
          .badge.main,
      ).toBe('ph:chart-bar')
      expect(unitFace({ code: 'PT', decimals: 0, name: '點數' }, 'zh-TW')).toEqual({
        badge: { name: 'PT' },
        hue: 'ink',
      })
    })
  })

  describe('faceOf', () => {
    it('沒有徽章的科目 → 名稱的第一個字、中性的顏色', () => {
      expect(faceOf(ENV.book, 'food').hue).toBeDefined()
      expect(faceOf(ENV.book, 'no-such').badge.name).toBe('no-such')
    })
  })

  describe('ownFace', () => {
    it('沒有徽章的規則或鏡頭 → 名稱的第一個字', () => {
      expect(ownFace({ name: '房租' })).toEqual({ badge: { name: '房租' }, hue: 'ink' })
    })
  })

  describe('nameOf', () => {
    it('帳本裡的科目 → 名稱；沒有的 → 識別', () => {
      expect([nameOf(ENV.book, 'food'), nameOf(ENV.book, 'no-such')]).toEqual(['餐飲', 'no-such'])
    })
  })

  describe('rowName', () => {
    it('分組的每一個鍵 → 科目寫名稱，其餘寫原樣，以 / 相接', () => {
      expect([rowName(ENV.book, 'food'), rowName(ENV.book, 'food|TWD')]).toEqual([
        '餐飲',
        '餐飲 / TWD',
      ])
    })
  })

  describe('pathOf', () => {
    it('科目 → 由最上層到上一層的名稱；最上層的科目 → 空的', () => {
      expect([pathOf(ENV.book, 'food'), pathOf(ENV.book, 'expense')]).toEqual(['支出', ''])
    })
  })

  describe('pathName', () => {
    it('在類別底下的科目 → 類別 - 名稱；類別自己 → 名稱', () => {
      const name = pathName(ENV.book, 'food')
      expect(name.endsWith('餐飲')).toBe(true)
    })
  })

  describe('reasonOf', () => {
    it('流出與流入的明細 → 到的那一端與從的那一端；轉移、重新歸類與還沒選齊兩端的 → 沒有', () => {
      const lines = [
        { from: 'bankA', to: 'food' },
        { from: 'salary', to: 'bankA' },
        { from: 'bankA', to: 'cardX' },
        { from: 'food', to: 'fun' },
        { from: 'salary' },
      ]
      expect(lines.map((line) => reasonOf(ENV.book, line) ?? null)).toEqual([
        'food',
        'salary',
        null,
        null,
        null,
      ])
    })
  })

  describe('shortDay', () => {
    it('同一年 → 月/日；不同年 → 年/月/日', () => {
      expect([shortDay('2026-12-07', '2026-01-01'), shortDay('2027-01-01', '2026-12-07')]).toEqual([
        '12/07',
        '2027/01/01',
      ])
    })
  })

  describe('fullDay', () => {
    it('日 → 年/月/日', () => {
      expect(fullDay('2026-12-07')).toBe('2026/12/07')
    })
  })

  describe('rangeText', () => {
    it('同一年 → 訖只寫月與日；跨年 → 訖也寫年份', () => {
      expect([
        rangeText('2026-11-25', '2026-12-24'),
        rangeText('2026-12-16', '2027-01-15'),
      ]).toEqual(['2026/11/25 - 12/24', '2026/12/16 - 2027/01/15'])
    })
  })

  describe('monthPlus', () => {
    it('跨年的加減 → 年與月一起換', () => {
      expect([monthPlus('2026-12', 1), monthPlus('2026-01', -1)]).toEqual(['2027-01', '2025-12'])
    })
  })

  describe('monthEnd', () => {
    it('一個月 → 那一個月的最後一天，閏年的二月是 29 號', () => {
      expect([monthEnd('2026-12'), monthEnd('2028-02')]).toEqual(['2026-12-31', '2028-02-29'])
    })
  })

  describe('monthSpan', () => {
    it('一個月 → 那一個月的第一天到最後一天', () => {
      expect(monthSpan('2026-12')).toEqual({ since: '2026-12-01', until: '2026-12-31' })
    })
  })

  describe('monthName', () => {
    it('一個月 → 年與月的名稱', () => {
      expect(monthName(ENV, '2026-12')).toBe('2026 年 12 月')
    })
  })

  describe('spanText', () => {
    it('整個月 → 年與月；一天 → 那一天；其餘 → 起訖，跨年的訖寫出年份', () => {
      expect(
        [
          ['2026-12-01', '2026-12-31'],
          ['2026-12-07', '2026-12-07'],
          ['2026-11-25', '2026-12-24'],
          ['2026-12-16', '2027-01-15'],
        ].map(([a = '', b = '']) => spanText({ since: dayNumber(a), until: dayNumber(b) })),
      ).toEqual(['2026/12', '2026/12/07', '2026/11/25 - 12/24', '2026/12/16 - 2027/01/15'])
    })
  })

  describe('mergeKey', () => {
    it('標籤的順序不同 → 同一個鍵；標籤不同 → 不同的鍵', () => {
      const line = { amount: 1, from: 'bankA', tags: ['a', 'b'], to: 'food', unit: 'USD' }
      expect(mergeKey(line)).toBe(mergeKey({ ...line, tags: ['b', 'a'] }))
      expect(mergeKey(line)).not.toBe(mergeKey({ ...line, tags: ['c'] }))
    })
  })

  describe('bookedDay', () => {
    it('兩端都是帳戶、填了歸帳的日期 → 發生的那一天；有來去的理由 → 歸帳的日期', () => {
      const base = { amount: 1000, from: 'bankA', on: '2026-12-20', unit: 'TWD' }
      expect(bookedDay({ ...base, to: 'cashTWD' }, '2026-12-03', ENV.book)).toBe('2026-12-03')
      expect(bookedDay({ ...base, to: 'food' }, '2026-12-03', ENV.book)).toBe('2026-12-20')
    })
  })

  describe('daysOf', () => {
    it('兩端都是帳戶的明細填了歸帳的日期 → 只出現在發生的那一天', () => {
      const entry = {
        at: '2026-12-03T02:00:00Z',
        id: 'x',
        note: '',
        lines: [{ amount: 1000, from: 'bankA', on: '2026-12-20', to: 'cashTWD', unit: 'TWD' }],
      }
      expect(daysOf(entry, ENV.tz, ENV.book)).toEqual(['2026-12-03'])
    })

    it('分攤的交易 → 發生的那一天與每一個歸帳的那一天，不重複', () => {
      const entry = LEDGER.entries.find((e) => e.id === 'e2')
      if (!entry) throw new Error('no e2')
      expect(daysOf(entry, ENV.tz, ENV.book).length).toBe(12)
    })
  })

  describe('newestFirst', () => {
    it('照時刻排序 → 晚的在前，同一刻的不動', () => {
      const list = [{ at: '2026-12-01T01:00:00.000Z' }, { at: '2026-12-07T01:00:00.000Z' }]
      expect([
        [...list].sort(newestFirst).map((x) => x.at.slice(8, 10)),
        newestFirst({ at: 'a' }, { at: 'a' }),
      ]).toEqual([['07', '01'], 0])
    })
  })

  describe('amountOf', () => {
    it('單位和歸帳的單位相同 → 沒有單位；不同 → 寫出單位與那個單位的小數位數', () => {
      expect(amountOf(-150, 'TWD', ENV.book, 'TWD')).toEqual({ decimals: 0, value: -150 })
      expect(amountOf(10, 'USD', ENV.book, 'TWD', { kind: 'transfer' })).toEqual({
        decimals: 2,
        kind: 'transfer',
        unit: 'USD',
        value: 10,
      })
    })
  })

  describe('roundTo', () => {
    it('數值 → 四捨五入到那個單位的小數位數', () => {
      expect([roundTo(1.005, 'USD', ENV.book), roundTo(12.6, 'TWD', ENV.book)]).toEqual([1.01, 13])
    })
  })

  describe('priceDecimals', () => {
    it('價格小於 1 → 至少四位，其餘至少兩位，單位自己的位數更多時照單位', () => {
      expect([
        priceDecimals(ENV.book, 'TWD', 0.5),
        priceDecimals(ENV.book, 'TWD', 12),
        priceDecimals(ENV.book, 'USD', 12),
      ]).toEqual([4, 2, 2])
    })
  })

  describe('pricingText', () => {
    it('有定價的日 → 寫從哪一天起；沒有日 → 定價', () => {
      expect([
        pricingText(ENV, '2026-12-01'),
        pricingText(ENV, null),
        pricingText(ENV, undefined),
      ]).toEqual(['12/01 起的定價', '定價', '定價'])
    })
  })

  describe('weekKeyOf', () => {
    it('一天 → 那一天是星期幾的鍵', () => {
      expect(weekKeyOf('2026-12-07')).toBe('MO')
    })
  })

  describe('weekStartOf', () => {
    it('星期日 → 0；星期一 → 1；讀不懂的 → 0', () => {
      expect([weekStartOf('SU'), weekStartOf('MO'), weekStartOf('XX')]).toEqual([0, 1, 0])
    })
  })

  describe('shiftsOf', () => {
    it('幾號 → 月底與 3 號以後能提前，1 到 26 號能延後', () => {
      expect([shiftsOf('-1'), shiftsOf('2'), shiftsOf('27')]).toEqual([
        { after: false, before: true },
        { after: true, before: false },
        { after: false, before: true },
      ])
    })
  })

  describe('cycleParts', () => {
    it('每月 31 號遇週末提前 → 讀回幾號與提前；組回去是同一句', () => {
      const rule = 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=26,27,28,29,30,31;BYSETPOS=-1'
      const parts = cycleParts(rule)
      expect([parts.freq, parts.monthday, parts.weekend]).toEqual(['MONTHLY', '31', 'before'])
      expect(cycleRule(parts)).toBe(rule)
    })

    it('讀不回幾號 → 原樣留著並標上 strict；讀不懂的段留在 rest；沒有週期 → none', () => {
      const parts = cycleParts('FREQ=MONTHLY;BYMONTHDAY=5,6;COUNT=3')
      expect([parts.monthday, parts.strict, parts.rest]).toEqual(['5,6', true, { COUNT: '3' }])
      expect(cycleParts(undefined).freq).toBe('none')
    })
  })

  describe('cycleRule', () => {
    it('沒有週期 → 沒有；每週選了星期幾 → 照星期一開始的順序', () => {
      const none = cycleParts(undefined)
      expect(cycleRule(none)).toBeUndefined()
      expect(cycleRule({ ...none, byday: ['FR', 'MO'], freq: 'WEEKLY' })).toBe(
        'FREQ=WEEKLY;BYDAY=MO,FR',
      )
    })
  })

  describe('cycleFrom', () => {
    it('從一天算起 → 每週照開始的那一天，每月照幾號，每年照幾月幾號；那個月沒有那一天時取月底', () => {
      expect([
        cycleFrom('WEEKLY', '2026-01-05'),
        cycleFrom('MONTHLY', '2026-01-05'),
        cycleFrom('YEARLY', '2023-05-01'),
        cycleFrom('MONTHLY', '2026-01-31'),
        cycleFrom('YEARLY', '2024-02-29'),
      ]).toEqual([
        'FREQ=WEEKLY',
        'FREQ=MONTHLY;BYMONTHDAY=5',
        'FREQ=YEARLY;BYMONTH=5;BYMONTHDAY=1',
        'FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1',
        'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1',
      ])
    })
  })

  describe('cycleText', () => {
    it('每一種週期 → 頻率、幾月、幾號與星期幾；沒有週期 → 沒有', () => {
      expect(
        [
          'FREQ=MONTHLY;BYMONTHDAY=20',
          'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO',
          'FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=15',
          'FREQ=MONTHLY;BYMONTHDAY=-1',
          'FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=5',
          'FREQ=DAILY;INTERVAL=3',
          'FREQ=WEEKLY;BYDAY=MO,TH',
          undefined,
        ].map((r) => cycleText(ENV, r)),
      ).toEqual([
        '每月 20 日',
        '每 2 週 週一',
        '每 2 個月 15 日',
        '每月 月底',
        '每年 3 月 5 日',
        '每 3 天',
        '每週 週一、週四',
        undefined,
      ])
    })

    it('照 RRULE 寫的 31 號 → 寫出沒有那一天的月份跳過，和核心展開的期數相同', () => {
      const r = 'FREQ=MONTHLY;BYMONTHDAY=31'
      expect([cycleText(ENV, r), cycleDays(ENV, r).length]).toEqual([
        '每月 31 日，沒有那一天的月份跳過',
        7,
      ])
    })
  })

  describe('valueOf', () => {
    it('算式 → 十進位的結果；結尾的運算符號先去掉；算不出來 → 沒有', () => {
      expect([
        valueOf('0.1+0.2'),
        valueOf('12*3+'),
        valueOf(''),
        valueOf('1/0'),
        valueOf('('),
      ]).toEqual([0.3, 36, undefined, undefined, undefined])
    })
  })

  describe('typedValue', () => {
    it('打完存下的值 → 給了小數位數時照它四捨五入，沒有給時到寫得下的位數；算不出來 → 沒有', () => {
      expect([
        typedValue('150.5', 0),
        typedValue('12.5*3', 2),
        typedValue('12.5+3'),
        typedValue('1/3'),
        typedValue('('),
      ]).toEqual([151, 37.5, 15.5, 0.333333333333333, undefined])
    })
  })
})
