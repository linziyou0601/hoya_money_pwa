/** sync.ts 的測試：識別與名稱、每一樣東西與差異、例子的每一個情境、每一種先後的窮舉、故障放在每一個位置、故意弄壞、讀檔、隨機的交錯 */

import { describe, expect, it } from 'vitest'

import type { DeviceCopy, ReadResult, StorageSpace, SyncSide, SyncStep } from '@/types/file'
import type { Ledger } from '@/types/ledger'
import type { KeptMarket } from '@/types/market'
import type { WorldState } from '@/types/world'
import type { AddResult, WriteKind, WriteResult } from '@/types/write'

import examples from '@/__fixtures__/examples.json'
import { type Random, randomOf } from '@/__fixtures__/random'
import { say } from '@/__fixtures__/say'
import { type SpaceFaults, spaceOf } from '@/__fixtures__/space'
import {
  type Choose,
  cutSync,
  drain,
  entryOf,
  opened,
  SIDE_WORDS,
  sideOf,
  skipBackup,
  skipVerify,
  STEP_WORDS,
  type SyncEnd,
  type SyncImpl,
  wentOf,
  writeOk,
} from '@/__fixtures__/syncPlay'
import { itemKindOf, WRITE_KINDS, WRITE_LEDGER } from '@/__fixtures__/writeLedger'
import { ITEM_KINDS } from '@/constants/write'
import { literal, message } from '@/utils/ledger/message'
import { ledgerProblems, problemsOf, usersOf } from '@/utils/write/check'
import { add, mergeNode, remove, removeRule, renameTag, update } from '@/utils/write/write'

import { backup, deviceOf, isDirty, restore, write } from '../device'
import { hashOf, stable } from '../hash'
import { fileOf, readFile } from '../saveFile'
import { changedOf, idOf, keyOf, kindOf, labelOf, recordsOf, sync, syncNow } from '../sync'

/** 例子裡的一個情境 */
type Scenario = (typeof examples.examples6.scenarios)[number]

/** 窮舉的一種故障：哪一種、放在第幾個用到亂數的位置 */
interface Fault {
  /** 故障的種類 */
  kind: 'drop' | 'ghost' | 'lag' | 'silent'
  /** 第幾個用到亂數的位置，由 0 起算 */
  at: number
}

/** 窮舉與交錯的做法：儲存空間的故障、每一台裝置各包一層的儲存空間、同步的做法 */
interface How {
  /** 儲存空間的故障 */
  faults?: SpaceFaults
  /** 每一台裝置各包一層的儲存空間 */
  wrap?: (space: StorageSpace) => StorageSpace
  /** 同步的做法，沒有時是真的同步 */
  impl?: SyncImpl
}

/** 窮舉的一台裝置：要做的事、做到第幾件、同步到一半的、碰到的儲存空間 */
interface Actor {
  /** 裝置 */
  device: DeviceCopy
  /** 要做的事：W 是記一筆，S 是同步一次 */
  plan: string[]
  /** 做完幾件 */
  done: number
  /** 同步到一半的，沒有時是沒有 */
  running: AsyncGenerator<SyncStep, SyncEnd> | undefined
  /** 這一台碰到的儲存空間 */
  view: StorageSpace
}

/** 窮舉跑完一個情境：跑了幾種、不成立幾種、第一種不成立的 */
interface Sweep {
  /** 跑了幾種 */
  n: number
  /** 不成立幾種 */
  fails: number
  /** 第一種不成立的經過，都成立時是沒有 */
  first: string | undefined
}

/** 窮舉跑一個情境的選項 */
interface SweepOptions {
  /** 故障的種類，沒有故障是 undefined */
  faults?: Array<Fault['kind'] | undefined>
  /** 兩邊都修改了時依序選哪一邊的每一種選法 */
  picks?: SyncSide[][]
  /** 只跑第一步輪到這一台的先後，沒有時跑每一種 */
  lead?: number
  /** 做法 */
  how?: How
}

/** 一個情境照例子做完的樣子 */
interface Played {
  /** 每一步之後兩台與遠端的樣子 */
  rows: string[][]
  /** 每一次同步走了哪一條 */
  syncs: string[]
  /** 收尾之後遠端的帳本 */
  final: Ledger
  /** 儲存空間的每一份備份 */
  kept: string[]
  /** 收尾時兩台都同步到相同 */
  settled: boolean
  /** 兩台裝置 */
  devices: DeviceCopy[]
}

/** 交錯用的亂數：整數與任取一個 */
interface Picker {
  /** 0 到 n - 1 的整數 */
  int: (n: number) => number
  /** 任取一個，清單是空的時是沒有 */
  pick: <T>(list: readonly T[]) => T | undefined
}

/** 交錯的一種隨機的寫入：帳本、亂數與新的識別 → 寫入的結果，做不了時是沒有 */
type Op = (ledger: Ledger, r: Picker, id: string) => AddResult | WriteResult | undefined

/** 交錯的一列：名稱、做法、每一步之前記一筆價格 */
interface Row {
  /** 名稱，和例子相同 */
  name: string
  /** 做法 */
  how: How
  /** 每一步之前那一台先記一筆價格 */
  remember?: boolean
}

/** 交錯跑一種的結果：不成立的每一處與經過 */
interface Outcome {
  /** 不成立的每一處，寫成「哪一條：哪一樣」 */
  bad: string[]
  /** 每一步的經過 */
  log: string[]
}

/** 交錯跑完一列：不成立幾種、第一種不成立的、每一種的經過 */
interface RowRun {
  /** 不成立幾種 */
  fails: number
  /** 第一種不成立的種子與不成立的地方，都成立時是沒有 */
  first: string | undefined
  /** 每一種的經過，照種子的順序 */
  logs: string[]
}

/** 保存與同步的例子 */
const X = examples.examples6

/** 起點的帳本：規則的例子加上寫入的例子的單位與鏡頭 */
const GENESIS = WRITE_LEDGER

/** 兩台裝置的名稱 */
const [PHONE = '', DESK = ''] = X.devices

/** 算帳本自己的雜湊時用的空狀態 */
const NO_STATE: WorldState = {}

/** 窮舉用的小帳本：資產底下的活存與支出，只有新台幣 */
const SMALL: Ledger = {
  entries: [],
  lenses: [],
  level: 2,
  nodes: [
    { id: 'A', name: '資產', up: null, worth: 1 },
    { id: 'bank', name: '活存', up: 'A' },
    { id: 'X', name: '支出', up: null },
  ],
  rules: [],
  sources: [],
  unit: 'TWD',
  units: [{ code: 'TWD', decimals: 0, market: 'fiat', name: '新台幣', symbol: 'TWD' }],
  week: 'MO',
}

/** 兩台各記一筆、同步一次 */
const TWO = [
  ['W', 'S'],
  ['W', 'S'],
]

/** 兩邊都修改了時依序選哪一邊的每一種選法 */
const PICKS: SyncSide[][] = [['local'], ['remote'], ['local', 'remote'], ['remote', 'local']]

/** 只選一次的每一種選法 */
const ONE_PICK: SyncSide[][] = [['local'], ['remote']]

/** 儲存空間的每一種故障 */
const FAULTS: Array<Fault['kind']> = ['drop', 'ghost', 'silent', 'lag']

/** 故障放在前幾個用到亂數的位置 */
const FAULT_SPOTS = 14

/** 讀檔的性質跑幾本帳 */
const READ_SEEDS = 300

/** 把一份檔案改壞的每一種改法：每一種都讓帳本裡有一樣東西不合格 */
const BREAKS: Array<[string, (ledger: Ledger) => unknown]> = [
  ['刪除一個有交易指到的科目', (l) => ({ ...l, nodes: l.nodes.filter((n) => n.id !== 'bank') })],
  [
    '一筆明細的數字寫成字串',
    (l) => ({
      ...l,
      entries: l.entries.map((e, i) => (i ? e : { ...e, lines: [{ ...e.lines[0], amount: '1' }] })),
    }),
  ],
  ['兩筆交易同一個識別', (l) => ({ ...l, entries: [...l.entries, l.entries[0]] })],
  [
    '一筆明細的數字帶小數，新台幣是 0 位',
    (l) => ({
      ...l,
      entries: l.entries.map((e, i) => (i ? e : { ...e, lines: [{ ...e.lines[0], amount: 0.5 }] })),
    }),
  ],
  [
    '鏡頭讀不存在的鏡頭',
    (l) => ({ ...l, lenses: [{ id: 'q', in: 'TWD', name: 'q', take: 'result("nope")' }] }),
  ],
  ['帳本多一個沒有定義的鍵', (l) => ({ ...l, extra: 1 })],
  ['缺少交易的清單', (l) => ({ ...l, entries: undefined })],
  ['歸帳的單位不在帳本裡', (l) => ({ ...l, unit: 'XXX' })],
]

/** 交錯的隨機寫入用的標籤 */
const TAGS = ['生活開銷', '旅行', '公司', '家用']

/** 交錯的隨機寫入新增的單位的代號 */
const CODES = ['EUR', 'JPY', 'PT', 'MILE']

/** 交錯的每一種隨機的寫入與它的份量，亂數照寫入裡寫的順序取 */
const OPS: Array<[string, number, Op]> = [
  [
    'addEntry',
    6,
    (l, r, id) => {
      const from = r.pick(l.nodes)
      const to = r.pick(l.nodes)
      const unit = r.pick(l.units)
      const amount = 100 + r.int(900)
      const tags = r.int(2) ? { tags: [r.pick(TAGS)] } : {}
      const line = { amount, from: from?.id, to: to?.id, unit: unit?.code, ...tags }
      const at = '2026-12-07T03:00:00.000Z'
      return add(l, 'entry', { at, id, lines: [line], note: `記一筆 ${id}` })
    },
  ],
  [
    'editEntry',
    4,
    (l, r) => {
      const e = r.pick(l.entries)
      if (!e) return undefined
      const note = `改過 ${r.int(1000)}`
      const lines = e.lines.map((x, i) => (i ? x : { ...x, amount: 1 + r.int(999) }))
      return update(l, 'entry', { ...e, lines, note })
    },
  ],
  [
    'removeEntry',
    3,
    (l, r) => {
      const e = r.pick(l.entries)
      return e && remove(l, 'entry', e.id)
    },
  ],
  ['addNode', 2, (l, r, id) => add(l, 'node', { id, name: `科目 ${id}`, up: r.pick(l.nodes)?.id })],
  [
    'moveNode',
    2,
    (l, r) => {
      const x = r.pick(l.nodes)
      const y = r.pick(l.nodes)
      return x && y && update(l, 'node', { ...x, up: y.id })
    },
  ],
  [
    'renameNode',
    1,
    (l, r) => {
      const x = r.pick(l.nodes)
      return x && update(l, 'node', { ...x, name: `改名 ${r.int(1000)}` })
    },
  ],
  [
    'removeNode',
    2,
    (l, r) => {
      const x = r.pick(l.nodes.filter((n) => !usersOf(l, 'node', n.id).length))
      return x && remove(l, 'node', x.id)
    },
  ],
  [
    'mergeNode',
    1,
    (l, r) => {
      const x = r.pick(l.nodes)
      const y = r.pick(l.nodes)
      return x && y && mergeNode(l, x.id, y.id)
    },
  ],
  [
    'addUnit',
    1,
    (l, r) => {
      const code = r.pick(CODES)
      return add(l, 'unit', { code, decimals: 2, name: `單位 ${code}` })
    },
  ],
  [
    'price',
    1,
    (l, r) => {
      const u = r.pick(l.units.filter((x) => x.code !== l.unit && x.market === undefined))
      const quote = r.pick(l.units)?.code
      const since = `2026-12-0${1 + r.int(5)}`
      if (!u) return undefined
      const pricing = [
        ...(u.pricing ?? []).filter((p) => p.since !== since),
        { quote, since, value: 1 + r.int(50) },
      ]
      return update(l, 'unit', { ...u, pricing })
    },
  ],
  [
    'removeUnit',
    1,
    (l, r) => {
      const u = r.pick(l.units.filter((x) => !usersOf(l, 'unit', x.code).length))
      return u && remove(l, 'unit', u.code)
    },
  ],
  [
    'addRule',
    1,
    (l, r, id) => {
      const from = r.pick(l.nodes)?.id
      const to = r.pick(l.nodes)?.id
      const line = { amount: 50, from, to, unit: r.pick(l.units)?.code }
      const phase = { lines: [line], rrule: 'FREQ=MONTHLY', since: '2026-01-01' }
      return add(l, 'rule', { id, name: `規則 ${id}`, phases: [phase] })
    },
  ],
  [
    'removeRule',
    1,
    (l, r) => {
      const x = r.pick(l.rules)
      return x && removeRule(l, x.id)
    },
  ],
  [
    'linkRule',
    1,
    (l, r) => {
      const e = r.pick(l.entries.filter((x) => !x.rule))
      const x = r.pick(l.rules)
      return e && x && update(l, 'entry', { ...e, rule: x.id })
    },
  ],
  [
    'renameTag',
    1,
    (l, r) => {
      const tags = [...new Set(l.entries.flatMap((e) => e.lines.flatMap((x) => x.tags ?? [])))]
      const from = r.pick(tags.sort())
      return from ? renameTag(l, from, r.pick(TAGS.filter((t) => t !== from)) ?? '') : undefined
    },
  ],
  [
    'addLens',
    1,
    (l, r, id) => {
      const other = r.pick(l.lenses)
      const name = `鏡頭 ${id}`
      return add(
        l,
        'lens',
        r.int(2) && other
          ? { from: other.id, id, in: l.unit, name, take: 'sum(amount) / 2' }
          : { id, in: l.unit, name, take: 'sum(amount)', where: { under: [r.pick(l.nodes)?.id] } },
      )
    },
  ],
  [
    'relens',
    1,
    (l, r) => {
      const x = r.pick(l.lenses)
      const y = r.pick(l.lenses)
      const body = { from: y?.id, id: x?.id, in: l.unit, name: x?.name, take: 'sum(amount) / 2' }
      return x && y && update(l, 'lens', body)
    },
  ],
  [
    'removeLens',
    1,
    (l, r) => {
      const x = r.pick(l.lenses)
      return x && remove(l, 'lens', x.id)
    },
  ],
  [
    'editSettings',
    1,
    (l, r) => update(l, 'ledger', { level: l.level, unit: r.pick(l.units)?.code, week: l.week }),
  ],
]

/** 交錯的每一種寫入照份量攤開，任取一個就照份量 */
const BAG: Array<[string, Op]> = OPS.flatMap(([name, weight, op]) =>
  Array.from({ length: weight }, (): [string, Op] => [name, op]),
)

/** 交錯每一列跑幾種：照例子的次數跑一列要二十幾秒，超過測試的時限，種子取 1 到 300。比對和寫入之間有空隙與完全不比對記號的那幾列，在種子 9 與 215 找得到反例 */
const RUNS = Math.min(300, X.interleavings.count)

/** 交錯的每一列 */
const ROWS: Row[] = [
  { how: {}, name: '基準：帶版本記號的寫入正常' },
  { how: { faults: { drop: 0.3 } }, name: '沒寫上就中斷' },
  { how: { faults: { ghost: 0.3 } }, name: '寫上了卻回報失敗' },
  { how: { faults: { lag: 0.3 } }, name: '讀到上一版' },
  { how: { faults: { silent: 0.3 } }, name: '回報成功卻沒存' },
  { how: { faults: { drop: 0.1, ghost: 0.1, lag: 0.3, silent: 0.1 } }, name: '前四種一起' },
  { how: {}, name: '每一步都記一筆價格', remember: true },
  { how: { faults: { silent: 0.3 }, wrap: skipVerify }, name: '回報成功卻沒存｜上傳之後不確認' },
  { how: { faults: { race: true } }, name: '比對和寫入之間有空隙（接受前一版的記號）' },
  { how: { faults: { uncond: true } }, name: '完全不比對記號' },
  { how: { wrap: skipBackup }, name: '自我檢查：換掉之前故意不存備份' },
  { how: { impl: cutSync('state') }, name: '自我檢查：採用遠端時故意不換掉狀態' },
]

/** 交錯跑過的列：列的名稱 → 結果，記價格的那一列拿基準的經過來比 */
const ROW_RUNS = new Map<string, Promise<RowRun>>()

/**
 * 狀態記著這一份帳本的雜湊：任何一個檔案裡的狀態和帳本有沒有一起寫，一比就知道。
 * @param ledger 帳本
 * @returns 狀態
 */
function stampOf(ledger: Ledger): WorldState {
  return { era: [hashOf(ledger, NO_STATE)] }
}

/**
 * 狀態和帳本是同一份：狀態記的雜湊是這一份帳本的。
 * @param ledger 帳本
 * @param state 狀態
 * @returns 是同一份時是 true
 */
function paired(ledger: Ledger, state: WorldState): boolean {
  return state.era?.[0] === hashOf(ledger, NO_STATE)
}

/**
 * 一種東西的名稱，照正體中文。
 * @param kind 種類
 * @returns 名稱
 */
function kindNamed(kind: WriteKind): string {
  return say(message(`items.names.${kind}`))
}

/**
 * 帳本裡一樣東西在例子裡寫的名稱：交易是備註，其餘是名稱。
 * @param ledger 帳本
 * @param key 識別
 * @returns 名稱，帳本裡沒有時是空字串
 */
function nameIn(ledger: Ledger, key: string): string {
  const item: unknown = recordsOf(ledger).get(key)
  if (typeof item !== 'object' || item === null) return ''
  return String(Reflect.get(item, kindOf(key) === 'entry' ? 'note' : 'name'))
}

/**
 * 一個情境照例子做完：每一步之後記下兩台與遠端的樣子，最後兩台輪流同步到相同。
 * @param sc 情境
 * @returns 做完的樣子
 * @throws 例子的一步做不了時
 */
async function play(sc: Scenario): Promise<Played> {
  const space = spaceOf()
  await space.write(JSON.stringify(fileOf(GENESIS)), null)
  const a = deviceOf(PHONE, GENESIS)
  const b = deviceOf(DESK, GENESIS)
  const devices = new Map([
    [PHONE, a],
    [DESK, b],
  ])
  const rows: string[][] = []
  const syncs: string[] = []
  const files = new Map<string, string>()
  const have = (ledger: Ledger): string =>
    sc.watch
      .map((k) => nameIn(ledger, k))
      .filter(Boolean)
      .join('、') || '-'
  const pending = (d: DeviceCopy): string => (isDirty(d) ? '有' : '-')
  const snap = (step: string, kept: string): void => {
    const remote = opened(space.peek()?.body).ledger
    rows.push([
      step,
      have(a.file.ledger),
      pending(a),
      have(remote),
      have(b.file.ledger),
      pending(b),
      kept,
    ])
  }
  snap('起點', '-')

  // 照例子的每一步做，記下這一步之後的樣子與這一步存成的備份
  for (const [who, act, first, second] of sc.steps) {
    const name = String(who)
    const d = devices.get(name)
    if (!d) throw new Error(`不知道的裝置：${name}`)
    const ledger = d.file.ledger
    const before = space.kept.length
    let step = ''
    if (act === 'add') {
      const kind = itemKindOf(first)
      const label = Reflect.get(Object(second), kind === 'entry' ? 'note' : 'name')
      writeOk(d, add(ledger, kind, second))
      step = `${name}新增${kindNamed(kind)}「${String(label)}」`
    } else if (act === 'remove') {
      const kind = itemKindOf(first)
      step = `${name}刪除${kindNamed(kind)}「${nameIn(ledger, keyOf(kind, String(second)))}」`
      writeOk(d, remove(ledger, kind, String(second)))
    } else if (act === 'backup') {
      files.set(String(first), backup(d))
      step = `${name}儲存一份備份`
    } else if (act === 'restore') {
      const back = await restore(d, files.get(String(first)) ?? '', space)
      if ('problem' in back) throw new Error(say(back.problem))
      step = `${name}還原那一份備份`
    } else if (act === 'sync') {
      const went = wentOf(await syncNow(d, space, () => sideOf(first)))
      syncs.push(`${name} ${went}`)
      step = `${name}同步：${went}`
    } else if (act === 'sync-stop') {
      const stop = Object.entries(STEP_WORDS).find(([, word]) => word === first)?.[0]
      const steps = sync(d, space)
      let r = await steps.next()
      while (!r.done && r.value !== stop) r = await steps.next()
      syncs.push(`${name} 停在${String(first)}`)
      step = `${name}同步：上傳成功，還沒記下就被關掉`
    } else throw new Error(`不知道的動作：${String(act)}`)
    const saved =
      space.kept.length > before ? `存成備份：${have(opened(space.kept.at(-1)).ledger)}` : '-'
    snap(step, saved)
  }

  // 收尾：兩台輪流同步到都說相同，不用再選
  let settled = false
  for (let round = 0; round < 6 && !settled; round++) {
    const went: SyncEnd[] = []
    for (const d of [a, b]) went.push(await syncNow(d, space))
    settled = went.every((v) => v === 'same')
  }
  const final = opened(space.peek()?.body).ledger
  return { devices: [a, b], final, kept: space.kept, rows, settled, syncs }
}

/**
 * 幾台裝置的每一種先後：每一步輪到哪一台。
 * @param steps 每一台走幾步
 * @yields 一種先後
 * @returns 沒有值
 */
function* schedules(steps: number[]): Generator<number[], void> {
  const left = [...steps]
  const order: number[] = []
  const total = steps.reduce((x, y) => x + y, 0)

  // 每一個位置輪到還有步數的每一台
  function* go(): Generator<number[], void> {
    if (order.length === total) {
      yield [...order]
      return
    }
    for (const [i, n] of left.entries()) {
      if (n <= 0) continue
      left[i] = n - 1
      order.push(i)
      yield* go()
      order.pop()
      left[i] = n
    }
  }
  yield* go()
}

/**
 * 跑一種先後：每一台照它要做的事一步一步做，同步裡的每一步都可以被別台穿插。跑完之後故障停止、每一台同步到穩定，再看收斂、沒有交易悄悄不見、被換掉的都問過人、狀態和帳本是同一份。
 * @param plans 每一台要做的事
 * @param order 每一步輪到哪一台
 * @param picks 兩邊都修改了時依序選哪一邊
 * @param fault 故障，沒有時是沒有
 * @param how 做法
 * @returns 不成立的原因，成立時是沒有
 * @throws 記一筆寫不進去時
 */
async function runOrder(
  plans: string[][],
  order: number[],
  picks: SyncSide[],
  fault: Fault | undefined,
  how: How,
): Promise<string | undefined> {
  let calls = 0
  let failing = fault
  const random: Random = () => (failing && calls++ === failing.at ? 0 : 0.99)
  const faults: SpaceFaults = { ...how.faults }
  if (fault) faults[fault.kind] = 0.5
  const space = spaceOf(faults, random)
  const impl = how.impl ?? sync
  const actors: Actor[] = plans.map((plan, i) => ({
    device: deviceOf(`d${i}`, SMALL, stampOf(SMALL)),
    done: 0,
    plan,
    running: undefined,
    view: how.wrap ? how.wrap(space) : space,
  }))
  const made: string[] = []
  const asked = new Set<string>()
  let turn = 0
  const choose: Choose = (device, remote) => {
    const side = picks[turn++ % picks.length] ?? 'local'
    for (const e of (side === 'remote' ? device.file.ledger : remote.ledger).entries)
      asked.add(e.id)
    return side
  }
  const step = async (actor: Actor, i: number): Promise<void> => {
    if (actor.running) {
      const r = await actor.running.next()
      if (!r.done) return
      actor.running = undefined
      actor.done++
      return
    }
    const what = actor.plan[actor.done]
    if (what === 'W') {
      const id = `e${i}_${actor.done}`
      const line = { amount: 1, from: 'bank', to: 'X', unit: 'TWD' }
      const r = add(actor.device.file.ledger, 'entry', {
        at: '2026-12-01T04:00:00.000Z',
        id,
        lines: [line],
        note: id,
      })
      if ('problems' in r) throw new Error(r.problems.map(say).join('；'))
      write(actor.device, r, stampOf(r.ledger))
      made.push(id)
      actor.done++
    } else if (what === 'S') {
      actor.running = impl(actor.device, actor.view, choose)
      await step(actor, i)
    }
  }
  for (const i of order) {
    const actor = actors[i]
    if (actor) await step(actor, i)
  }

  // 收尾：故障停止，每一台把手上的做完，再輪流同步到穩定，兩邊都修改了的選本機
  failing = undefined
  for (const [i, actor] of actors.entries())
    while (actor.running || actor.done < actor.plan.length) await step(actor, i)
  const last: Choose = (_device, remote) => {
    for (const e of remote.ledger.entries) asked.add(e.id)
    return 'local'
  }
  for (let round = 0; round < 8; round++)
    for (const actor of actors) await drain(impl(actor.device, actor.view, last))

  // 收斂：每一台和遠端相同，沒有還沒同步的
  const head = readFile(space.peek()?.body ?? '')
  if ('problem' in head) return '遠端讀不出來'
  const target = hashOf(head.file.ledger, head.file.state)
  const converged = actors.every(
    ({ device: d }) => hashOf(d.file.ledger, d.file.state) === target && d.synced === target,
  )
  if (!converged) return '沒有收斂：有一台和遠端不同，或還有沒同步的'

  // 不在最後的帳本裡的，都在某一份備份裡，而且問過人
  const final = new Set(head.file.ledger.entries.map((e) => e.id))
  const backups = space.kept.map(opened)
  const kept = new Set(backups.flatMap((f) => f.ledger.entries.map((e) => e.id)))
  const missing = made.filter((id) => !final.has(id))
  const lost = missing.filter((id) => !kept.has(id))
  if (lost.length) return `有交易悄悄不見：${lost.join('、')} 不在最後的帳本，也不在備份`
  const unasked = missing.filter((id) => !asked.has(id))
  if (unasked.length) return `沒有問人就換掉了：${unasked.join('、')}`

  // 最新檔、每一份備份、每一台的狀態和帳本是同一份
  const all = [head.file, ...backups, ...actors.map((x) => x.device.file)]
  return all.every((f) => paired(f.ledger, f.state)) ? undefined : '狀態和帳本不是同一份'
}

/**
 * 一個情境的每一種先後、每一種選法、每一種故障放在每一個位置都跑一次。
 * @param plans 每一台要做的事
 * @param steps 每一台最多走幾步
 * @param options 故障、選法與做法
 * @returns 跑了幾種、不成立幾種、第一種不成立的
 */
async function sweep(
  plans: string[][],
  steps: number[],
  options: SweepOptions = {},
): Promise<Sweep> {
  const { faults = [undefined], how = {}, lead, picks = PICKS } = options
  let n = 0
  let fails = 0
  let first: string | undefined
  for (const p of picks)
    for (const order of schedules(steps)) {
      if (lead !== undefined && order[0] !== lead) continue
      for (const kind of faults)
        for (let at = 0; at < (kind ? FAULT_SPOTS : 1); at++) {
          const why = await runOrder(plans, order, p, kind && { at, kind }, how)
          n++
          if (!why) continue
          fails++
          first ??= `先後 ${order.join('')}、選 ${p.join('、')}${kind ? `、第 ${at + 1} 個位置 ${kind}` : ''}：${why}`
        }
    }
  return { fails, first, n }
}

/**
 * 交錯用的亂數。
 * @param random 亂數的來源
 * @returns 整數與任取一個
 */
function pickerOf(random: Random): Picker {
  return {
    int: (n) => Math.floor(random() * n),
    pick: (list) => (list.length ? list[Math.floor(random() * list.length)] : undefined),
  }
}

/**
 * 跑一種交錯：兩或三台裝置各自寫入，同步的每一步都可以被別台穿插，加上斷線與儲存空間的故障。收尾時故障停止、全部同步到穩定，再看收斂、成立、被換掉的都問過人而且在備份裡、狀態和帳本是同一份。
 * @param seed 種子
 * @param row 這一列
 * @returns 不成立的每一處與經過
 */
async function runOne(seed: number, row: Row): Promise<Outcome> {
  const rand = randomOf(seed)
  const r = pickerOf(rand)
  const choiceRandom = randomOf(seed * 104729 + 7)
  const faults: SpaceFaults = {}
  const space = spaceOf(faults, randomOf(seed * 7919 + 13))
  await space.write(JSON.stringify(fileOf(GENESIS, stampOf(GENESIS))), null)
  const devices = ['甲', '乙', '丙']
    .slice(0, rand() < 0.7 ? 2 : 3)
    .map((n) => deviceOf(n, GENESIS, stampOf(GENESIS)))
  Object.assign(faults, row.how.faults)
  const impl = row.how.impl ?? sync
  const wrap = row.how.wrap
  const views = new Map(devices.map((d) => [d, wrap ? wrap(space) : space]))
  const log: string[] = []
  const bad: string[] = []
  const gens = new Map<DeviceCopy, AsyncGenerator<SyncStep, SyncEnd>>()
  const offline = new Set<DeviceCopy>()
  const wrote = new Map<string, Map<string, string | null>>()
  const genesis = recordsOf(GENESIS)
  const asked = new Set<string>()
  let uid = 0
  let tick = 0
  const choose: Choose = (d, remote) => {
    for (const k of changedOf(d.file.ledger, remote.ledger)) asked.add(k)
    const side = choiceRandom() < 0.5 ? 'local' : 'remote'
    log.push(`${d.file.device} 兩邊都改了，選 ${side}`)
    return side
  }

  // 一步：記價格的那一列先記一筆價格，再寫入、同步的一步、斷線或連上
  const step = async (d: DeviceCopy): Promise<void> => {
    const name = d.file.device ?? ''
    if (row.remember) {
      tick++
      const symbol = `R${tick % 5}`
      const days = new Map(d.file.market.find((x) => x.symbol === symbol)?.values ?? [])
      days.set(`2026-01-${String(1 + (tick % 28)).padStart(2, '0')}`, tick)
      const values = [...days].sort((x, y) => (x[0] < y[0] ? -1 : 1))
      const one: KeptMarket = {
        market: 'fiat',
        quote: { market: 'fiat', symbol: 'TWD' },
        symbol,
        values,
      }
      d.file = { ...d.file, market: [...d.file.market.filter((x) => x.symbol !== symbol), one] }
    }
    const x = rand()
    const picked = x < 0.5 ? r.pick(BAG) : undefined
    if (picked) {
      const [op, run] = picked
      const before = d.file.ledger
      const res = run(before, r, `${name}${++uid}`)
      if (!res || 'problems' in res) {
        log.push(`${name} ${op}：沒做`)
        return
      }
      const keys = changedOf(before, res.ledger)
      const after = recordsOf(res.ledger)
      for (const k of keys) {
        const by = wrote.get(k) ?? new Map<string, string | null>()
        by.set(name, after.has(k) ? (stable(after.get(k)) ?? null) : null)
        wrote.set(k, by)
      }
      write(d, res, stampOf(res.ledger))
      log.push(`${name} ${op}：${[...keys].join('、')}`)
    } else if (x < 0.9) {
      if (offline.has(d)) return
      const running = gens.get(d) ?? impl(d, views.get(d) ?? space, choose)
      gens.set(d, running)
      const g = await running.next()
      log.push(`${name} 同步：${g.done ? wentOf(g.value) : g.value}`)
      if (g.done) gens.delete(d)
    } else if (offline.has(d)) {
      offline.delete(d)
      log.push(`${name} 連上`)
    } else {
      offline.add(d)
      gens.delete(d)
      log.push(`${name} 斷線`)
    }
  }
  for (let i = 0, n = 25 + r.int(25); i < n; i++) {
    const d = r.pick(devices)
    if (d) await step(d)
  }

  // 收尾：故障停止，全部連上，輪流同步到每一台都說相同
  Object.assign(faults, { drop: 0, ghost: 0, lag: 0, race: false, silent: 0, uncond: false })
  let settled = false
  for (let round = 0; round < 8 && !settled; round++) {
    const went: SyncEnd[] = []
    for (const d of devices) went.push(await drain(impl(d, views.get(d) ?? space, choose)))
    log.push(`收尾第 ${round + 1} 輪：${went.map(wentOf).join('、')}`)
    settled = went.every((v) => v === 'same')
  }

  // 收斂與狀態和帳本是同一份：最新檔、每一份備份、每一台裝置
  const fin = opened(space.peek()?.body)
  const final = fin.ledger
  const F = recordsOf(final)
  const drift = devices.some(
    (d) =>
      isDirty(d) ||
      stable(d.file.ledger) !== stable(final) ||
      stable(d.file.state) !== stable(fin.state),
  )
  if (!settled || drift) bad.push('收斂')
  if (!paired(final, fin.state)) bad.push('狀態和帳本不是同一份：最新檔')
  const backups = space.kept.map(opened)
  const backupRecords = backups.map((k) => recordsOf(k.ledger))
  for (const k of backups) if (!paired(k.ledger, k.state)) bad.push('狀態和帳本不是同一份：備份')
  for (const d of devices)
    if (!paired(d.file.ledger, d.file.state)) bad.push(`狀態和帳本不是同一份：${d.file.device}`)

  // 記下來的市場隨著檔案走：最新檔與每一份備份都有這一塊
  if (row.remember) {
    for (const t of [space.peek()?.body ?? '', ...space.kept])
      if (!Array.isArray(JSON.parse(t).market)) bad.push('檔案裡沒有記下來的市場')
  }

  // 成立：最後的帳本每一樣都通過寫入的檢查
  for (const [k, body] of F) {
    const kind = WRITE_KINDS.find((w) => w === kindOf(k))
    const problems = kind ? problemsOf(final, kind, body) : [literal(k)]
    if (problems.length) bad.push(`成立：${say(labelOf(k))}：${say(problems[0] ?? labelOf(k))}`)
  }

  // 最後的樣子和每一台最後寫的都不同時，那一樣被換掉了：只能是選的時候兩邊不同的那幾樣，而且在備份裡
  const lost: Array<{ key: string; want: Array<string | null> }> = []
  for (const k of new Set([...genesis.keys(), ...wrote.keys(), ...F.keys()])) {
    const got = F.has(k) ? (stable(F.get(k)) ?? null) : null
    const by = wrote.get(k)
    const want = by ? [...by.values()] : [genesis.has(k) ? (stable(genesis.get(k)) ?? null) : null]
    if (want.includes(got)) continue
    lost.push({ key: k, want })
    if (!asked.has(k)) bad.push(`沒問就換掉了：${say(labelOf(k))}`)
  }
  for (const v of lost) {
    const saved = backupRecords.some((m) =>
      v.want.some((w) => (w === null ? !m.has(v.key) : m.has(v.key) && stable(m.get(v.key)) === w)),
    )
    if (!saved) bad.push(`換掉的不在備份裡：${say(labelOf(v.key))}`)
  }
  return { bad, log }
}

/**
 * 交錯跑完一列：每一個種子跑一種，同一列只跑一次。
 * @param row 這一列
 * @param untilFound 找到第一種不成立的就停
 * @returns 不成立幾種、第一種不成立的、每一種的經過
 */
function runRow(row: Row, untilFound = false): Promise<RowRun> {
  const known = ROW_RUNS.get(row.name)
  if (known) return known
  const run = (async (): Promise<RowRun> => {
    let fails = 0
    let first: string | undefined
    const logs: string[] = []
    for (let seed = 1; seed <= RUNS && !(untilFound && fails); seed++) {
      const x = await runOne(seed, row)
      logs.push(x.log.join('\n'))
      if (!x.bad.length) continue
      fails++
      first ??= `種子 ${seed}：${x.bad.slice(0, 4).join('；')}`
    }
    return { fails, first, logs }
  })()
  ROW_RUNS.set(row.name, run)
  return run
}

describe('sync.ts', () => {
  describe('keyOf', () => {
    it('種類與識別 → 以冒號相接', () => {
      expect([keyOf('entry', 'm1'), keyOf('ledger', '')]).toEqual(['entry:m1', 'ledger:'])
    })
  })

  describe('kindOf', () => {
    it('識別 → 第一個冒號之前的種類', () => {
      expect([kindOf('entry:m1'), kindOf('unit:a:b'), kindOf('ledger:')]).toEqual([
        'entry',
        'unit',
        'ledger',
      ])
    })
  })

  describe('idOf', () => {
    it('識別 → 第一個冒號之後的全部', () => {
      expect([idOf('entry:m1'), idOf('unit:a:b'), idOf('ledger:')]).toEqual(['m1', 'a:b', ''])
    })
  })

  describe('labelOf', () => {
    it('交易、科目、設定與不知道的種類 → 種類的名稱與識別，設定只有名稱，不知道的原樣寫出', () => {
      const said = ['entry:m1', 'node:bank', 'ledger:', 'thing:x'].map((k) => say(labelOf(k)))
      expect(said).toEqual(['交易 m1', '科目 bank', '設定', 'thing:x'])
    })
  })

  describe('recordsOf', () => {
    it('起點的帳本 → 每一樣東西一個識別，識別照那一種的欄位，設定是 ledger:', () => {
      const records = recordsOf(GENESIS)
      const count = ITEM_KINDS.reduce(
        (n, k) => n + [...records.keys()].filter((x) => kindOf(x) === k).length,
        0,
      )
      const total =
        GENESIS.entries.length +
        GENESIS.nodes.length +
        GENESIS.units.length +
        GENESIS.sources.length +
        GENESIS.rules.length +
        GENESIS.lenses.length
      expect([count, records.get('unit:USD'), records.get('ledger:')]).toEqual([
        total,
        GENESIS.units.find((u) => u.code === 'USD'),
        { level: GENESIS.level, unit: GENESIS.unit, week: GENESIS.week },
      ])
    })
  })

  describe('changedOf', () => {
    it('同一本帳與內容相同的另一份 → 沒有差異', () => {
      expect([
        changedOf(GENESIS, GENESIS).size,
        changedOf(GENESIS, structuredClone(GENESIS)).size,
      ]).toEqual([0, 0])
    })

    it('新增一筆交易、改一個科目、刪一個鏡頭、改設定 → 差異是那幾樣', () => {
      const node = GENESIS.nodes[1]
      const next: Ledger = {
        ...GENESIS,
        entries: [
          ...GENESIS.entries,
          { at: '2026-12-07T04:10:00.000Z', id: 'm1', lines: [], note: '' },
        ],
        lenses: GENESIS.lenses.slice(1),
        level: 3,
        nodes: GENESIS.nodes.map((n) => (n === node ? { ...n, name: '改名' } : n)),
      }
      expect([...changedOf(GENESIS, next)].sort()).toEqual(
        [`node:${node?.id}`, `lens:${GENESIS.lenses[0]?.id}`, 'entry:m1', 'ledger:'].sort(),
      )
    })
  })

  describe('sync', () => {
    it('只有本機改了 → 一步一步交出讀、寫上、確認，走的是上傳', async () => {
      const space = spaceOf()
      await space.write(JSON.stringify(fileOf(GENESIS)), null)
      const device = deviceOf(PHONE, GENESIS)
      writeOk(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐')))
      const steps = sync(device, space)
      const seen: string[] = []
      let r = await steps.next()
      while (!r.done) {
        seen.push(r.value)
        r = await steps.next()
      }
      expect([seen, r.value]).toEqual([['read', 'written', 'verified'], 'upload'])
    })

    it('兩台各記一筆、同步一次 → 每一種先後都成立', async () => {
      expect(await sweep(TWO, [5, 5])).toEqual({ fails: 0, first: undefined, n: 1008 })
    })

    // 兩台各兩輪：每一種選法一個測試，合起來是每一種先後
    for (const picks of PICKS)
      it(`兩台各記一筆、同步、再記一筆、再同步，依序選${picks.map((s) => SIDE_WORDS[s]).join('、')} → 每一種先後都成立`, async () => {
        const plan = ['W', 'S', 'W', 'S']
        const got = await sweep([plan, plan], [8, 8], { picks: [picks] })
        expect(got).toEqual({ fails: 0, first: undefined, n: 12870 })
      })

    it('一台記一筆、同步、再記一筆、再同步，另一台只同步兩次 → 每一種先後都成立', async () => {
      const plans = [
        ['W', 'S', 'W', 'S'],
        ['S', 'S'],
      ]
      expect(await sweep(plans, [8, 7])).toEqual({ fails: 0, first: undefined, n: 25740 })
    })

    // 三台各一輪：每一種選法、第一步輪到的每一台一個測試，合起來是每一種先後
    for (const picks of ONE_PICK)
      for (const lead of [0, 1, 2])
        it(`三台各記一筆、同步一次，選${picks.map((s) => SIDE_WORDS[s]).join('、')}，第一步輪到第 ${lead + 1} 台 → 每一種先後都成立`, async () => {
          const plans = [...TWO, ['W', 'S']]
          const got = await sweep(plans, [4, 4, 4], { lead, picks: [picks] })
          expect(got).toEqual({ fails: 0, first: undefined, n: 11550 })
        })

    it('兩台各記一筆、同步一次，儲存空間每一個用到的位置各發生一次故障 → 每一種都成立', async () => {
      const got = await sweep(TWO, [5, 5], { faults: FAULTS, picks: ONE_PICK })
      expect(got).toEqual({ fails: 0, first: undefined, n: 28224 })
    })

    // 故意弄壞：兩台各一輪找不到反例時，換一台多記一筆、多同步一次再找
    for (const [title, options] of [
      ['儲存空間完全不比對記號', { how: { faults: { uncond: true } } }],
      ['儲存空間接受前一版的記號，比對和寫入之間有空隙', { how: { faults: { race: true } } }],
      [
        '回報成功卻沒存，上傳之後的確認一定相符',
        { faults: ['silent'], how: { wrap: skipVerify }, picks: ONE_PICK },
      ],
      ['兩邊都修改了的時候備份沒有存進去', { how: { wrap: skipBackup } }],
      ['採用遠端的時候不換掉狀態', { how: { impl: cutSync('state') } }],
    ] satisfies Array<[string, SweepOptions]>)
      it(`${title} → 窮舉找得到反例`, async () => {
        const short = await sweep(TWO, [5, 5], options)
        const plans = [
          ['W', 'S', 'W', 'S'],
          ['W', 'S'],
        ]
        const found = short.fails ? short : await sweep(plans, [8, 5], options)
        expect(found.fails).toBeGreaterThan(0)
      })

    it('隨機的小帳本 → 寫出來再讀回來相同；改壞的檔案讀檔交回問題、不拋出錯誤，遠端是它的時候同步交回同一個問題、本機不動', async () => {
      const fails: string[] = []
      let n = 0
      const kept: KeptMarket[] = [
        {
          market: 'fiat',
          quote: { market: 'fiat', symbol: 'TWD' },
          symbol: 'USD',
          values: [['2026-01-01', 31]],
        },
      ]
      for (let seed = 1; seed <= READ_SEEDS; seed++) {
        const random = randomOf(seed)
        let ledger = SMALL
        for (let k = 0, m = 1 + Math.floor(random() * 5); k < m; k++) {
          const at = new Date(Date.UTC(2026, 0, 1 + Math.floor(random() * 300), 4)).toISOString()
          const line = { amount: Math.floor(random() * 9000), from: 'bank', to: 'X', unit: 'TWD' }
          const r = add(ledger, 'entry', { at, id: `e${k}`, lines: [line], note: '' })
          if ('problems' in r) throw new Error(r.problems.map(say).join('；'))
          ledger = r.ledger
        }

        // 寫出來再讀回來：帳本、狀態、記下來的市場都相同
        const state = { era: [String(seed)] }
        const back = readFile(JSON.stringify(fileOf(ledger, state, kept)))
        n++
        if (
          'problem' in back ||
          stable(back.file.ledger) !== stable(ledger) ||
          stable(back.file.state) !== stable(state) ||
          stable(back.file.market) !== stable(kept)
        )
          fails.push(`種子 ${seed}：寫出來再讀回來不同`)

        // 每一種改法：讀檔交回問題，遠端是它的時候同步交回同一個問題、本機不動
        for (const [what, breakOf] of BREAKS) {
          n++
          const text = JSON.stringify({ ...fileOf(ledger, state, kept), ledger: breakOf(ledger) })
          let read: ReadResult
          try {
            read = readFile(text)
          } catch (e) {
            fails.push(`種子 ${seed}：${what}，讀檔拋出錯誤 ${String(e)}`)
            continue
          }
          if (!('problem' in read)) {
            fails.push(`種子 ${seed}：${what}，讀進來了`)
            continue
          }
          const space = spaceOf()
          const device = deviceOf('d', ledger, state)
          const before = stable([device.file.ledger, device.file.state, device.synced])
          await space.write(text, null)
          const got = await syncNow(device, space)
          const after = stable([device.file.ledger, device.file.state, device.synced])
          if (stable(got) !== stable(read) || after !== before)
            fails.push(`種子 ${seed}：${what}，同步交回 ${wentOf(got)}，或本機被動到`)
        }
      }
      expect([n, fails]).toEqual([READ_SEEDS * (BREAKS.length + 1), []])
    })

    it('讀檔不檢查帳本 → 改壞的檔案讀得進來，讀進來的帳本不合格，找得到反例', () => {
      const r = add(SMALL, 'entry', {
        at: '2026-01-05T04:00:00.000Z',
        id: 'e0',
        lines: [{ amount: 5, from: 'bank', to: 'X', unit: 'TWD' }],
        note: '',
      })
      const sample = 'ledger' in r ? r.ledger : SMALL
      const loose = (text: string): unknown => JSON.parse(text).ledger
      const slipped = BREAKS.filter(([, breakOf]) => {
        const text = JSON.stringify({ ...fileOf(sample), ledger: breakOf(sample) })
        return ledgerProblems(loose(text)).length > 0
      })
      expect(slipped.length).toBeGreaterThan(0)
    })

    // 隨機的交錯：例子寫該成立的每一列沒有不成立的，其餘的每一列找得到
    for (const row of ROWS.filter((x) => X.interleavings.holds.includes(x.name)))
      it(`隨機的交錯，${row.name} → 每一種交錯都成立`, async () => {
        const { fails, first } = await runRow(row)
        expect({ fails, first }).toEqual({ fails: 0, first: undefined })
      })

    // 條件失效與故意弄壞的每一列
    for (const row of ROWS.filter((x) => !X.interleavings.holds.includes(x.name)))
      it(`隨機的交錯，${row.name} → 找得到不成立的交錯`, async () => {
        expect((await runRow(row, true)).fails).toBeGreaterThan(0)
      })

    it('隨機的交錯，每一步都記一筆價格 → 每一步走了哪一條都和基準相同', async () => {
      const [base, remember] = [ROWS[0], ROWS.find((x) => x.remember)]
      if (!base || !remember) throw new Error('missing rows')
      const want = (await runRow(base)).logs
      const got = (await runRow(remember)).logs
      expect(got.filter((log, i) => log === want[i]).length).toBe(RUNS)
    })
  })

  describe('syncNow', () => {
    for (const sc of X.scenarios) {
      it(`${sc.id} ${sc.say} → 每一步之後兩台與遠端的樣子和例子相同`, async () => {
        expect((await play(sc)).rows).toEqual(sc.trace ?? [])
      })

      it(`${sc.id} ${sc.say} → 每一次同步走的那一條和例子相同`, async () => {
        expect((await play(sc)).syncs).toEqual(sc.syncs)
      })

      // 情境寫了還在的、不在的與被換掉的，各比一次
      const lists: Array<[string, string[], (played: Played, key: string) => boolean]> = [
        ['還在的和例子相同', sc.has ?? [], (p, k) => recordsOf(p.final).has(k)],
        ['不在的和例子相同', sc.not ?? [], (p, k) => !recordsOf(p.final).has(k)],
        [
          '被換掉的在備份裡',
          sc.backups ?? [],
          (p, k) => p.kept.some((t) => recordsOf(opened(t).ledger).has(k)),
        ],
      ]
      for (const [what, keys, holds] of lists.filter(([, keys]) => keys.length))
        it(`${sc.id} ${sc.result} → ${what}`, async () => {
          const played = await play(sc)
          expect(keys.filter((k) => holds(played, k))).toEqual(keys)
        })

      it(`${sc.id} 兩台輪流同步到相同 → 兩台和遠端相同、沒有還沒同步的、每一樣都通過寫入的檢查`, async () => {
        const { devices, final, settled } = await play(sc)
        const same = devices.every((d) => !isDirty(d) && stable(d.file.ledger) === stable(final))
        const valid = [...recordsOf(final)].every(([k, body]) => {
          const kind = WRITE_KINDS.find((w) => w === kindOf(k))
          return kind !== undefined && problemsOf(final, kind, body).length === 0
        })
        expect([settled, same, valid]).toEqual([true, true, true])
      })
    }
  })
})
