/** 裝置上存的：本機完整的那一份檔案與上一次同步時的雜湊，裝置的名稱在檔案裡。寫入、存下來與讀回來、備份與還原都在這裡 */

import type { DeviceCopy, SaveFile, StorageSpace } from '@/types/file'
import type { Ledger } from '@/types/ledger'
import type { Message } from '@/types/message'
import type { WorldState } from '@/types/world'
import type { AddResult, WriteResult } from '@/types/write'

import { hashOf } from './hash'
import { fileOf, readFile } from './saveFile'

/**
 * 一台剛同步完的裝置：本機的那一份和上一次同步時的內容相同。
 * @param name 裝置的名稱
 * @param ledger 帳本
 * @param state 狀態
 * @returns 裝置上存的
 */
export function deviceOf(name: string, ledger: Ledger, state: WorldState = {}): DeviceCopy {
  return { file: fileOf(ledger, state, [], name), synced: hashOf(ledger, state) }
}

/**
 * 本機有沒有還沒同步的修改：現在的帳本與狀態的雜湊和上一次同步時的不同。
 * @param device 裝置
 * @returns 有還沒同步的修改時是 true
 */
export function isDirty(device: DeviceCopy): boolean {
  return hashOf(device.file.ledger, device.file.state) !== device.synced
}

/**
 * 套用寫入的結果：寫入成功時換掉本機的帳本，狀態有交進來時一起換掉，上一次同步時的雜湊不動。
 * @param device 裝置，原地換掉它的檔案
 * @param result 寫入的結果
 * @param state 和帳本一起換上的狀態，沒有交進來時狀態不動
 * @returns 寫入的結果
 */
export function write<R extends AddResult | WriteResult>(
  device: DeviceCopy,
  result: R,
  state?: WorldState,
): R {
  if ('ledger' in result)
    device.file = {
      ...device.file,
      ledger: result.ledger,
      ...(state === undefined ? {} : { state }),
    }
  return result
}

/**
 * 裝置上要存下來的那一份：之後的寫入換掉的是裝置的檔案，這一份不動。
 * @param device 裝置
 * @returns 檔案與上一次同步時的雜湊
 */
export function storedOf(device: DeviceCopy): DeviceCopy {
  return { file: device.file, synced: device.synced }
}

/**
 * 讀回裝置上存的那一份：檔案通過和讀檔相同的檢查，上一次同步時的雜湊照存的。
 * @param name 這一台裝置的名稱
 * @param stored 存下來的那一份
 * @returns 裝置，或問題
 */
export function deviceFrom(name: string, stored: DeviceCopy): DeviceCopy | { problem: Message } {
  const read = readFile(JSON.stringify(stored.file))
  if ('problem' in read) return read
  const { ledger, market, state } = read.file
  return { file: fileOf(ledger, state, market, name), synced: stored.synced }
}

/**
 * 備份：本機的那一份寫成檔案的內容，記著本裝置的名稱。
 * @param device 裝置
 * @returns 檔案的內容
 */
export function backup(device: DeviceCopy): string {
  const { device: name, ledger, market, state } = device.file
  return JSON.stringify(fileOf(ledger, state, market, name))
}

/**
 * 還原：現在的這一份先存成備份，再整份換掉本機，裝置的名稱與上一次同步時的雜湊不動。
 * @param device 裝置，原地換掉它的檔案
 * @param text 要還原的檔案的內容
 * @param space 儲存空間
 * @returns 裝置，或問題
 */
export async function restore(
  device: DeviceCopy,
  text: string,
  space: StorageSpace,
): Promise<DeviceCopy | { problem: Message }> {
  const read = readFile(text)
  if ('problem' in read) return read

  // 存備份的當中本機又記了東西時再存一次，備份含有被換掉的每一筆
  let current: SaveFile
  do {
    current = device.file
    await space.keep(backup(device))
  } while (device.file !== current)
  const { ledger, market, state } = read.file
  device.file = fileOf(ledger, state, market, device.file.device)
  return device
}
