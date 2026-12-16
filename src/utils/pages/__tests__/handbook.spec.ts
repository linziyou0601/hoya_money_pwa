/** handbook.ts 的測試：百科是一本書，照章與主題翻頁，每一頁有一張插圖與圖上的編號；每一種語系每一頁的記號的說明一樣多；例子帳本寫得進去，它的市場那一頁畫例子的週 K，配置的鏡頭畫成偏離尺；搜尋找得到主題 */

import { describe, expect, it } from 'vitest'

import type { HandbookEvent } from '@/types/app'
import type { Locale } from '@/types/message'
import type { PageView } from '@/types/page'
import type { FigureSection, Section } from '@/types/sections'

import { seen, widgetEnv } from '@/__fixtures__/widgetEnv'
import { BUILTIN } from '@/constants/builtinLenses'
import { i18n } from '@/locales'
import { translator } from '@/utils/ledger/message'
import { search } from '@/utils/parts/format'
import { ledgerProblems } from '@/utils/write/check'

import { exampleEnv, exampleMarket, handbookBook, handbookFound } from '../handbook'

/** 正體中文的環境 */
const ENV = widgetEnv()

/** 第一頁 */
const FIRST = handbookBook(ENV, '')

/**
 * 一種語系的環境：換字照那一種語系。
 * @param locale 語系
 * @returns 環境
 */
function envIn(locale: Locale): ReturnType<typeof widgetEnv> {
  const t = translator((key, named, count) =>
    i18n.global.t(key, named, count === undefined ? { locale } : { locale, plural: count }),
  )
  return { ...ENV, locale, say: t }
}

/**
 * 由第一頁一頁一頁往後翻，直到最後一頁。
 * @param env 環境
 * @returns 每一頁
 */
function everyPage(env: ReturnType<typeof widgetEnv>): PageView[] {
  const out: PageView[] = []
  for (let page: PageView | undefined = handbookBook(env, ''); page;) {
    out.push(page)
    const next: HandbookEvent | undefined = page.book?.next?.on.press
    page = next ? handbookBook(env, next.topic, next.page) : undefined
  }
  return out
}

/**
 * 一頁的插圖。
 * @param page 一頁的屬性
 * @returns 插圖，沒有時是沒有
 */
function figureOf(page: PageView): FigureSection | undefined {
  const x = page.body.find((s) => s.ui === 'figure')
  return x?.ui === 'figure' ? x : undefined
}

/**
 * 一張插圖裡鍵是那一個的段。
 * @param figure 插圖，沒有時是沒有
 * @param key 鍵
 * @returns 那一段，沒有時是沒有
 */
function pieceOf(figure: FigureSection | undefined, key: string): Section | undefined {
  return figure?.body.find((x) => x.key === key)
}

describe('handbook.ts', () => {
  describe('exampleEnv', () => {
    it('每一種語系 → 例子帳本照寫入的檢查沒有問題，種進去的鏡頭也在，同一個語系只建一次', () => {
      for (const locale of ['zh-TW', 'zh-CN', 'en'] as const) {
        const ex = exampleEnv(envIn(locale).say, locale)
        expect([
          locale,
          ledgerProblems(ex.ledger, BUILTIN),
          ['pnl', 'balance'].every((id) => ex.ledger.lenses.some((l) => l.id === id)),
          exampleEnv(envIn(locale).say, locale).ledger === ex.ledger,
        ]).toEqual([locale, [], true, true])
      }
    })

    it('緊急預備金 → 例子帳本的活存與現金夠過的月數落在常見的三到六月之間', () => {
      const ex = exampleEnv(envIn('zh-TW').say, 'zh-TW')
      const months = ex.evaluator.resultOf(ex.evaluator.lensById('emergency')).value
      expect(months).toBeGreaterThan(3)
      expect(months).toBeLessThan(6)
    })
  })

  describe('exampleMarket', () => {
    it('例子帳本 → 市場那一頁選美元，K 線畫例子的週 K，最上面是記下來的價格', () => {
      const m = exampleMarket(exampleEnv(envIn('zh-TW').say, 'zh-TW'))
      const kline = m.body.find((x) => x.key === 'kline')
      expect([
        m.body.map((x) => x.key),
        kline?.ui === 'plot' && kline.plot.kind === 'kline'
          ? [kline.plot.title, kline.plot.candles.length]
          : null,
      ]).toEqual([
        ['unit', 'price', 'route', 'routeChain', 'grain', 'kline', 'main', 'panel', 'signals'],
        ['USD 的週 K，以 TWD 計價', 14],
      ])
    })
  })

  describe('handbookBook', () => {
    it('沒有給主題 → 整本書的第一頁：一兩句說明、插圖與說明的列，書上寫章名與主題和這一頁的小標，沒有上一頁，下一頁是同一個主題的第二頁', () => {
      expect([
        FIRST.key,
        FIRST.lead,
        FIRST.icon,
        FIRST.body.map((x) => x.ui),
        FIRST.book?.at,
        FIRST.book?.prev,
        FIRST.book?.next?.on.press,
        FIRST.book?.head,
        FIRST.book?.title,
        FIRST.book?.where,
        [FIRST.book?.stepPrev, FIRST.book?.stepNext, FIRST.book?.pagePrev, FIRST.book?.pageNext],
      ]).toEqual([
        'handbook',
        'close',
        expect.stringMatching(/^ph:/),
        ['prose', 'figure', 'list'],
        1,
        undefined,
        { page: 1, topic: 'intro.why', type: 'handbook' },
        '前言・記帳的用處',
        '記帳是為了看清楚',
        '第 1 / 2 頁',
        ['上一步', '下一步', '上一頁', '下一頁'],
      ])
    })

    it('一頁一頁翻到最後 → 每一頁都有插圖，每一個記號都有對著的鍵與說明，最後一頁沒有下一頁', () => {
      const pages = everyPage(ENV)
      const broken = pages.flatMap((page) => {
        const figure = figureOf(page)
        const marks = figure?.marks ?? []
        return !figure?.body.length || !marks.length || marks.some((m) => !m.key || !m.text)
          ? [`${page.name} ${page.book?.at}`]
          : []
      })
      expect([
        broken,
        pages.length === pages[0]?.book?.total,
        pages.at(-1)?.book?.next,
        /NaN/.test(JSON.stringify(pages.map(figureOf))),
      ]).toEqual([[], true, undefined, false])
    })

    it('每一頁的插圖 → 放不下時只畫的那幾段是插圖裡的段，每一個記號都在其中一段裡', () => {
      const broken = everyPage(ENV).flatMap((page) => {
        const figure = figureOf(page)
        const focus = figure?.focus ?? []
        const kept = (figure?.body ?? []).filter((s) => focus.includes(s.key))
        const lost = (figure?.marks ?? []).filter(
          (m) => !kept.some((s) => JSON.stringify(s).includes(`"key":"${m.key}"`)),
        )
        return kept.length === focus.length && !lost.length ? [] : [`${page.name} ${page.book?.at}`]
      })
      expect(broken).toEqual([])
    })

    it('每一頁的說明的列 → 和圖上的記號一樣多、同一個鍵，編號由 1 起是一個字的徽章，鍵不重複', () => {
      const broken = everyPage(ENV).flatMap((page) => {
        const marks = figureOf(page)?.marks ?? []
        const list = page.body.find((s) => s.key === 'marks')
        const rows = list?.ui === 'list' ? list.rows : []
        const keys = rows.map((r) => r.key)
        const badges = rows.map((r) => r.badge?.name)
        const ok =
          JSON.stringify(keys) === JSON.stringify(marks.map((m) => m.key)) &&
          new Set(keys).size === keys.length &&
          badges.every((b, k) => b === String(k + 1) && b.length === 1) &&
          rows.every((r) => r.name && r.badge?.hue === figureOf(page)?.hue)
        return ok ? [] : [`${page.name} ${page.book?.at}`]
      })
      expect(broken).toEqual([])
    })

    it('說明寫成名稱與說明 → 冒號前面是列的名稱、後面是列的說明；沒有冒號時整句是名稱', () => {
      const rowsOf = (page: PageView): Array<[string, string | undefined]> => {
        const list = page.body.find((s) => s.key === 'marks')
        return list?.ui === 'list' ? list.rows.map((r) => [r.name, r.note]) : []
      }
      expect([rowsOf(FIRST), rowsOf(handbookBook(ENV, 'intro.why', 1))]).toEqual([
        [
          ['淨值', '資產減去負債'],
          ['資產', '每一個帳戶的合計'],
          ['負債', '還要付出去的錢'],
        ],
        [
          ['這個月流進來的', undefined],
          ['這個月流出去的', undefined],
        ],
      ])
    })

    it('简体中文與 English → 每一頁的記號的說明和正體中文一樣多', () => {
      const count = (env: ReturnType<typeof widgetEnv>): number[] =>
        everyPage(env).map((page) => figureOf(page)?.marks?.length ?? 0)
      expect([count(envIn('zh-CN')), count(envIn('en'))]).toEqual([count(ENV), count(ENV)])
    })

    it('目錄 → 最上面是整本的進度，照走完的頁算；每一章一段，這一頁所在的章展開；主題的列寫走完幾頁，走完的打勾、正在讀的是選取的，按了翻到那一個主題的第一頁', () => {
      const page = handbookBook(ENV, 'recordCases.lend', 1, { closed: ['record'] })
      const toc = page.book?.toc ?? []
      const groupOf = (key: string): Section | undefined => toc.find((x) => x.key === key)
      const intro = groupOf('intro')
      const cases = groupOf('recordCases')
      const record = groupOf('record')
      const whole = groupOf('progress')
      const topics = cases?.ui === 'group' ? (cases.rows ?? []) : []
      expect([
        toc.map((x) => [x.key, x.ui]),
        whole?.ui === 'list' &&
          whole.rows.map((r) => [
            r.name,
            r.value === `${(page.book?.at ?? 0) - 1} / ${page.book?.total}`,
            r.meter?.value === ((page.book?.at ?? 0) - 1) / (page.book?.total ?? 1),
          ]),
        intro?.ui === 'group' && [intro.open, intro.count, intro.rows, intro.on?.press],
        cases?.ui === 'group' && [cases.open, cases.count],
        topics.slice(0, 2).map((t) => [t.key, t.value, t.selected ?? false, t.hue ?? '-']),
        record?.ui === 'group' &&
          record.rows?.every(
            (t) =>
              t.icon === 'ph:check-circle' &&
              t.hue === 'green' &&
              /^(\d+) \/ \1$/.test(t.value ?? ''),
          ),
        topics[1]?.on?.press,
      ]).toEqual([
        [
          ['progress', 'list'],
          ['intro', 'group'],
          ['prepare', 'group'],
          ['record', 'group'],
          ['recordCases', 'group'],
          ['rules', 'group'],
          ['lenses', 'group'],
          ['lensCases', 'group'],
          ['island', 'group'],
          ['market', 'group'],
          ['data', 'group'],
          ['settings', 'group'],
          ['faq', 'group'],
          ['glossary', 'group'],
        ],
        [['閱讀進度', true, true]],
        [false, 5, undefined, { id: 'intro', type: 'fold' }],
        [true, 20],
        [
          ['recordCases.lend', '1 / 2', true, '-'],
          ['recordCases.advance', expect.stringMatching(/^0 \/ \d+$/), false, '-'],
        ],
        true,
        { page: 0, topic: 'recordCases.advance', type: 'handbook' },
      ])
    })

    it('借錢與還錢的第一頁 → 記帳單從活存到阿明 5,000，記號框出從與到；第二頁是阿明的分類帳', () => {
      const p1 = figureOf(handbookBook(ENV, 'recordCases.lend', 0))
      const p2 = figureOf(handbookBook(ENV, 'recordCases.lend', 1))
      const ends = pieceOf(p1, 'ends')
      const head = pieceOf(p2, 'head')
      expect(
        seen([
          ends?.ui === 'end-rows' && ends.rows.map((r) => [r.main, r.amount?.text]),
          p1?.marks?.map((m) => m.key),
          head?.ui === 'total' && head.amount?.value,
        ]),
      ).toEqual([
        [
          ['活存', '5,000'],
          ['往來 - 阿明', '5,000'],
        ],
        ['from', 'to'],
        0,
      ])
    })

    it('對帳 → 補記手續費之後十一月底的餘額和目標值相同，對帳點是良好', () => {
      const check = pieceOf(figureOf(handbookBook(ENV, 'recordCases.reconcile', 1)), 'check')
      expect(check?.ui === 'figures' && check.cards.map((c) => [c.name, c.level])).toEqual([
        ['活存對帳點', 'good'],
      ])
    })

    it('配置偏離的第二頁 → 資訊卡畫成偏離尺，每一個科目一列，沒有判定時區間是目標上下的預設，證券戶與外幣戶落在區間外', () => {
      const board = pieceOf(figureOf(handbookBook(ENV, 'lensCases.mix', 1)), 'board')
      const body = board?.ui === 'board' ? board.cards[0]?.body[0] : undefined
      const plot = body?.ui === 'plot' && body.plot.kind === 'ruler' ? body.plot : undefined
      expect(
        plot?.items.map((x) => [x.name, x.target, x.low, x.high, x.now < x.low || x.now > x.high]),
      ).toEqual([
        ['活存', 0.8, 0.75, 0.85, false],
        ['證券戶', 0.15, 0.12, 0.18, true],
        ['外幣戶', 0.05, 0.04, 0.06, true],
      ])
    })

    it('手機上目錄打開、收合一章 → 書標上目錄打開，那一章收起', () => {
      const page = handbookBook(ENV, 'recordCases.lend', 0, {
        closed: ['recordCases'],
        open: 'toc',
      })
      const cases = page.book?.toc.find((x) => x.key === 'recordCases')
      expect([
        page.book?.index,
        page.book?.toggle.pressed,
        cases?.ui === 'group' && cases.open,
      ]).toEqual([true, true, false])
    })

    it('沒有那一個主題 → 整本書的第一頁；主題裡沒有那一頁 → 那一個主題的第一頁', () => {
      expect([
        handbookBook(ENV, 'recordCases.nothing').book?.at,
        handbookBook(ENV, 'recordCases.lend', 9).book?.at,
        handbookBook(ENV, 'recordCases.lend', 0).book?.at,
      ]).toEqual([1, handbookBook(ENV, 'recordCases.lend', 0).book?.at, expect.any(Number)])
    })
  })

  describe('handbookFound', () => {
    it('打借錢 → 找到借錢與還錢，說明寫所在的章，按了翻到那一個主題', () => {
      const has = (...texts: string[]): boolean =>
        search([texts.join(' ')], '借錢', (x) => x).length > 0
      const rows = handbookFound(ENV, has)
      expect(rows.map((r) => [r.key, r.note, r.on?.press])).toEqual([
        [
          'recordCases.lend',
          '記帳的情境',
          { page: 0, topic: 'recordCases.lend', type: 'handbook' },
        ],
      ])
    })
  })
})
