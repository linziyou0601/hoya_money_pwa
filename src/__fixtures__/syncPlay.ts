/** 測試用的同步：走了哪一條、每一步與選的那一邊在例子裡的字，一筆虛構的交易，讀檔、寫入與一口氣同步完的小工具，與故意弄壞的同步和儲存空間 */

import type {
  DeviceCopy,
  SaveFile,
  StorageHead,
  StorageSpace,
  SyncRoute,
  SyncSide,
  SyncStep,
} from '@/types/file'
import type { Ledger } from '@/types/ledger'
import type { Message } from '@/types/message'
import type { WorldState } from '@/types/world'
import type { AddResult, WriteResult } from '@/types/write'

import { write } from '@/utils/file/device'
import { readFile } from '@/utils/file/saveFile'
import { sync } from '@/utils/file/sync'

import { say } from './say'

/** 兩邊都修改了時選擇哪一邊，交回沒有時是還沒選 */
export type Choose = (device: DeviceCopy, remote: SaveFile) => SyncSide | undefined

/** 同步走完交回的：走了哪一條，或讀不出遠端時的問題 */
export type SyncEnd = SyncRoute | { problem: Message }

/** 同步的做法：真的，或故意弄壞的 */
export type SyncImpl = (
  device: DeviceCopy,
  space: StorageSpace,
  choose?: Choose,
) => AsyncGenerator<SyncStep, SyncEnd>

/** 走了哪一條在例子裡的字 */
const ROUTE_WORDS: Record<SyncRoute, string> = {
  adoptRemote: '採用遠端',
  choseLocal: '選擇本機',
  choseRemote: '選擇遠端',
  interrupted: '中斷',
  needsChoice: '需要選擇',
  same: '相同',
  tooManyRetries: '重試太多次',
  upload: '上傳',
}

/** 每一步在例子裡的字 */
export const STEP_WORDS: Record<SyncStep, string> = {
  backup: '備份',
  read: '讀',
  rejected: '被拒絕',
  verified: '確認',
  writeInterrupted: '寫入中斷',
  written: '寫上',
}

/** 兩邊都修改了時選的那一邊在例子裡的字 */
export const SIDE_WORDS: Record<SyncSide, string> = { local: '本機', remote: '遠端' }

/**
 * 例子裡選的那一邊。
 * @param word 例子裡的字
 * @returns 那一邊，例子沒有選時是沒有
 */
export function sideOf(word: unknown): SyncSide | undefined {
  return word === SIDE_WORDS.local ? 'local' : word === SIDE_WORDS.remote ? 'remote' : undefined
}

/**
 * 同步走完交回的寫成例子裡的字。
 * @param end 走了哪一條，或問題
 * @returns 例子裡的字，問題照正體中文換成字
 */
export function wentOf(end: SyncEnd): string {
  return typeof end === 'string' ? ROUTE_WORDS[end] : say(end.problem)
}

/**
 * 一筆活存付給娛樂的交易。
 * @param id 識別
 * @param note 備註
 * @param amount 金額
 * @returns 交易的內容
 */
export function entryOf(id: string, note: string, amount = 100): Record<string, unknown> {
  return {
    at: '2026-12-07T04:10:00.000Z',
    id,
    lines: [{ amount, from: 'bank', to: 'fun', unit: 'TWD' }],
    note,
  }
}

/**
 * 讀一份一定讀得出來的檔案。
 * @param text 檔案的內容
 * @returns 檔案
 * @throws 沒有內容或讀不出來時
 */
export function opened(text: string | undefined): SaveFile {
  const read = readFile(text ?? '')
  if ('problem' in read) throw new Error(say(read.problem))
  return read.file
}

/**
 * 套用一定寫得進去的寫入。
 * @param device 裝置
 * @param result 寫入的結果
 * @param state 和帳本一起換上的狀態
 * @returns 新的帳本
 * @throws 寫入有問題時
 */
export function writeOk(
  device: DeviceCopy,
  result: AddResult | WriteResult,
  state?: WorldState,
): Ledger {
  if ('problems' in result) throw new Error(result.problems.map(say).join('；'))
  write(device, result, state)
  return result.ledger
}

/**
 * 一次同步一口氣做完。
 * @param steps 同步
 * @returns 走了哪一條，或問題
 */
export async function drain(steps: AsyncGenerator<SyncStep, SyncEnd>): Promise<SyncEnd> {
  let step = await steps.next()
  while (!step.done) step = await steps.next()
  return step.value
}

/**
 * 故意弄壞的同步：採用遠端的時候不換掉狀態，或不換掉記下來的市場。真的同步改的是一台替身，每一步之前替身換成裝置現在的樣子，之後把採用的遠端換回裝置，留下的那一塊照舊。
 * @param field 不換掉的那一塊
 * @returns 同步的做法
 */
export function cutSync(field: 'market' | 'state'): SyncImpl {
  return async function* (device, space, choose) {
    const stand: DeviceCopy = { file: device.file, synced: device.synced }
    const steps = sync(stand, space, choose)
    for (;;) {
      stand.file = device.file
      stand.synced = device.synced
      const step = await steps.next()

      // 替身換了檔案：採用了遠端的，留下的那一塊照裝置原來的
      if (stand.file !== device.file) {
        device.file =
          field === 'state'
            ? { ...stand.file, state: device.file.state }
            : { ...stand.file, market: device.file.market }
      }
      device.synced = stand.synced
      if (step.done) return step.value
      yield step.value
    }
  }
}

/**
 * 故意弄壞的儲存空間：寫入回報成功之後的下一次讀不碰儲存空間，交回剛才寫的內容與回報的記號，上傳之後的確認一定相符。每一台裝置各包一層。
 * @param space 儲存空間
 * @returns 包過的儲存空間
 */
export function skipVerify(space: StorageSpace): StorageSpace {
  let echoed: StorageHead | undefined
  return {
    ...space,
    read: async () => {
      const head = echoed
      echoed = undefined
      return head ?? space.read()
    },
    write: async (body, expected) => {
      const written = await space.write(body, expected)
      echoed = written && { body, tag: written.tag }
      return written
    },
  }
}

/**
 * 故意弄壞的儲存空間：存備份時交回識別卻沒有存。
 * @param space 儲存空間
 * @returns 包過的儲存空間
 */
export function skipBackup(space: StorageSpace): StorageSpace {
  return { ...space, keep: async () => 'skipped' }
}
