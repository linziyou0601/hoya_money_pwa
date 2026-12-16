/** format.ts 的測試：金額的字、簡短的數字與刻度照例子，月曆的格子與刻度的性質，搜尋與字裡的小數，連結連到站內的判斷 */

import { describe, expect, it } from 'vitest'

import examples from '@/__fixtures__/examples.json'

import {
  amountText,
  decimalsIn,
  fractionsOf,
  inSite,
  keptCharsOf,
  legalDay,
  moneyOf,
  monthGrid,
  monthShort,
  search,
  shareText,
  shortText,
  ticksOf,
  tipOf,
  weekdayNames,
  weekdayOrder,
} from '../format'

/** 例子的表 */
const TABLES = examples.examples8.tables

describe('format.ts', () => {
  describe('amountText', () => {
    it('千分位與固定的小數位數 → 照寫的位數', () => {
      expect([amountText(1234, 'zh-TW'), amountText(1234.5, 'zh-TW', 2)]).toEqual([
        '1,234',
        '1,234.50',
      ])
    })

    it('負數 → 帶負號；帶正號時正數帶正號，零不帶符號', () => {
      expect([
        amountText(-640, 'zh-TW'),
        amountText(1280, 'zh-TW', 0, true),
        amountText(0, 'zh-TW', 0, true),
        amountText(-0.004, 'zh-TW', 2),
      ]).toEqual(['-640', '+1,280', '0', '0.00'])
    })
  })

  describe('decimalsIn', () => {
    it('數字自己的小數位數 → 到最後一位非零的數字為止，浮點的尾數不算，整數是 0', () => {
      expect([
        decimalsIn(15.5),
        decimalsIn(0.1 + 0.2),
        decimalsIn(1200),
        decimalsIn(-3.125),
      ]).toEqual([1, 1, 0, 3])
    })
  })

  describe('shortText', () => {
    it('例子的每一個數值 → 和例子寫的字相同', () => {
      const rows = TABLES.shorts.rows.map(([value]) => [value, shortText(Number(value), 'zh-TW')])
      expect(rows).toEqual(TABLES.shorts.rows)
    })

    it('寫正號 → 正數前面加 +，負數與零照原樣', () => {
      expect([
        shortText(1234, 'zh-TW', true),
        shortText(52000, 'zh-TW', true),
        shortText(-52000, 'zh-TW', true),
        shortText(0, 'zh-TW', true),
      ]).toEqual(['+1,234', '+5.2萬', '-5.2萬', '0'])
    })
  })

  describe('shareText', () => {
    it('比例 → 百分比到小數一位', () => {
      expect([shareText(0.12345), shareText(1), shareText(0)]).toEqual(['12.3%', '100.0%', '0.0%'])
    })
  })

  describe('ticksOf', () => {
    it('例子的每一個值域 → 刻度和例子寫的相同', () => {
      const rows = TABLES.ticks.rows.map(([lo, hi]) => [
        lo,
        hi,
        ticksOf(Number(lo), Number(hi))
          .map((x) => amountText(x, 'zh-TW'))
          .join('、'),
      ])
      expect(rows).toEqual(TABLES.ticks.rows)
    })

    it('固定種子的隨機值域 → 刻度包住每一個值，間距是 1、2、5 乘上 10 的次方，跨過零時有零那一條', () => {
      let seed = 7
      const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647
      const fails: Array<{ a: number; b: number; ts: number[] }> = []
      for (let n = 0; n < 3000; n++) {
        const scale = 10 ** Math.floor(rnd() * 9 - 2)
        const a = (rnd() - 0.4) * scale
        const b = a + rnd() * scale * 3
        const ts = ticksOf(a, b)
        const first = ts[0] ?? NaN
        const last = ts.at(-1) ?? NaN
        const step = (ts[1] ?? NaN) - first
        const m = step / 10 ** Math.floor(Math.log10(step) + 1e-9)
        const ok =
          first <= a + 1e-9 &&
          last >= b - 1e-9 &&
          ts.every(
            (x, i) => !i || Math.abs(x - (ts[i - 1] ?? NaN) - step) <= Math.abs(step) * 1e-6,
          ) &&
          [1, 2, 5, 10].some((k) => Math.abs(m - k) < 1e-6) &&
          (!(first < 0 && last > 0) || ts.some((x) => x === 0)) &&
          ts.length >= 2 &&
          ts.length <= 10
        if (!ok) fails.push({ a, b, ts })
      }
      expect(fails).toEqual([])
    })
  })

  describe('monthGrid', () => {
    it('每一個月、每一種一週的開始 → 每一列七天、一天接一天、這個月的每一天剛好一次、頭尾兩列都有這個月的日子', () => {
      const fails: Array<{ m: number; w: number; y: number }> = []
      for (let y = 2020; y <= 2030; y++)
        for (let m = 1; m <= 12; m++)
          for (let w = 0; w < 7; w++) {
            const flat = monthGrid(y, m, w).flat()
            const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
            const prefix = `${y}-${String(m).padStart(2, '0')}`
            const inside = flat.filter((c) => c.inside)
            const ok =
              flat.length % 7 === 0 &&
              flat.every(
                (c, i) => !i || Date.parse(c.day) - Date.parse(flat[i - 1]?.day ?? '') === 864e5,
              ) &&
              inside.length === days &&
              flat.slice(0, 7).some((c) => c.inside) &&
              flat.slice(-7).some((c) => c.inside) &&
              new Date(flat[0]?.day ?? '').getUTCDay() === w &&
              inside.every((c) => c.day.startsWith(prefix))
            if (!ok) fails.push({ m, w, y })
          }
      expect(fails).toEqual([])
    })
  })

  describe('weekdayOrder', () => {
    it('一週由星期一開始 → 一到六再接星期日；由星期日開始 → 日到六', () => {
      expect([weekdayOrder(1), weekdayOrder(0)]).toEqual([
        [1, 2, 3, 4, 5, 6, 0],
        [0, 1, 2, 3, 4, 5, 6],
      ])
    })
  })

  describe('weekdayNames', () => {
    it('一週由星期一開始 → 一到日的最短寫法；由星期日開始 → 日到六', () => {
      expect([weekdayNames('zh-TW', 1), weekdayNames('zh-TW', 0)]).toEqual([
        ['一', '二', '三', '四', '五', '六', '日'],
        ['日', '一', '二', '三', '四', '五', '六'],
      ])
    })

    it('寫成 short → 照語系的簡短寫法', () => {
      expect(weekdayNames('en', 0, 'short')).toEqual([
        'Sun',
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
      ])
    })
  })

  describe('monthShort', () => {
    it('年與月 → 照語系的月份簡稱', () => {
      expect([monthShort('en', 2026, 12), monthShort('zh-TW', 2026, 3)]).toEqual(['Dec', '3月'])
    })
  })

  describe('search', () => {
    it('空白分開的每一個關鍵字都要出現，不分大小寫 → 順序不變；沒有關鍵字 → 全部', () => {
      const items = ['Bank of Taiwan', 'Taiwan Mobile', 'bank card']
      expect(search(items, 'bank TAI', (x) => x)).toEqual(['Bank of Taiwan'])
      expect(search(items, '  ', (x) => x)).toBe(items)
    })
  })

  describe('fractionsOf', () => {
    it('帶小數的數字 → 小數點與後面的數字是一段', () => {
      expect(fractionsOf('12.70 USD')).toEqual([
        { kind: 'text', text: '12' },
        { kind: 'fraction', text: '.70' },
        { kind: 'text', text: ' USD' },
      ])
    })

    it('點不只一個的編號 → 照原樣，旁邊帶小數的數字分段', () => {
      expect(fractionsOf('v3.0.0・1.5 倍')).toEqual([
        { kind: 'text', text: 'v3.0.0・1' },
        { kind: 'fraction', text: '.5' },
        { kind: 'text', text: ' 倍' },
      ])
    })

    it('包著隔離符號的 → 個人的金額，裡面的小數也分段', () => {
      expect(fractionsOf('餘額 ⁨1,234.5⁩ 元')).toEqual([
        { kind: 'text', text: '餘額 ' },
        {
          kind: 'money',
          pieces: [
            { kind: 'text', text: '1,234' },
            { kind: 'fraction', text: '.5' },
          ],
        },
        { kind: 'text', text: ' 元' },
      ])
    })

    it('沒有小數的字 → 一段；空字串 → 空的', () => {
      expect([fractionsOf('1,234'), fractionsOf('')]).toEqual([
        [{ kind: 'text', text: '1,234' }],
        [],
      ])
    })
  })

  describe('tipOf', () => {
    it('字與快捷鍵的行 → 寫成 JSON，沒有與空字串的行略過', () => {
      expect(tipOf(['新增', null, '', ['搜尋', '/'], undefined])).toBe('["新增",["搜尋","/"]]')
    })
  })

  describe('keptCharsOf', () => {
    it('一列裡的標籤愈多 → 每一個留的字愈少，比上限短的整個留著', () => {
      expect(keptCharsOf([{ name: '一二三四五六七八九十' }])).toEqual([8])
      expect(keptCharsOf([{ name: '一二三四五六' }, { name: '甲' }])).toEqual([5, 1])
      expect(
        keptCharsOf([{ name: '一二三四' }, { name: '一二三四' }, { name: '一二三四' }]),
      ).toEqual([3, 3, 3])
      expect(
        keptCharsOf([{ name: '一二三' }, { name: '一' }, { name: '一' }, { name: '一' }]),
      ).toEqual([2, 1, 1, 1])
    })

    it('半形的字 → 算 0.6 個；前面有圖示 → 多算一個', () => {
      expect(keptCharsOf([{ name: 'ab' }, { icon: true, name: '甲' }])).toEqual([1.2, 2])
    })
  })

  describe('moneyOf', () => {
    it('一段字 → 前後包上隔離符號，fractionsOf 讀成個人的金額', () => {
      expect(moneyOf('8,000')).toBe('\u20688,000\u2069')
      expect(fractionsOf(moneyOf('8,000'))).toEqual([
        { kind: 'money', pieces: [{ kind: 'text', text: '8,000' }] },
      ])
    })
  })

  describe('legalDay', () => {
    it('一天 → 年、兩位數的月與日，英文的長日期', () => {
      expect(legalDay('2026-07-06')).toEqual({
        date: 'July 6, 2026',
        day: '06',
        month: '07',
        year: '2026',
      })
    })
  })

  describe('inSite', () => {
    it('路徑與錨點 → 站內；網址與信箱 → 站外', () => {
      expect(['/app', '/#showcase', '#scope'].map(inSite)).toEqual([true, true, true])
      expect(['mailto:a@b.co', 'https://example.com', '//example.com'].map(inSite)).toEqual([
        false,
        false,
        false,
      ])
    })
  })
})
