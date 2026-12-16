/** saveFile.ts 的測試：檔案的格式、每一處的狀態、每一份檔案記著寫它的那一台、每一處記下來的市場、寫出來再讀回來 */

import { describe, expect, it } from 'vitest'

import type { DeviceCopy } from '@/types/file'
import type { KeptMarket } from '@/types/market'
import type { WorldState } from '@/types/world'

import examples from '@/__fixtures__/examples.json'
import { say } from '@/__fixtures__/say'
import { type SimulatedSpace, spaceOf } from '@/__fixtures__/space'
import {
  cutSync,
  drain,
  entryOf,
  opened,
  type SyncImpl,
  wentOf,
  writeOk,
} from '@/__fixtures__/syncPlay'
import { WRITE_LEDGER } from '@/__fixtures__/writeLedger'
import { countedOf, ledgerProblems } from '@/utils/write/check'
import { add } from '@/utils/write/write'

import { backup, deviceFrom, deviceOf, isDirty, restore, storedOf } from '../device'
import { hashOf, stable } from '../hash'
import { fileOf, readFile } from '../saveFile'
import { keyOf, labelOf, sync, syncNow } from '../sync'

/** 兩台裝置都同步過的起點與兩台裝置 */
interface Start {
  /** 儲存空間，最新檔是起點的帳本 */
  space: SimulatedSpace
  /** 手機 */
  a: DeviceCopy
  /** 電腦 */
  b: DeviceCopy
}

/** 保存與同步的例子 */
const X = examples.examples6

/** 起點的帳本：規則的例子加上寫入的例子的單位與鏡頭 */
const GENESIS = WRITE_LEDGER

/** 兩台裝置的名稱 */
const [PHONE = '', DESK = ''] = X.devices

/**
 * 兩台裝置都同步過的起點。
 * @returns 儲存空間與兩台裝置
 */
async function start(): Promise<Start> {
  const space = spaceOf()
  await space.write(JSON.stringify(fileOf(GENESIS)), null)
  return { a: deviceOf(PHONE, GENESIS), b: deviceOf(DESK, GENESIS), space }
}

/**
 * 一個字代表的一份狀態。
 * @param mark 那一個字
 * @returns 狀態
 */
function stateMarked(mark: string): WorldState {
  return { era: [mark] }
}

/**
 * 一份狀態代表的字。
 * @param state 狀態
 * @returns 那一個字，空的是 -
 */
function markOfState(state: WorldState): string {
  return state.era?.[0] ?? '-'
}

/**
 * 一個字代表的一份記下來的市場。
 * @param mark 那一個字，當成代號
 * @returns 記下來的市場
 */
function keptMarked(mark: string): KeptMarket[] {
  return [
    {
      market: 'mark',
      quote: { market: 'fiat', symbol: 'TWD' },
      symbol: mark,
      values: [['2026-12-05', 1]],
    },
  ]
}

/**
 * 一份記下來的市場代表的字。
 * @param kept 記下來的市場
 * @returns 每一樣的代號相接，空的是 -
 */
function markOfKept(kept: KeptMarket[]): string {
  return kept.map((k) => k.symbol).join('') || '-'
}

/**
 * 換掉裝置的狀態，帳本不動。
 * @param device 裝置
 * @param mark 狀態代表的字
 */
function setState(device: DeviceCopy, mark: string): void {
  device.file = { ...device.file, state: stateMarked(mark) }
}

/**
 * 換掉裝置記下來的市場，帳本不動。
 * @param device 裝置
 * @param mark 記下來的市場代表的字
 */
function setKept(device: DeviceCopy, mark: string): void {
  device.file = { ...device.file, market: keptMarked(mark) }
}

/**
 * 每一處的狀態的表：每一列照例子的情況做一次，寫出走了哪一條與手機、遠端、電腦、備份裡的狀態。
 * @returns 每一列，情況的那一欄除外
 */
async function stateTable(): Promise<string[][]> {
  const rows: string[][] = []
  const remote = (space: SimulatedSpace): string => markOfState(opened(space.peek()?.body).state)
  const kept = (space: SimulatedSpace): string =>
    space.kept.map((t) => markOfState(opened(t).state)).join('、') || '-'
  const row = (went: string, s: Start): string[] => [
    went,
    markOfState(s.a.file.state),
    remote(s.space),
    markOfState(s.b.file.state),
    kept(s.space),
  ]

  // 只修改了狀態
  const only = await start()
  setState(only.a, '甲')
  const dirty = isDirty(only.a)
  const went = [await syncNow(only.a, only.space), await syncNow(only.b, only.space)]
  rows.push(row(`${dirty ? '有還沒同步的' : '沒有'}；${went.map(wentOf).join('、')}`, only))

  // 兩邊都修改了，電腦選擇遠端或本機，手機再同步一次
  for (const side of ['remote', 'local'] as const) {
    const both = await start()
    writeOk(both.a, add(both.a.file.ledger, 'entry', entryOf('狀1', '手機記的')), stateMarked('甲'))
    writeOk(both.b, add(both.b.file.ledger, 'entry', entryOf('狀2', '電腦記的')), stateMarked('乙'))
    const all = [
      await syncNow(both.a, both.space),
      await syncNow(both.b, both.space, () => side),
      await syncNow(both.a, both.space),
    ]
    rows.push(row(all.map(wentOf).join('、'), both))
  }

  // 還原
  const back = await start()
  setState(back.a, '甲')
  const text = backup(back.a)
  setState(back.a, '丙')
  const restored = await restore(back.a, text, back.space)
  const after = await syncNow(back.a, back.space)
  const said = 'problem' in restored ? say(restored.problem) : '還原'
  rows.push(row(`${said}、${wentOf(after)}`, back))
  return rows
}

/**
 * 每一處記下來的市場的表：每一列照例子的情況做一次，寫出走了哪一條與手機、遠端、電腦、備份裡記下來的市場。
 * @param impl 同步的做法
 * @returns 每一列，情況的那一欄除外
 */
async function keptTable(impl: SyncImpl): Promise<string[][]> {
  const rows: string[][] = []
  const run = async (device: DeviceCopy, space: SimulatedSpace, side?: 'local' | 'remote') =>
    wentOf(await drain(impl(device, space, side && (() => side))))
  const row = (went: string, s: Start): string[] => [
    went,
    markOfKept(s.a.file.market),
    markOfKept(opened(s.space.peek()?.body).market),
    markOfKept(s.b.file.market),
    s.space.kept.map((t) => markOfKept(opened(t).market)).join('、') || '-',
  ]

  // 只記了價格
  const only = await start()
  setKept(only.a, '甲')
  const dirty = isDirty(only.a)
  const quiet = [await run(only.a, only.space), await run(only.b, only.space)]
  rows.push(row(`${dirty ? '有還沒同步的' : '沒有還沒同步的'}；${quiet.join('、')}`, only))

  // 記了價格又記一筆交易
  const one = await start()
  setKept(one.a, '甲')
  writeOk(one.a, add(one.a.file.ledger, 'entry', entryOf('市1', '手機記的')))
  rows.push(row([await run(one.a, one.space), await run(one.b, one.space)].join('、'), one))

  // 兩台各記了價格，電腦又記一筆交易並先同步
  const each = await start()
  setKept(each.a, '甲')
  setKept(each.b, '乙')
  writeOk(each.b, add(each.b.file.ledger, 'entry', entryOf('市2', '電腦記的')))
  rows.push(row([await run(each.b, each.space), await run(each.a, each.space)].join('、'), each))

  // 兩邊都修改了，電腦選擇遠端
  const both = await start()
  setKept(both.a, '甲')
  setKept(both.b, '乙')
  writeOk(both.a, add(both.a.file.ledger, 'entry', entryOf('市3', '手機記的')))
  writeOk(both.b, add(both.b.file.ledger, 'entry', entryOf('市4', '電腦記的')))
  const chose = [await run(both.a, both.space), await run(both.b, both.space, 'remote')]
  rows.push(row(chose.join('、'), both))

  // 還原
  const back = await start()
  setKept(back.a, '甲')
  const text = backup(back.a)
  setKept(back.a, '丙')
  const restored = await restore(back.a, text, back.space)
  const said = 'problem' in restored ? say(restored.problem) : '還原'
  rows.push(row(`${said}、${await run(back.a, back.space)}`, back))
  return rows
}

describe('saveFile.ts', () => {
  describe('fileOf', () => {
    it('寫出來的檔案 → 格式是 1', () => {
      expect(fileOf(GENESIS).format).toBe(1)
    })

    it(`表「${X.tables.state.title}」的每一個情況 → 走了哪一條與每一處的狀態和例子相同`, async () => {
      expect(await stateTable()).toEqual(X.tables.state.rows.map((r) => r.slice(1)))
    })

    it('最新檔、被換掉的本機、被換掉的遠端、自己存的備份、還原之前存的 → 每一份記著寫它的那一台，沒有記的讀出來是沒有', async () => {
      const { a, b, space } = await start()
      const who = (text: string | undefined): string => opened(text).device ?? '-'
      const last = (): string => who(space.kept.at(-1))
      const did = (device: DeviceCopy, n: number): void => {
        writeOk(device, add(device.file.ledger, 'entry', entryOf(`裝${n}`, `第 ${n} 筆`)))
      }

      // 手機上傳，電腦選擇遠端，手機再上傳，電腦選擇本機，電腦還原手機的備份
      did(a, 1)
      await syncNow(a, space)
      const head = who(space.peek()?.body)
      did(b, 2)
      await syncNow(b, space, () => 'remote')
      const mineOut = last()
      did(a, 3)
      await syncNow(a, space)
      did(b, 4)
      await syncNow(b, space, () => 'local')
      const theirsOut = last()
      const own = who(backup(a))
      await restore(b, backup(a), space)
      const beforeRestore = last()
      const nobody = who(JSON.stringify(fileOf(GENESIS)))
      expect([head, mineOut, theirsOut, own, beforeRestore, nobody]).toEqual([
        PHONE,
        DESK,
        PHONE,
        PHONE,
        DESK,
        '-',
      ])
    })

    it('本裝置讀進一份其他裝置寫的、內容相同的檔案 → 寫它的那一台不在雜湊裡，沒有還沒同步的修改', () => {
      const stored = { file: fileOf(GENESIS, {}, [], PHONE), synced: hashOf(GENESIS, {}) }
      const device = deviceFrom(DESK, stored)
      expect('file' in device && !isDirty(device)).toBe(true)
    })

    it(`表「${X.tables.market.title}」的每一個情況 → 走了哪一條與每一處記下來的市場和例子相同`, async () => {
      expect(await keptTable(sync)).toEqual(X.tables.market.rows.map((r) => r.slice(1)))
    })

    it('採用遠端時故意不換掉記下來的市場 → 那一張表測得出來', async () => {
      const rows = await keptTable(cutSync('market'))
      expect(stable(rows)).not.toBe(stable(X.tables.market.rows.map((r) => r.slice(1))))
    })
  })

  describe('readFile', () => {
    it('最新檔、備份、匯出檔寫出來再讀回來 → 帳本相同', () => {
      expect(stable(opened(JSON.stringify(fileOf(GENESIS))).ledger)).toBe(stable(GENESIS))
    })

    it(`${X.format.newer.say} → 同步交回問題，遠端不動，本機那一筆還在、仍然是還沒同步的`, async () => {
      const space = spaceOf()
      const newer = { ...fileOf(GENESIS), format: X.format.newer.format }
      await space.write(JSON.stringify(newer), null)
      const before = space.peek()?.body
      const device = deviceOf(PHONE, GENESIS)
      writeOk(device, add(device.file.ledger, 'entry', entryOf('m1', '午餐', 120)))
      const went = wentOf(await syncNow(device, space))
      const kept = device.file.ledger.entries.some((e) => e.id === 'm1')
      expect([went, space.peek()?.body === before, kept, isDirty(device)]).toEqual([
        X.format.newer.problem,
        true,
        true,
        true,
      ])
    })

    it('格式比 1 舊、帶小數、寫成字串，或內容讀不成 JSON → 無法讀取', () => {
      const texts = [
        JSON.stringify({ ...fileOf(GENESIS), format: 0 }),
        JSON.stringify({ ...fileOf(GENESIS), format: 1.5 }),
        JSON.stringify({ ...fileOf(GENESIS), format: '1' }),
        '{"format":1,',
        'null',
      ]
      const said = texts.map((t) => {
        const read = readFile(t)
        return 'problem' in read ? say(read.problem) : '讀得出來'
      })
      expect(said).toEqual(texts.map(() => '無法讀取這個檔案'))
    })

    it('帳本有交易指到不存在的科目 → 交回帳本不合格，寫出有幾樣與第一樣是哪一個', () => {
      const ledger = { ...GENESIS, nodes: GENESIS.nodes.filter((n) => n.id !== 'bank') }
      const problems = ledgerProblems(ledger)
      const read = readFile(JSON.stringify({ ...fileOf(GENESIS), ledger }))
      const [first] = problems
      const counted = countedOf(problems)
        .map((m) => say(m))
        .join('、')
      const item = first
        ? `${say(labelOf(keyOf(first.kind, first.id)))}：${say(first.problem)}`
        : ''
      expect('problem' in read && say(read.problem)).toBe(`檔案裡的帳本不合格：${counted}。${item}`)
    })

    it('寫出來再讀回來 → 狀態相同', () => {
      const state = { era: ['甲'], goals: ['a@1', 'b@2'] }
      expect(stable(opened(JSON.stringify(fileOf(GENESIS, state))).state)).toBe(stable(state))
    })

    it('檔案裡沒有狀態 → 讀不出來', () => {
      const read = readFile(JSON.stringify({ format: 1, ledger: GENESIS }))
      expect('problem' in read && say(read.problem)).toBe('無法讀取這個檔案')
    })

    it('寫出來再讀回來 → 記下來的市場相同', () => {
      const text = JSON.stringify(fileOf(GENESIS, {}, keptMarked('甲')))
      expect(stable(opened(text).market)).toBe(stable(keptMarked('甲')))
    })

    it('檔案裡沒有記下來的市場這一塊 → 讀成空的', () => {
      expect(opened(JSON.stringify({ format: 1, ledger: GENESIS, state: {} })).market).toEqual([])
    })

    it('裝置存下來再讀回來 → 記下來的市場還在，有沒有還沒同步的不變', () => {
      const device = deviceOf(PHONE, GENESIS)
      setKept(device, '甲')
      const back = deviceFrom(PHONE, structuredClone(storedOf(device)))
      expect('file' in back && [markOfKept(back.file.market), isDirty(back)]).toEqual(['甲', false])
    })

    it('同一份內容讀兩次 → 交回同一個結果', () => {
      const text = JSON.stringify(fileOf(GENESIS, stateMarked('乙')))
      expect(readFile(text)).toBe(readFile(text))
    })
  })
})
