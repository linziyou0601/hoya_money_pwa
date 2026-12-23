/** dialogs.ts 的測試：帳本的數量、併入、刪除備份、問要不要備份、還原備份、兩邊都修改了、匯出與匯入、怎麼算、搜尋、開始使用、清空記帳資料、刪除所有資料、刪除一樣東西、刪除標籤、加一張卡、一樣東西的詳細、交易的收據、需要留意的、進展的詳細與放大的成就卡 */

import { describe, expect, it } from 'vitest'

import type { RemoveWrite } from '@/types/app'
import type { Ledger } from '@/types/ledger'
import type { PageView } from '@/types/page'
import type { Section, SlipSection } from '@/types/sections'
import type { ListRowProps } from '@/types/widgets'
import type { Board } from '@/types/world'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { NOW, seen, widgetEnv } from '@/__fixtures__/widgetEnv'
import { deviceOf, storedOf } from '@/utils/file/device'
import { literal } from '@/utils/ledger/message'

import {
  addCardPage,
  backupAskDialog,
  conflictDialog,
  countRows,
  dropBackupConfirm,
  dropConfirm,
  dropTagConfirm,
  entryDialog,
  eraseConfirm,
  guideDialog,
  handoffDialog,
  howDialog,
  mergeConfirm,
  prizeDialog,
  progressDialog,
  receiveDialog,
  restoreConfirm,
  searchDialog,
  thingDialog,
  transferDialog,
  wipeConfirm,
  worseDialog,
} from '../dialogs'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 雲端的那一份：少一筆咖啡拿鐵、多一筆超市 */
const REMOTE: Ledger = {
  ...LEDGER,
  entries: [
    ...LEDGER.entries.filter((e) => e.id !== 'e5'),
    {
      at: '2026-12-06T04:00:00.000Z',
      id: 'r1',
      lines: [{ amount: 620, from: 'cardX', to: 'food', unit: 'TWD' }],
      note: '超市',
    },
  ],
}

/** 手機存的一份備份 */
const BACKUP = { at: NOW, device: '手機', entries: 3, key: 'b1' }

/**
 * 一頁裡鍵是那一個的一段。
 * @param page 一頁的屬性
 * @param key 鍵
 * @returns 那一段，沒有時是沒有
 */
function piece(page: PageView, key: string): Section | undefined {
  return page.body.find((x) => x.key === key)
}

/**
 * 併入的確認裡會改到的鏡頭的數量。
 * @param page 併入的確認
 * @returns 數量，沒有那一列時是 0
 */
function lensCount(page: PageView): number {
  const moved = piece(page, 'moved')
  const row = moved?.ui === 'list' ? moved.rows.find((r) => r.key === 'lenses') : undefined
  return Number(row?.value?.split(' ')[0] ?? 0)
}

describe('dialogs.ts', () => {
  describe('countRows', () => {
    it('虛構的帳本 → 交易、科目、規則、鏡頭、單位、資料源各一列，寫有多少', () => {
      expect(countRows(ENV, LEDGER).map((r) => [r.name, r.value])).toEqual([
        ['交易', `${LEDGER.entries.length} 筆`],
        ['科目', `${LEDGER.nodes.length} 個`],
        ['規則', `${LEDGER.rules.length} 條`],
        ['鏡頭', '0 個'],
        ['單位', `${LEDGER.units.length} 個`],
        ['資料源', '0 個'],
      ])
    })
  })

  describe('mergeConfirm', () => {
    it('多一個篩選巢狀讀著娛樂的鏡頭 → 會改到的鏡頭多數一個', () => {
      const proj = widgetEnv({
        ...LEDGER,
        lenses: [
          ...LEDGER.lenses,
          {
            id: 'projFun',
            in: 'TWD',
            name: '娛樂的專案',
            take: 'sum(amount)',
            where: { any: [{ under: ['fun'] }, { tags: ['旅行'] }] },
          },
        ],
      })
      expect(
        lensCount(mergeConfirm(proj, 'fun', 'otherOut')) -
          lensCount(mergeConfirm(ENV, 'fun', 'otherOut')),
      ).toBe(1)
    })

    it('併入沒有交易的醫療 → 沒有問題，併入可以按、發出併入的動作', () => {
      const clean = mergeConfirm(ENV, 'medical', 'otherOut')
      const go = clean.actions.find((a) => a.key === 'merge')
      expect([
        clean.dialog,
        clean.body.map((x) => x.ui),
        go?.disabled ?? false,
        go?.on.press,
      ]).toEqual([
        true,
        ['say', 'list'],
        false,
        {
          action: {
            dropBetween: false,
            from: 'medical',
            kind: 'node',
            to: 'otherOut',
            write: 'merge',
          },
          type: 'merge',
        },
      ])
    })

    it('併入中間有轉移的信貸與活存 → 問題寫在最上面、寫名稱與備註，多一個開關，併入不能按', () => {
      const stuck = mergeConfirm(ENV, 'loanA', 'bankA')
      const problems = piece(stuck, 'problems')
      const drop = piece(stuck, 'drop')
      expect([
        stuck.body[0]?.ui,
        problems?.ui === 'problems' ? problems.lines.every((p) => /^(交易|規則)「/.test(p)) : null,
        drop?.ui === 'toggle' ? drop.value : null,
        stuck.actions.find((a) => a.key === 'merge')?.disabled,
      ]).toEqual(['problems', true, false, true])
    })
  })

  describe('dropBackupConfirm', () => {
    it('手機存的一份 → 確認的視窗，刪除這一份是危險的、發出刪除那一份的事件', () => {
      const d = dropBackupConfirm(ENV, BACKUP, { me: '手機' })
      expect([d.dialog, d.actions.map((a) => [a.name, a.kind ?? null, a.on.press])]).toEqual([
        true,
        [
          ['取消', null, { type: 'close' }],
          ['刪除這一份', 'danger', { key: 'b1', type: 'dropBackup' }],
        ],
      ])
    })
  })

  describe('backupAskDialog', () => {
    it('最新的一份備份在十天前 → 寫十天前，以後再說是關閉、現在備份是主要的按鈕；還沒有備份 → 寫還沒有備份過', () => {
      const d = backupAskDialog(ENV, '2026-11-27T04:00:00.000Z')
      expect([
        d.dialog,
        d.name,
        d.body.map((x) => ('text' in x ? x.text : '')),
        d.actions.map((a) => [a.name, a.kind ?? null, a.on.press]),
        backupAskDialog(ENV).body.map((x) => ('text' in x ? x.text : '')),
      ]).toEqual([
        true,
        '要不要現在備份',
        ['最新的一份備份是 10 天前'],
        [
          ['以後再說', null, { type: 'close' }],
          ['現在備份', 'primary', { type: 'backup' }],
        ],
        ['還沒有備份過'],
      ])
    })
  })

  describe('restoreConfirm', () => {
    it('讀得到與讀不出來的備份 → 讀得到時可以還原，讀不出來時不能還原', () => {
      expect([
        restoreConfirm(ENV, BACKUP, LEDGER, { me: '手機' }).actions.map((a) => [
          a.name,
          a.disabled ?? false,
        ]),
        restoreConfirm(ENV, BACKUP, LEDGER, { problem: literal('無法讀取') }).actions[1]?.disabled,
      ]).toEqual([
        [
          ['取消', false],
          ['還原', false],
        ],
        true,
      ])
    })

    it('讀得到那一份備份的帳本 → 三欄對照它與現在的各有多少，還原是危險的按鈕', () => {
      const b = restoreConfirm(ENV, BACKUP, LEDGER, {
        theirs: { ...LEDGER, entries: LEDGER.entries.slice(0, 3) },
      })
      const compare = piece(b, 'compare')
      expect([
        compare?.ui === 'compare' ? compare.head : null,
        compare?.ui === 'compare'
          ? compare.rows.map((r) => [r.name, ...r.cells]).slice(0, 2)
          : null,
        b.actions.at(-1)?.kind,
      ]).toEqual([
        ['', '要還原的', '現在的'],
        [
          ['交易', '3 筆', `${LEDGER.entries.length} 筆`],
          ['科目', `${LEDGER.nodes.length} 個`, `${LEDGER.nodes.length} 個`],
        ],
        'danger',
      ])
    })
  })

  describe('conflictDialog', () => {
    it('雲端少一筆、多一筆 → 每一邊一張並排的卡、各帶一顆危險的採用，差在哪幾筆各一列，最下面沒有按鈕', () => {
      const cf = conflictDialog(ENV, LEDGER, REMOTE)
      const sides = piece(cf, 'sides')
      const rows = piece(cf, 'rows')
      const n = LEDGER.entries.length
      expect([
        sides?.ui === 'figures'
          ? sides.cards.map((c) => [
              c.name,
              c.value,
              c.note,
              c.act?.name,
              c.act?.kind,
              c.act?.on.press,
            ])
          : null,
        rows?.ui === 'group' ? (rows.rows ?? []).map((r) => [r.name, r.chips?.[0]?.name]) : null,
        cf.actions,
      ]).toEqual([
        [
          [
            '本裝置',
            `交易 ${n} 筆`,
            '多 1 筆・不同 0 筆',
            '採用',
            'danger',
            { side: 'local', type: 'choose' },
          ],
          [
            '雲端',
            `交易 ${n} 筆`,
            '多 1 筆・不同 0 筆',
            '採用',
            'danger',
            { side: 'remote', type: 'choose' },
          ],
        ],
        [
          ['咖啡 拿鐵', '只有本裝置有'],
          ['超市', '只有雲端有'],
        ],
        [],
      ])
    })
  })

  describe('transferDialog', () => {
    it('還沒選、讀不出來與讀進來的檔案 → 還沒選與讀不出來時不能匯入，讀進來時寫檔案裡有多少', () => {
      const bad = transferDialog(ENV, LEDGER, {
        file: { name: 'a.json', problem: literal('不是應用程式的檔案') },
        side: 'import',
      }).body.find((x) => x.ui === 'problems')
      const good = transferDialog(ENV, LEDGER, {
        file: { ledger: REMOTE, name: 'a.json' },
        side: 'import',
      })
      const file = piece(good, 'file')
      expect([
        transferDialog(ENV, LEDGER, { side: 'import' }).actions[1]?.disabled,
        bad?.ui === 'problems' ? bad.lines : null,
        [
          good.actions[1]?.disabled ?? false,
          file?.ui === 'list' ? file.rows.map((r) => r.name) : null,
        ],
      ]).toEqual([
        true,
        ['無法讀取 a.json：不是應用程式的檔案'],
        [false, ['交易', '科目', '規則', '鏡頭', '單位', '資料源']],
      ])
    })
  })

  describe('handoffDialog', () => {
    it('還沒加密 → 說明、轉移碼與加密；轉移碼太短 → 問題；加密之後 → 用的轉移碼、內容的開頭與字數，複製與下載', () => {
      const before = handoffDialog(ENV)
      const short = handoffDialog(ENV, { code: 'ab', problem: literal('轉移碼太短') })
      const after = handoffDialog(ENV, { code: 'ABCD-EFGH', text: 'hoya1.'.padEnd(40, 'x') })
      const code = piece(after, 'code')
      const text = piece(after, 'text')
      expect([
        before.actions.map((a) => [a.key, a.on.press.type]),
        piece(before, 'code')?.ui,
        piece(short, 'problems'),
        after.actions.map((a) => [a.key, a.on.press.type]),
        code?.ui === 'input' ? code.value : null,
        text?.ui === 'list' ? text.rows[0]?.value : null,
      ]).toEqual([
        [
          ['cancel', 'close'],
          ['seal', 'commit'],
        ],
        'input',
        { key: 'problems', lines: ['轉移碼太短'], ui: 'problems' },
        [
          ['cancel', 'close'],
          ['copy', 'copy'],
          ['export', 'export'],
        ],
        'ABCD-EFGH',
        `hoya1.${'x'.repeat(18)}…，共 40 個字`,
      ])
    })
  })

  describe('receiveDialog', () => {
    it('內容與轉移碼都有時才能解開；解開之後 → 寫出那一台裝置與裡面有多少，按接收', () => {
      const empty = receiveDialog(ENV, { code: 'ABCD-EFGH' })
      const ready = receiveDialog(ENV, { code: 'ABCD-EFGH', text: 'hoya1.x' })
      const record = { copy: storedOf(deviceOf('電腦', LEDGER)), secrets: {} }
      const opened = receiveDialog(ENV, { record })
      const head = piece(opened, 'fromHead')
      expect([
        empty.actions[1]?.disabled,
        ready.actions[1]?.disabled ?? false,
        piece(ready, 'choose')?.ui,
        head?.ui === 'heading' ? head.name : null,
        opened.actions.map((a) => [a.key, a.kind ?? null]),
      ]).toEqual([
        true,
        false,
        'buttons',
        '電腦',
        [
          ['cancel', null],
          ['import', 'danger'],
        ],
      ])
    })
  })

  describe('howDialog', () => {
    it('財務自由 → 一張推導圖、選取的節點的標題、代入數字的算式與明細，關閉只在標題列', () => {
      const b = howDialog(ENV, 'freedom')
      const head = piece(b, 'pickedHead')
      expect([
        b.name,
        b.lead,
        b.body.map((x) => x.ui),
        head?.ui === 'heading' ? head.name : null,
        b.actions,
      ]).toEqual(['怎麼算・財務自由', 'close', ['flow', 'heading', 'say', 'list'], '進度', []])
    })

    it('財務自由、負債比、結餘與時代的代入 → 幾個月除以目標、負債除以資產、收入減支出，只讀鏡頭的時代沒有', () => {
      const { freedom, land } = ENV.world
      const one = (v: number): string =>
        new Intl.NumberFormat('en-US', {
          maximumFractionDigits: 1,
          minimumFractionDigits: 1,
        }).format(v)
      const worked = (topic: string, node?: string): string | null => {
        const x = piece(howDialog(ENV, topic, node ? { node } : {}), 'worked')
        return x?.ui === 'say' ? x.text : null
      }
      expect(
        seen([
          worked('freedom'),
          worked('land', 'ratio')?.endsWith(`= ${Math.round(land.ratio * 100)}%`),
          /^.+ - .+ = .+$/.test(worked('resources', 'balance') ?? ''),
          worked('era'),
        ]),
      ).toEqual([
        `${one(freedom.months)} 個月 ÷ ${freedom.aim} 個月 = ${Math.round(freedom.progress * 100)}%`,
        true,
        true,
        null,
      ])
    })
  })

  describe('searchDialog', () => {
    it('沒有打字與打了午餐 → 沒有打字時是跳到哪一頁與動作，打了字時交易照那一天分段', () => {
      const typed = searchDialog(ENV, { q: '午餐' })
      expect([
        searchDialog(ENV).body.map((x) => x.key),
        typed.body.some(
          (x) => x.ui === 'group' && x.heading && /^\d{2}\/\d{2}|^\d{4}/.test(x.name),
        ),
      ]).toEqual([['search', 'places', 'doings'], true])
    })
  })

  describe('guideDialog', () => {
    it('第一步與最後一步 → 標題寫第幾步，最後一步的主要的按鈕是完成、收起', () => {
      const last = guideDialog(ENV, 3)
      expect([guideDialog(ENV, 0).name, last.name, last.actions.at(-1)?.on.press]).toEqual([
        '開始使用・1 / 4',
        '開始使用・4 / 4',
        { type: 'close' },
      ])
    })
  })

  describe('wipeConfirm', () => {
    it('虛構的帳本 → 名稱是清空記帳資料，寫會刪除幾筆交易與幾條規則、留下的每一樣與先存備份，清空是危險的', () => {
      const w = wipeConfirm(ENV, LEDGER)
      const what = piece(w, 'what')
      expect([
        w.name,
        what?.ui === 'say' ? what.text.startsWith(`會刪除 ${LEDGER.entries.length} 筆交易`) : null,
        w.body.map((x) => x.key),
        w.actions.at(-1)?.kind,
        w.actions.at(-1)?.on.press,
      ]).toEqual(['清空記帳資料', true, ['what', 'keep', 'undo'], 'danger', { type: 'wipe' }])
    })
  })

  describe('eraseConfirm', () => {
    it('刪除所有資料 → 寫會刪除本裝置上的每一樣、放在外面的檔要自己刪除，取消與危險的全部刪除', () => {
      const e = eraseConfirm(ENV)
      const outside = piece(e, 'outside')
      expect([
        e.name,
        e.body.map((x) => x.key),
        outside?.ui === 'say' ? outside.text.includes('GitHub') : null,
        e.actions.map((a) => [a.kind ?? null, a.on.press]),
      ]).toEqual([
        '刪除所有資料',
        ['what', 'outside'],
        true,
        [
          [null, { type: 'close' }],
          ['danger', { type: 'erase' }],
        ],
      ])
    })
  })

  describe('dropConfirm', () => {
    it('帳本裡的每一種東西與面板 → 標題寫哪一種，內容寫是哪一個；取消，刪除是危險的', () => {
      const cases: Array<Board | RemoveWrite> = [
        { id: 'e18', kind: 'entry', write: 'remove' },
        { id: 'food', kind: 'node', write: 'remove' },
        { id: 'loan', kind: 'rule', write: 'removeRule' },
        { id: 'USD', kind: 'unit', write: 'remove' },
        { id: 'yahoo', kind: 'source', write: 'remove' },
        { cards: [], id: 'mine', name: '我的面板' },
      ]
      const pages = cases.map((drop) => dropConfirm(ENV, drop))
      expect(
        pages.map((d) => {
          const what = piece(d, 'what')
          return [d.name, what?.ui === 'say' ? what.text : null]
        }),
      ).toEqual([
        ['刪除一筆交易', '「稅與手續費 等 2 筆・2026/11/10」刪了就找不回來'],
        ['刪除科目', '「餐飲」刪了就找不回來'],
        ['刪除規則', '「信貸」刪了就找不回來'],
        ['刪除單位', '「美元」刪了就找不回來'],
        ['刪除資料源', '「yahoo」刪了就找不回來'],
        ['刪除這個面板', '「我的面板」刪了就找不回來'],
      ])
      expect(pages[0]?.actions.map((a) => [a.name, a.kind ?? null, a.on.press])).toEqual([
        ['取消', null, { type: 'close' }],
        ['刪除', 'danger', { action: cases[0], type: 'write' }],
      ])
      expect(pages.at(-1)?.actions.at(-1)?.on.press).toEqual({ type: 'dropBoard' })
    })
  })

  describe('dropTagConfirm', () => {
    it('鏡頭的篩選讀著的標籤 → 問題寫在最上面寫鏡頭的名稱，刪除停用', () => {
      const tag = LEDGER.entries.flatMap((e) => e.lines.flatMap((l) => l.tags ?? []))[0] ?? ''
      const env = widgetEnv({
        ...LEDGER,
        lenses: [
          {
            id: 'byTag',
            in: 'TWD',
            name: '帶這個標籤的',
            take: 'sum(amount)',
            where: { tags: [tag] },
          },
        ],
      })
      const d = dropTagConfirm(env, tag)
      const first = d.body[0]
      expect([
        first?.ui,
        first?.ui === 'problems' ? first.lines[0]?.startsWith('鏡頭「帶這個標籤的」') : null,
        d.actions[1]?.disabled,
      ]).toEqual(['problems', true, true])
    })
  })

  describe('addCardPage', () => {
    it('沒有打字 → 最上面一格搜尋，系統的鏡頭在最後一段，按一個發出選了那一個鏡頭', () => {
      const p = addCardPage(ENV)
      const system = piece(p, 'system')
      expect([
        p.lead,
        p.body[0]?.ui,
        system?.ui === 'group' ? system.rows?.[0]?.on?.press.type : null,
      ]).toEqual(['back', 'find', 'pickLens'])
    })

    it('打 RSI → 帶參數的內建鏡頭不列，沒有符合的鏡頭', () => {
      expect(addCardPage(ENV, { q: 'RSI' }).body.map((x) => x.key)).toEqual(['addCard', 'empty'])
    })
  })

  describe('thingDialog', () => {
    it('活存的那一片地與燈塔 → 詳細的卡，動作是怎麼算與打開分類帳，燈塔沒有打開', () => {
      const land = thingDialog(ENV, { kind: 'land', node: 'bankA', unit: 'TWD' })
      expect([
        [land.body.map((x) => x.ui), land.actions.map((x) => [x.name, x.on.press])],
        thingDialog(ENV, { kind: 'lighthouse' }).actions.map((x) => x.name),
      ]).toEqual([
        [
          ['detail'],
          [
            ['怎麼算', { topic: 'land', type: 'how' }],
            ['打開分類帳', { id: 'bankA', type: 'ledger' }],
          ],
        ],
        ['怎麼算'],
      ])
    })
  })

  describe('entryDialog', () => {
    // 照識別找一筆交易的收據
    const slipOf = (id: string): SlipSection => {
      const entry = LEDGER.entries.find((e) => e.id === id)
      const slip = entry && entryDialog(ENV, entry).body[0]
      if (slip?.ui !== 'slip') throw new Error(id)
      return slip
    }

    // 分錄的每一列：名稱、層與每一格的數字和單位
    const journal = (slip: SlipSection): unknown[] =>
      slip.table.rows.map((r) => [r.name, r.depth, ...r.cells.map((c) => c && [c.value, c.unit])])

    it('由規則入帳、同一個帳戶付的幾筆明細 → 時間、備註與規則的戳記，借方在前、貸方縮一層合成一列，下面是總計、幾項與規則', () => {
      const slip = slipOf('e18')
      expect([
        [slip.name, slip.when, slip.note, slip.stamp],
        journal(slip),
        slip.table.rows[0]?.on,
        [slip.total.name, slip.total.amount.value, slip.count],
        slip.rows,
      ]).toEqual([
        ['稅與手續費 等 2 筆', '2026/11/10 週二 23:30', '信貸第一期', '規則入帳'],
        [
          ['稅與手續費', 0, [255, undefined], null],
          ['虛構信貸', 0, [4043, undefined], null],
          ['虛構銀行活存', 1, null, [4298, undefined]],
        ],
        { press: { id: 'tax', type: 'node' } },
        ['總計', -4298, '共 2 項'],
        [
          {
            key: 'rule',
            name: '入帳的規則',
            on: { press: { id: 'loan', type: 'rule' } },
            value: '信貸',
          },
        ],
      ])
    })

    it('換了單位的 → 兩邊各寫自己的數字與單位；有標籤、沒有規則的 → 有標籤那一列，沒有戳記', () => {
      const trip = slipOf('e20')
      expect([journal(slipOf('e29')), trip.rows]).toEqual([
        [
          ['日圓現鈔', 0, [15000, 'JPY'], null],
          ['虛構銀行外幣', 1, null, [100, 'USD']],
        ],
        [{ key: 'tags', name: '標籤', value: '#旅行' }],
      ])
      expect('stamp' in trip).toBe(false)
    })

    it('分錄的表 → 欄名是科目、借方與貸方，不能排序，沒有數字的格子空著；最下面是刪除、複製與主要的修改', () => {
      const entry = LEDGER.entries.find((e) => e.id === 'e5')
      if (!entry) throw new Error('e5')
      const { blank, fixed, head } = slipOf('e5').table
      expect([
        [head, fixed, blank],
        entryDialog(ENV, entry).actions.map((a) => [a.name, a.kind ?? null, a.on.press]),
      ]).toEqual([
        [['科目', '借方', '貸方'], true, true],
        [
          ['刪除', null, { type: 'delete' }],
          ['複製', null, { type: 'copy' }],
          ['修改', 'primary', { id: 'e5', type: 'form' }],
        ],
      ])
    })
  })

  describe('worseDialog', () => {
    it('變嚴重的幾列 → 一個視窗，照交進來的每一列一張卡，只有標題列的關閉', () => {
      const rows: ListRowProps[] = [{ key: 'budget', name: '餐飲的預算', note: '危急・129%' }]
      const d = worseDialog(ENV, rows)
      expect([d.dialog, d.lead, d.name, d.actions, d.body]).toEqual([
        true,
        'close',
        '需要留意',
        [],
        [{ key: 'rows', rows, ui: 'cards' }],
      ])
    })
  })

  describe('progressDialog', () => {
    it('第一個任務 → 最上面現在的值、說明與現在，動作是怎麼算與在鏡頭裡看', () => {
      const task = ENV.world.tasks[0]
      const d = progressDialog(ENV, 'task', task?.id ?? '')
      expect([
        d.key,
        d.body.map((x) => x.key).filter((k) => ['hero', 'about', 'now'].includes(k)),
        d.actions.map((a) => [a.key, a.on.press]),
      ]).toEqual([
        'progressItem',
        ['hero', 'about', 'now'],
        [
          ['how', { topic: task?.id, type: 'how' }],
          ['lens', { id: task?.id, type: 'lens' }],
        ],
      ])
    })
  })

  describe('prizeDialog', () => {
    // 記帳天數的成就卡
    const CARD = ENV.world.cards.find((c) => c.id === '@h_days')
    const LENS = ENV.evaluator.lensById('@h_days')

    it('記帳天數的成就卡 → 大的成就卡、說明，每一級與現在一開始收起、按了展開，沒有翻面', () => {
      if (!CARD) throw new Error('沒有記帳天數的成就卡')
      const b = prizeDialog(ENV, LENS, CARD)
      const front = piece(b, 'front')
      const about = piece(b, 'about')
      expect([
        b.body.map((x) => x.ui),
        front?.ui === 'prize' ? front.card.large : null,
        about?.ui === 'list' ? about.rows.map((r) => r.name) : null,
        ['levels', 'now'].map((k) => {
          const g = piece(b, k)
          return g?.ui === 'group' ? [g.open, g.on?.press] : null
        }),
        b.actions.length,
      ]).toEqual([
        ['prize', 'list', 'group', 'group'],
        true,
        ['算什麼', '怎麼算成立', '怎麼達成'],
        [
          [false, { id: 'levels', type: 'fold' }],
          [false, { id: 'now', type: 'fold' }],
        ],
        0,
      ])
    })

    it('展開每一級 → 由第 1 級列到下一級', () => {
      if (!CARD) throw new Error('沒有記帳天數的成就卡')
      const levels = piece(prizeDialog(ENV, LENS, CARD, { closed: ['levels'] }), 'levels')
      expect(
        levels?.ui === 'group' ? (levels.rows ?? []).map((r) => [r.name, r.value]) : null,
      ).toEqual([...[1, 2, 3, 4, 5].map((k) => [`第 ${k} 級`, '已達成']), ['第 6 級', '還差 23']])
    })
  })
})
