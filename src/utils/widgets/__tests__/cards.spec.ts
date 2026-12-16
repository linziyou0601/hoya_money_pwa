/** cards.ts 的測試：數字卡、資源格、時代的長條、島主、進展最上面那一張、成就卡與一樣東西的詳細 */

import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { Lens, Level } from '@/types/lens'
import type { Env } from '@/types/widgets'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { seen, widgetEnv } from '@/__fixtures__/widgetEnv'

import {
  detailCard,
  eraGauge,
  figureCard,
  keeperOf,
  prizeAbout,
  prizeCard,
  prizeLevels,
  prizeNow,
  progressHead,
  resourceTiles,
} from '../cards'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 預算的判定：超過是危急，八成以上是注意，其餘良好 */
const TEST: Array<[string, Level]> = [
  ['value > aim', 'critical'],
  ['value >= aim * 0.8', 'warning'],
  ['1', 'good'],
]

/** 多一個沒有價格的單位，娛樂多幾筆用它記的支出 */
const ZZZ: Ledger = {
  ...LEDGER,
  entries: [
    ...LEDGER.entries,
    ...(
      [
        ['z1', 50],
        ['z2', 30],
      ] as const
    ).map(([id, amount], k) => ({
      at: `2026-12-0${k + 1}T04:00:00.000Z`,
      id,
      lines: [{ amount, from: 'bankA', to: 'fun', unit: 'ZZZ' }],
      note: '換不了',
    })),
  ],
  units: [
    ...LEDGER.units,
    { code: 'ZZZ', decimals: 0, market: 'fake', name: '沒有價格的單位', symbol: 'ZZZ' },
  ],
}

/** 記帳的日子這一張成就卡的鏡頭 */
const CARD = ENV.evaluator.lensById('@h_days')

/**
 * 換掉世界的時代與財務自由的環境。
 * @param world 換掉的那幾樣
 * @returns 環境
 */
function withWorld(world: Partial<Env['world']>): Env {
  return { ...ENV, world: { ...ENV.world, ...world } }
}

/**
 * 這個月的支出。
 * @param aim 目標值
 * @returns 鏡頭
 */
function spend(aim: number): Lens {
  return {
    aim,
    by: ['month'],
    id: 'spend',
    in: 'TWD',
    name: '這個月的支出',
    take: 'sum(amount)',
    test: TEST,
    where: { held: false, kinds: ['outflow'] },
  }
}

describe('cards.ts', () => {
  describe('figureCard', () => {
    it('只有一個值 → 名稱與數字；整個期間只有一段 → 沒有說明', () => {
      expect(figureCard(ENV, ENV.evaluator.lensById('@netWorth'))).toEqual({
        amount: { decimals: 0, value: 203895.5 },
        key: '@netWorth',
        name: '淨值',
        on: { press: { id: '@netWorth', type: 'lens' } },
      })
    })

    it('有目標值與等級 → 說明是等級、目標值、這一段，長條照等級上色', () => {
      const card = figureCard(ENV, spend(4000))
      expect(seen([card.amount, card.level, card.note, card.meter])).toEqual([
        { decimals: 0, value: 3300 },
        'warning',
        '注意・目標 4,000・2026/12',
        { level: 'warning', value: 0.825 },
      ])
    })

    it('值是數 → 最多兩位小數；單位和歸帳的單位不同的金額 → 寫出單位', () => {
      expect([
        figureCard(ENV, { id: 'n', in: 'TWD', name: '數', take: '1 / 3' }).amount?.decimals,
        figureCard(ENV, {
          id: 'u',
          in: 'USD',
          name: '美元帳戶的現值',
          take: 'worth()',
          where: { under: ['bankUSD'] },
        }).amount,
      ]).toEqual([2, { decimals: 2, unit: 'USD', value: 340 }])
    })

    it('沒有值 → 寫 -；選取的那一張 → 標選取', () => {
      expect([
        figureCard(ENV, { id: 'z', in: 'TWD', name: '沒有值', take: '0 / 0' }).value,
        figureCard(ENV, ENV.evaluator.lensById('@netWorth'), { selected: '@netWorth' }).selected,
      ]).toEqual(['-', true])
    })
  })

  describe('resourceTiles', () => {
    // 四格資源
    const tiles = resourceTiles(ENV)

    it('每一格 → 鍵、圖示、名稱與打開的鏡頭', () => {
      expect(tiles.map((t) => [t.key, t.icon, t.name, t.on.press.id])).toEqual([
        ['net', 'ph:coins', '淨值', '@netWorth'],
        ['assets', 'ph:island', '資產', '@assets'],
        ['debts', 'ph:anchor', '負債', '@debts'],
        ['month', 'ph:calendar-dots', '這個月的結餘', '@boats'],
      ])
    })

    it('每一格 → 一行比上個月多多少，照增加與減少上色；結餘照正負上色；提示寫一句補充', () => {
      expect(
        seen([
          tiles.map((t) => t.delta),
          tiles[1]?.amount,
          tiles[3]?.amount,
          tiles.map((t) => t.tip[2]),
        ]),
      ).toEqual([
        [
          { dir: 'down', text: '比上個月底 -1,103' },
          { dir: 'down', text: '比上個月底 -603' },
          { dir: 'up', text: '比上個月底 +500' },
          { dir: 'down', text: '比上個月 -57,665' },
        ],
        { decimals: 0, value: 301292.5 },
        { balance: true, decimals: 0, signed: true, value: -3300 },
        ['時代第 2 級', '島嶼上 125 格', '負債比 32%', '收入 0・支出 3,300'],
      ])
    })

    it('以上個月底為今天的世界 → 相減和變動相同', () => {
      const before = widgetEnv(LEDGER, '2026-11-30')
      const net = before.evaluator.resultOf(before.evaluator.lensById('@netWorth')).value
      expect(seen([tiles[0]?.delta?.text, tiles[1]?.delta?.text])).toEqual([
        `比上個月底 ${new Intl.NumberFormat('zh-TW', { signDisplay: 'exceptZero' }).format(Math.round((tiles[0]?.amount.value ?? 0) - net))}`,
        `比上個月底 ${new Intl.NumberFormat('zh-TW', { signDisplay: 'exceptZero' }).format(Math.round(ENV.world.land.assets - before.world.land.assets))}`,
      ])
    })

    it('換不了的值 → 淨值那一格寫無法換算、不寫變動，提示寫原因', () => {
      const net = resourceTiles(widgetEnv(ZZZ)).find((t) => t.key === 'net')
      expect([net?.amount.error?.name, net && 'delta' in net, net?.tip.at(-1)]).toEqual([
        '無法換算',
        false,
        '2 筆 ZZZ 換不到 TWD',
      ])
    })
  })

  describe('eraGauge', () => {
    it('時代 → 第幾級、這一級的起訖，滑過寫走了幾成，按了打開時代怎麼算', () => {
      const env = withWorld({ era: { era: 2, from: 200000, reached: [], to: 500000, xp: 0.25 } })
      expect(seen(eraGauge(env))).toEqual({
        key: 'era',
        meter: { value: 0.25 },
        name: '時代',
        note: '200,000 - 500,000',
        on: { press: { topic: 'era', type: 'how' } },
        tip: ['時代', '第 2 級：淨值 200,000 到 500,000', '走了 25%'],
        value: '第 2 級',
      })
    })
  })

  describe('keeperOf', () => {
    it('有嚴重的燈號 → 擔心；燈號都沒有問題 → 微笑；按了打開進展，物種與穿戴照給的', () => {
      const look = { headwear: 'crown', keeper: 'panda', outfit: 'suit', prop: 'key' } as const
      const worried = keeperOf(
        withWorld({ signals: [{ id: 's', level: 'serious', open: true }] }),
        look,
      )
      const calm = keeperOf(withWorld({ signals: [] }))
      expect([
        worried.expression,
        worried.tip[1],
        worried.look,
        calm.expression,
        calm.tip[1],
        calm.on,
      ]).toEqual([
        'worried',
        '擔心：有嚴重的燈號',
        look,
        'smile',
        '微笑：燈號都沒有問題',
        { press: { to: 'progress', type: 'go' } },
      ])
    })
  })

  describe('progressHead', () => {
    it('時代與財務自由 → 第幾級、起訖與走到哪裡，夠過幾個月與目標', () => {
      const env = withWorld({
        era: { era: 2, from: 200000, reached: [], to: 500000, xp: 0.25 },
        freedom: { aim: 300, months: 37.1, progress: 0.12 },
      })
      expect(seen(progressHead(env))).toEqual({
        era: { meter: 0.25, name: '時代', note: '200,000 - 500,000', value: '第 2 級' },
        freedom: { name: '財務自由', note: '37 / 300 個月', value: 0.12 },
      })
    })
  })

  describe('prizeCard', () => {
    it('還沒開啟 → 淡掉', () => {
      const card = prizeCard(ENV, CARD, { open: false })
      expect([card.name, card.note, card.away, card.meter ?? null]).toEqual([
        '記帳的日子',
        '還沒開啟',
        true,
        null,
      ])
    })

    it('達成一次、還沒達成 → 寫還差多少，長條是走了多少', () => {
      const card = prizeCard(ENV, CARD, {
        done: false,
        left: 2,
        once: true,
        open: true,
        progress: 0.71,
      })
      expect([card.note, card.meter, card.done ?? null]).toEqual(['還差 2', { value: 0.71 }, null])
    })

    it('達成一次、達成了 → 沒有長條', () => {
      const card = prizeCard(ENV, CARD, { done: true, once: true, open: true })
      expect([card.note, card.done, card.meter ?? null]).toEqual(['已達成', true, null])
    })

    it('分級、現在 27 → 第 5 級，下一級是 50，長條是 20 到 50 走了多少', () => {
      const card = prizeCard(ENV, CARD, { level: 5, n: 27, once: false, open: true })
      expect([card.note, card.count, card.meter, card.done]).toEqual([
        '27 / 50',
        5,
        { value: 7 / 30 },
        true,
      ])
    })

    it('分級、還沒到第一級 → 不寫第幾級', () => {
      const card = prizeCard(ENV, CARD, { level: 0, n: 0, once: false, open: true })
      expect([card.note, card.count ?? null, card.meter, card.done ?? null]).toEqual([
        '0 / 1',
        null,
        { value: 0 },
        null,
      ])
    })

    it('徽章 → 鏡頭自己的', () => {
      const card = prizeCard(ENV, CARD, { open: false })
      expect([card.badge, card.hue]).toEqual([{ base: 'circle', main: 'ph:calendar-check' }, 'sky'])
    })
  })

  describe('prizeLevels', () => {
    it('分級的成就 → 由第 1 級列到下一級，到了的寫達成，下一級寫還差多少；達成一次的 → 沒有', () => {
      expect([
        prizeLevels(ENV, CARD, { level: 5, n: 27, once: false, open: true }).map((r) => [
          r.name,
          r.value,
        ]),
        prizeLevels(ENV, CARD, { done: true, once: true, open: true }),
      ]).toEqual([
        [
          ['第 1 級', '已達成'],
          ['第 2 級', '已達成'],
          ['第 3 級', '已達成'],
          ['第 4 級', '已達成'],
          ['第 5 級', '已達成'],
          ['第 6 級', '還差 23'],
        ],
        [],
      ])
    })
  })

  describe('prizeAbout', () => {
    it('說明與現在 → 算什麼、怎麼算成立、怎麼達成、現在與到過的級，算式寫成名稱與符號', () => {
      const card = ENV.world.cards.find((c) => c.id === '@h_days')
      if (!card) throw new Error('@h_days')
      expect(
        [prizeAbout, prizeNow]
          .flatMap((f) => f(ENV, CARD, card))
          .map((r) => [r.name, r.note ?? null, r.value ?? null]),
      ).toEqual([
        ['算什麼', '合計（結果）', null],
        ['怎麼算成立', '值 ≥ 1', null],
        ['怎麼達成', '照成立的數分級，級距 1、2、5、10…', null],
        ['現在', '下一級是 50', '27'],
        ['到過的級', '1、2、5、10、20', '第 5 級'],
      ])
    })
  })

  describe('prizeNow', () => {
    it('還沒開啟 → 寫還沒開啟、淡掉；達成一次的 → 寫達成了沒有', () => {
      expect([
        prizeNow(ENV, CARD, { open: false }).map((r) => [r.value, r.away]),
        prizeNow(ENV, CARD, { done: true, once: true, open: true }).map((r) => r.value),
      ]).toEqual([[['還沒開啟', true]], ['已達成']])
    })
  })

  describe('detailCard', () => {
    it('一片地 → 建築、名稱、類別與單位、價值，幾列是格數、沉下去、帳面虧了；打開它的分類帳', () => {
      const land = ENV.world.land.islands[0]?.lands[1]
      if (!land) throw new Error('land')
      const d = detailCard(ENV, { kind: 'land', node: land.node, unit: land.unit })
      expect([
        d.name,
        d.note,
        d.total?.name,
        d.rows.map((r) => r.name),
        d.how,
        d.open,
        d.art,
      ]).toEqual([
        '虛構銀行外幣',
        '銀行・USD',
        '價值',
        ['格數', '沉下去', '帳面虧了'],
        'land',
        { id: 'bankUSD', type: 'ledger' },
        { island: 0, kind: 'building', tier: 0 },
      ])
    })

    it('一筆負債 → 吊車、還欠多少', () => {
      const d = detailCard(ENV, { kind: 'debt', node: 'loanA' })
      expect([d.name, d.total?.name, d.art, d.how]).toEqual([
        '虛構信貸',
        '還欠',
        { cleared: false, kind: 'crane' },
        'land',
      ])
    })

    it('燈塔 → 層數、燈室與光', () => {
      const d = detailCard(ENV, { kind: 'lighthouse' })
      expect([d.name, d.rows.map((r) => r.name), d.how]).toEqual([
        '燈塔',
        ['層數', '燈室', '光'],
        'lighthouse',
      ])
    })
  })
})
