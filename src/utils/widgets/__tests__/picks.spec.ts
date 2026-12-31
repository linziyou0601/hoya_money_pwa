/** picks.ts 的測試：科目的樹、單位、搜尋清單、月曆、徽章與圖示、週期、備註的建議、標籤、月份的回放與期間的挑選 */

import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { ChoiceOption, PressOn, SuggestItem } from '@/types/widgets'

import { lensLedger, TODAY } from '@/__fixtures__/smallLedger'
import { cycleDays, widgetEnv } from '@/__fixtures__/widgetEnv'
import { BADGE_BASE_KEYS, BADGE_TRIM_KEYS } from '@/constants/badges'
import { HUES } from '@/constants/palette'

import {
  badgePicker,
  badgeSummary,
  badgeWith,
  calendarOf,
  cyclePicker,
  iconGroups,
  iconItems,
  iconSetsOf,
  nodeTree,
  noteSuggestions,
  replayOf,
  searchList,
  spanPicker,
  spanWith,
  tagPicker,
  tagUses,
  unitItems,
} from '../picks'
import { cycleText } from '../shared'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 晚餐的徽章的挑選：有自己的徽章與上層的徽章 */
const BP = badgePicker(
  ENV,
  { base: 'shield', hue: 'red', main: 'ph:bowl-food', trim: 'star' },
  { inherited: { hue: 'orange', main: 'ph:fork-knife' }, name: '晚餐' },
)

/** 每月 20 日的週期的挑選 */
const MONTHLY = cyclePicker(ENV, 'FREQ=MONTHLY;BYMONTHDAY=20')

/** 多一筆帶報帳的計程車的帳本 */
const TAGGED = widgetEnv({
  ...LEDGER,
  entries: [
    ...LEDGER.entries,
    {
      at: '2026-12-03T02:00:00.000Z',
      id: 'eTaxi',
      lines: [{ amount: 300, from: 'cardX', tags: ['報帳'], to: 'traffic', unit: 'TWD' }],
      note: '計程車',
    },
  ],
})

/**
 * 一個選項按了之後的週期。
 * @param list 選項
 * @param key 鍵
 * @returns 週期，不重複時是沒有
 */
function cycleOn(list: ChoiceOption[] | undefined, key: string): string | undefined {
  const event = list?.find((x) => x.key === key)?.on?.press
  return event?.type === 'cycle' ? event.value : undefined
}

/**
 * 一顆籤按了之後選了的標籤。
 * @param on 按了發出的事件
 * @returns 選了的標籤，按了發出別的事件時是沒有
 */
function tagsOn(on: PressOn | undefined): string[] | undefined {
  const event = on?.press
  return event?.type === 'tags' ? event.value : undefined
}

/**
 * 籤的名稱。
 * @param items 每一顆籤
 * @returns 名稱
 */
function names(items: SuggestItem[]): string[] {
  return items.map((x) => x.name)
}

describe('picks.ts', () => {
  describe('nodeTree', () => {
    it('從那一端 → 帳戶在前；到那一端 → 分類在前；底下一層一層往右縮，說明是在樹裡的位置', () => {
      const from = nodeTree(ENV, 'from')
      const bank = from.find((r) => r.key === 'bankA')
      expect([
        from[0]?.key,
        nodeTree(ENV, 'to')[0]?.key,
        bank?.depth,
        bank?.note,
        bank?.on,
      ]).toEqual([
        'assets',
        'income',
        2,
        '資產 / 銀行',
        { press: { id: 'bankA', type: 'pick', what: 'from' } },
      ])
    })
  })

  describe('unitItems', () => {
    it('每一個單位 → 代號與名稱', () => {
      expect(unitItems(ENV).map((x) => [x.name, x.note])).toEqual([
        ['TWD', '新台幣'],
        ['USD', '美元'],
        ['JPY', '日圓'],
        ['ACME', '虛構公司'],
      ])
    })
  })

  describe('searchList', () => {
    it('選取的那一個 → 標選取，關鍵字與提示照原樣；沒有提示 → 寫搜尋', () => {
      const held = nodeTree(ENV, 'from').filter((x) => x.on)
      const list = searchList(ENV, held, { hint: '搜尋帳戶', picked: 'bankA', query: '銀' })
      expect([
        list.hint,
        list.query,
        list.items.filter((i) => i.selected).map((i) => i.key),
        searchList(ENV, []).hint,
      ]).toEqual(['搜尋帳戶', '銀', ['bankA'], '搜尋'])
    })
  })

  describe('calendarOf', () => {
    // 2026 年 11 月
    const nov = calendarOf(ENV, { month: '2026-11', picked: '2026-11-20' })

    it('一週由帳本的設定開始 → 翻到的那一個月、選取的那一天與今天', () => {
      expect([nov.year, nov.month, nov.weekStart, nov.picked, nov.today]).toEqual([
        2026,
        11,
        1,
        '2026-11-20',
        TODAY,
      ])
    })

    it('記號 → 發生的那一天與歸帳的那一天都算', () => {
      expect([
        nov.marks?.includes('2026-11-01'),
        nov.marks?.includes('2026-11-20'),
        calendarOf(ENV, { month: '2027-03' }).marks,
      ]).toEqual([true, true, ['2027-03-01']])
    })

    it('翻月與翻年 → 上個月與下個月跨年也對，上一年與下一年是同一個月', () => {
      expect([
        calendarOf(ENV, { month: '2026-12' }).on.next,
        calendarOf(ENV, { month: '2027-01' }).on.prev,
        nov.on.prevYear,
        nov.on.nextYear,
        nov.on.pick,
      ]).toEqual([
        { type: 'month', value: '2027-01' },
        { type: 'month', value: '2026-12' },
        { type: 'month', value: '2025-11' },
        { type: 'month', value: '2027-11' },
        { type: 'day' },
      ])
    })
  })

  describe('badgePicker', () => {
    it('每一組的每一格 → 照色票、底形與裝飾的順序，名稱照語系，現在的那一格標選取；選了裝飾 → 輔色可以按，第一格是同主色', () => {
      const [hues, bases, trims, seconds] = BP.groups
      const picked = (tiles: Array<{ name: string; selected?: boolean }> = []): string[] =>
        tiles.filter((t) => t.selected).map((t) => t.name)
      expect(BP.groups.map((g) => g.name)).toEqual(['色系', '底形', '裝飾', '輔色'])
      expect([hues?.tiles.length, bases?.tiles.length, trims?.tiles.length]).toEqual([
        HUES.length,
        BADGE_BASE_KEYS.length,
        BADGE_TRIM_KEYS.length,
      ])
      expect([
        picked(hues?.tiles),
        picked(bases?.tiles),
        picked(trims?.tiles),
        picked(seconds?.tiles),
      ]).toEqual([['紅'], ['盾'], ['星'], ['同主色']])
      expect([bases?.tiles[1]?.name, bases?.tiles[1]?.on?.press, seconds?.tiles.length]).toEqual([
        '圓',
        { part: 'base', type: 'badge', value: 'circle' },
        HUES.length + 1,
      ])
    })

    it('色系的格子 → 換掉色系、其餘照現在的', () => {
      const tile = BP.groups[0]?.tiles.find((t) => t.key === 'ink')
      expect([tile?.hue, tile?.badge]).toEqual([
        'ink',
        { base: 'shield', main: 'ph:bowl-food', trim: 'star' },
      ])
    })

    it('沒有自己的徽章 → 現在的樣子是上層的，沿用上層停用；有自己的 → 可以按', () => {
      const none = badgePicker(ENV, undefined, {
        inherited: { hue: 'orange', main: 'ph:fork-knife' },
        name: '晚餐',
      })
      expect([
        none.face.hue,
        none.face.badge.main,
        none.inherit?.disabled,
        BP.inherit?.disabled,
        BP.inherit?.on,
      ]).toEqual([
        'orange',
        'ph:fork-knife',
        true,
        false,
        { press: { field: 'badge', type: 'inherit' } },
      ])
    })

    it('有圖示 → 不用圖示可以按，按了清掉主體；沒有圖示 → 停用，徽章畫名稱的第一個字', () => {
      const plain = badgePicker(ENV, { hue: 'red', main: '' }, { name: '晚餐' })
      expect([
        BP.clear.name,
        BP.clear.disabled,
        BP.clear.on.press,
        plain.clear.disabled,
        plain.face.badge.name,
      ]).toEqual(['不用圖示', false, { part: 'main', type: 'badge', value: null }, true, '晚餐'])
    })
  })

  describe('badgeSummary', () => {
    it('自己的徽章 → 色系、底形與裝飾；沒有自己的 → 寫沿用上層的', () => {
      expect([
        badgeSummary(ENV, { base: 'shield', hue: 'red', main: 'ph:bowl-food', trim: 'star' }, {})
          .text,
        badgeSummary(ENV, undefined, { inherited: { hue: 'ink', main: 'ph:bank' } }).text,
      ]).toEqual(['紅・盾・星', '沿用上層：墨・圓・沒有'])
    })
  })

  describe('badgeWith', () => {
    it('沒有徽章時換成方形與圓形 → 由圓與中性的顏色開始，圓形是預設的不存', () => {
      expect([
        badgeWith(undefined, 'base', 'square'),
        badgeWith({ base: 'square', hue: 'red', main: 'ph:bank' }, 'base', 'circle'),
      ]).toEqual([
        { base: 'square', hue: 'ink', main: 'ph:circle' },
        { hue: 'red', main: 'ph:bank' },
      ])
    })
  })

  describe('iconItems', () => {
    it('第一格 → 不用圖示，沒有主體時選取；其餘 → 名稱去掉圖示集，現在的主體標選取，按了換掉主體', () => {
      expect([
        iconItems(ENV, ['ph:bank', 'hoya:easycard'], 'ph:bank').map((x) => [
          x.name,
          x.selected ?? null,
          x.on.press,
        ]),
        iconItems(ENV, ['ph:bank'])[0]?.selected,
      ]).toEqual([
        [
          ['不用圖示', null, { part: 'main', type: 'badge', value: null }],
          ['bank', true, { part: 'main', type: 'badge', value: 'ph:bank' }],
          ['easycard', null, { part: 'main', type: 'badge', value: 'hoya:easycard' }],
        ],
        true,
      ])
    })
  })

  describe('iconSetsOf', () => {
    it('自己的圖示與 Phosphor 的圖示 → 自己的在最前面，每一個放在它所屬的第一個分類，都不屬於的放在系統，沒有圖示的分類不列；每一個帶著搜尋用的標籤', () => {
      const sets = iconSetsOf(
        ENV,
        [{ categories: ['payment'], name: 'island', tags: ['島'] }],
        [
          { categories: ['commerce', 'finances'], name: 'bank', tags: ['money'] },
          { categories: ['maps & travel'], name: 'car', tags: [] },
          { categories: ['unknown'], name: 'gear', tags: ['settings'] },
        ],
      )
      expect(sets.map((set) => [set.key, set.name, set.icons.map((icon) => icon.id)])).toEqual([
        ['own', '自己的圖示', ['hoya:island']],
        ['finances', '金融', ['ph:bank']],
        ['travel', '交通與地點', ['ph:car']],
        ['system', '系統', ['ph:gear']],
      ])
      expect(sets.slice(0, 2).map((set) => set.icons.map((icon) => icon.tags))).toEqual([
        ['島'],
        ['money'],
      ])
    })
  })

  describe('iconGroups', () => {
    it('每一個分類 → 一段，第一段的第一格是不用圖示，標籤一起帶著', () => {
      const groups = iconGroups(ENV, [
        { icons: [{ id: 'ph:bank', tags: ['銀行'] }], key: 'finances', name: '金融' },
        { icons: [{ id: 'ph:car' }], key: 'travel', name: '交通與地點' },
      ])
      expect(groups.map((g) => [g.key, g.items.map((x) => [x.key, x.tags ?? null])])).toEqual([
        [
          'finances',
          [
            ['none', null],
            ['ph:bank', ['銀行']],
          ],
        ],
        ['travel', [['ph:car', null]]],
      ])
    })
  })

  describe('cyclePicker', () => {
    it('每月 20 日 → 頻率是每月，每幾個一次寫每個月、少一個停用；幾號一片加月底', () => {
      const days = MONTHLY.monthdays ?? []
      expect([
        MONTHLY.text,
        MONTHLY.freqs.picked,
        MONTHLY.every?.text,
        MONTHLY.every?.less.disabled,
        days.filter((d) => d.selected).map((d) => d.name),
        [days[0]?.name, days.at(-1)?.name, days.length],
      ]).toEqual(['每月 20 日', 'MONTHLY', '每個月', true, ['20'], ['1', '月底', 32]])
    })

    it('按別的頻率、多一個、別的日子、月底、選了的那一天與不重複 → 各發出按了之後的週期', () => {
      const more = MONTHLY.every?.more.on?.press
      expect([
        cycleOn(MONTHLY.freqs.options, 'WEEKLY'),
        more?.type === 'cycle' ? more.value : undefined,
        cycleOn(MONTHLY.monthdays, '5'),
        cycleOn(MONTHLY.monthdays, '-1'),
        cycleOn(MONTHLY.monthdays, '20'),
        cycleOn(MONTHLY.freqs.options, 'none') ?? null,
      ]).toEqual([
        'FREQ=WEEKLY',
        'FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=20',
        'FREQ=MONTHLY;BYMONTHDAY=5',
        'FREQ=MONTHLY;BYMONTHDAY=-1',
        'FREQ=MONTHLY',
        null,
      ])
    })

    it('每兩週的週一與週四 → 星期幾可以複選，按選了的取消、按沒選的加上，照週一到週日排', () => {
      const weekly = cyclePicker(ENV, 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH')
      expect([
        weekly.every?.text,
        weekly.weekdays?.filter((d) => d.selected).map((d) => d.name),
        cycleOn(weekly.weekdays, 'MO'),
        cycleOn(weekly.weekdays, 'TU'),
      ]).toEqual([
        '每 2 週',
        ['一', '四'],
        'FREQ=WEEKLY;INTERVAL=2;BYDAY=TH',
        'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU,TH',
      ])
    })

    it('不重複 → 只有頻率；每年 → 多一片幾月，按選了的月取消、幾號一起取消', () => {
      const yearly = cyclePicker(ENV, 'FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=5')
      expect([
        Object.keys(cyclePicker(ENV, undefined)),
        [
          yearly.months?.filter((m) => m.selected).map((m) => m.name),
          yearly.months?.length,
          cycleOn(yearly.months, '3'),
          yearly.monthdays?.find((d) => d.selected)?.name,
        ],
      ]).toEqual([
        ['text', 'freqs'],
        [['3 月'], 12, 'FREQ=YEARLY', '5'],
      ])
    })

    it('每年沒有選幾月 → 沒有幾號那一片，和核心展開的期數相同', () => {
      const yearly = cyclePicker(ENV, 'FREQ=YEARLY')
      expect([
        yearly.monthdays ?? null,
        cycleDays(ENV, cycleOn(yearly.monthdays, '15') ?? 'FREQ=YEARLY').length,
      ]).toEqual([null, 1])
    })

    it('遇到週末提前與延後的寫法 → 讀回幾號與遇到週末，按多一個留著那幾段', () => {
      expect(
        [
          'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=3,4,5;BYSETPOS=-1',
          'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=10,11,12;BYSETPOS=1',
        ].map((r) => {
          const c = cyclePicker(ENV, r)
          const more = c.every?.more.on?.press
          return [
            c.text,
            c.monthdays?.find((d) => d.selected)?.name,
            c.weekend?.picked,
            more?.type === 'cycle' ? more.value : undefined,
          ]
        }),
      ).toEqual([
        [
          '每月 5 日，遇到週末提前',
          '5',
          'before',
          'FREQ=MONTHLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=3,4,5;BYSETPOS=-1',
        ],
        [
          '每月 10 日，遇到週末延後',
          '10',
          'after',
          'FREQ=MONTHLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=10,11,12;BYSETPOS=1',
        ],
      ])
    })

    it('遇到週末提前 → 照核心展開，5 號是週末的月份提前到週五', () => {
      const fridays = Array.from({ length: 12 }, (_, m) => {
        let d = 5
        while ([0, 6].includes(new Date(Date.UTC(2027, m, d)).getUTCDay())) d--
        return `2027-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      })
      const r =
        cycleOn(cyclePicker(ENV, 'FREQ=MONTHLY;BYMONTHDAY=5').weekend?.options, 'before') ?? ''
      expect(cycleDays(ENV, r)).toEqual(fridays)
    })

    it('31 號 → 沒有那一天的月份取月底，照核心展開時二月是 28 日，畫面的字寫出來', () => {
      const r = cycleOn(MONTHLY.monthdays, '31') ?? ''
      expect([r, cycleText(ENV, r), cycleDays(ENV, r).length, cycleDays(ENV, r)[1]]).toEqual([
        'FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1',
        '每月 31 日，沒有那一天的月份取月底',
        12,
        '2027-02-28',
      ])
    })

    it('月初的頭兩天 → 不能提前；月底附近 → 不能延後；換到不能的那一號 → 回到不調整', () => {
      expect([
        ['1', '27', '-1'].map((d) =>
          (cyclePicker(ENV, `FREQ=MONTHLY;BYMONTHDAY=${d}`).weekend?.options ?? [])
            .filter((o) => o.disabled)
            .map((o) => o.key),
        ),
        cycleOn(
          cyclePicker(ENV, 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=10,11,12;BYSETPOS=1')
            .monthdays,
          '-1',
        ),
      ]).toEqual([[['before'], ['after'], ['after']], 'FREQ=MONTHLY;BYMONTHDAY=-1'])
    })
  })

  describe('noteSuggestions', () => {
    it('用過的備註 → 最多幾個；打了字 → 只留含有那幾個字的；按了填進備註', () => {
      const typed = noteSuggestions(ENV, { lines: [{}], note: '咖' })
      expect([
        noteSuggestions(ENV, { lines: [{ from: 'cardX', to: 'food' }], note: '' }).length <= 5,
        typed.every((x) => x.name.includes('咖')),
        typed[0]?.on?.press.type,
      ]).toEqual([true, true, 'note'])
    })
  })

  describe('tagUses', () => {
    it('規則的範本與鏡頭的篩選裡的標籤 → 也數進去', () => {
      const [first, ...rest] = LEDGER.rules
      if (!first) throw new Error('rules')
      const more: Ledger = {
        ...LEDGER,
        lenses: [
          ...LEDGER.lenses,
          { id: 'tg', in: 'TWD', name: '標籤', take: 'sum(amount)', where: { tags: ['專案'] } },
        ],
        rules: [
          {
            ...first,
            phases: first.phases.map((p) => ({
              ...p,
              lines: p.lines.map((l) => ({ ...l, tags: ['固定'] })),
            })),
          },
          ...rest,
        ],
      }
      const env = widgetEnv(more)
      expect([
        ['固定', '專案'].map((x) => tagPicker(env, []).suggestions.some((s) => s.key === x)),
        tagUses(env).get('專案'),
      ]).toEqual([[true, true], 1])
    })
  })

  describe('tagPicker', () => {
    it('用過的標籤 → 用得多的在前、寫用過幾次，選了的標選取；按了發出選了之後的每一個', () => {
      expect(
        tagPicker(TAGGED, ['旅行']).suggestions.map((x) => [
          x.name,
          x.count,
          x.selected ?? null,
          tagsOn(x.on),
        ]),
      ).toEqual([
        ['#旅行', 2, true, []],
        ['#報帳', 1, null, ['旅行', '報帳']],
      ])
    })

    it('打了還沒有的標籤 → 最前面多一個新增它的；打的是用過的 → 只篩選；打了一部分 → 新增與篩選都有', () => {
      expect([
        tagPicker(TAGGED, [], { query: '計程' }).suggestions.map((x) => [x.name, tagsOn(x.on)]),
        names(tagPicker(TAGGED, [], { query: '旅行' }).suggestions),
        names(tagPicker(TAGGED, [], { query: '報' }).suggestions),
      ]).toEqual([[['新增 #計程', ['計程']]], ['#旅行'], ['新增 #報', '#報帳']])
    })
  })

  describe('replayOf', () => {
    it('最早的交易那一個月到這個月 → 一年的第一格寫年份；沒有給 → 看這個月；按一格看那一個月', () => {
      const rp = replayOf(ENV)
      expect([
        rp.months.map((m) => [m.key, m.year ?? null]),
        rp.label,
        rp.months.at(-1)?.selected ?? false,
        rp.months.at(-1)?.current ?? false,
        rp.months[0]?.on,
        rp.on,
      ]).toEqual([
        [
          ['2026-10', '2026'],
          ['2026-11', null],
          ['2026-12', null],
        ],
        '2026 年 12 月',
        true,
        true,
        { press: { month: '2026-10', type: 'month' } },
        { play: { type: 'play' } },
      ])
    })

    it('看過去的一個月 → 選取那一格；播放中 → 按鈕發出暫停', () => {
      expect([
        replayOf(ENV, { month: '2026-11', playing: true })
          .months.filter((m) => m.selected)
          .map((m) => m.key),
        replayOf(ENV, { playing: true }).on.play,
      ]).toEqual([['2026-11'], { type: 'pause' }])
    })
  })

  describe('spanPicker', () => {
    // 現在是這個月
    const sp = spanPicker(ENV, { since: '2026-12-01', until: '2026-12-31' }, { today: TODAY })

    it('現在的期間和這個月相同 → 選取這個月，寫出起訖', () => {
      expect([
        sp.text,
        sp.options.filter((o) => o.selected).map((o) => o.name),
        sp.custom ?? null,
      ]).toEqual(['2026/12/01 - 12/31', ['這個月'], null])
    })

    it('每一個預設的選項 → 發出那一段期間', () => {
      expect(
        Object.fromEntries(
          sp.options.slice(0, 6).map((o) => {
            const event = o.on?.press
            return [o.name, event?.type === 'span' ? event.value : undefined]
          }),
        ),
      ).toEqual({
        上個月: { since: '2026-11-01', until: '2026-11-30' },
        今年: { since: '2026-01-01', until: '2026-12-31' },
        全部: null,
        去年: { since: '2025-01-01', until: '2025-12-31' },
        近三個月: { since: '2026-10-01', until: '2026-12-31' },
        這個月: { since: '2026-12-01', until: '2026-12-31' },
      })
    })

    it('和每一個選項都不同 → 選取自訂，多一排起訖，跨年的訖寫出年份；沒有期間 → 全部', () => {
      const custom = spanPicker(ENV, { since: '2026-11-25', until: '2027-01-24' }, { today: TODAY })
      expect([
        custom.options.filter((o) => o.selected).map((o) => o.name),
        custom.custom?.since.value,
        custom.custom?.until.on,
        custom.text,
        spanPicker(ENV, null, { today: TODAY }).text,
      ]).toEqual([
        ['自訂'],
        '2026/11/25',
        { press: { type: 'open', what: 'until' } },
        '2026/11/25 - 2027/01/24',
        '全部',
      ])
    })
  })

  describe('spanWith', () => {
    it('換一頭 → 另一頭留著；起點晚於終點或終點早於起點 → 另一頭換成同一天', () => {
      const span = { since: '2026-03-01', until: '2026-03-31' }
      expect([
        spanWith(span, 'since', '2018-08-01'),
        spanWith(span, 'until', '2026-05-10'),
        spanWith(span, 'since', '2026-04-02'),
        spanWith(span, 'until', '2022-01-21'),
      ]).toEqual([
        { since: '2018-08-01', until: '2026-03-31' },
        { since: '2026-03-01', until: '2026-05-10' },
        { since: '2026-04-02', until: '2026-04-02' },
        { since: '2022-01-21', until: '2022-01-21' },
      ])
    })
  })
})
