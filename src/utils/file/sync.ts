/** 同步：本機與儲存空間的最新檔二選一整份，只有一邊修改時整份上傳或整份採用遠端的，兩邊都修改了時由人選擇，被換掉的那一邊先存成備份。比對兩本帳時用每一樣東西的識別與差異 */

import type {
  DeviceCopy,
  SaveFile,
  StorageSpace,
  SyncRoute,
  SyncSide,
  SyncStep,
} from '@/types/file'
import type { Ledger } from '@/types/ledger'
import type { Message } from '@/types/message'

import { ITEM_KINDS, SETTINGS } from '@/constants/write'
import { literal } from '@/utils/ledger/message'
import { itemIdOf, itemNameOf, itemsOf } from '@/utils/write/check'

import { backup } from './device'
import { hashOf, stable } from './hash'
import { fileOf, readFile } from './saveFile'

/** 一次同步最多從頭再來幾次 */
const ATTEMPTS = 5

/**
 * 帳本的設定：帳本有的那幾個鍵。
 * @param ledger 帳本
 * @returns 設定
 */
function settingsOf(ledger: Ledger): Record<string, unknown> {
  return Object.fromEntries(SETTINGS.filter((k) => k in ledger).map((k) => [k, ledger[k]]))
}

/**
 * 採用遠端的：帳本、狀態與記下來的市場一起換掉，裝置的名稱不動。
 * @param device 裝置，原地換掉它的檔案
 * @param remote 遠端的檔案
 * @param synced 遠端的帳本與狀態的雜湊
 */
function adopt(device: DeviceCopy, remote: SaveFile, synced: string): void {
  device.file = fileOf(remote.ledger, remote.state, remote.market, device.file.device)
  device.synced = synced
}

/**
 * 一樣東西的識別：種類與它在那一種裡的識別相接。
 * @param kind 種類，帳本的設定是 ledger
 * @param id 識別
 * @returns 識別
 */
export function keyOf(kind: string, id: string): string {
  return `${kind}:${id}`
}

/**
 * 一樣東西的識別裡的種類。
 * @param key 識別
 * @returns 種類
 */
export function kindOf(key: string): string {
  return key.slice(0, key.indexOf(':'))
}

/**
 * 一樣東西的識別裡，它在那一種裡的識別。
 * @param key 識別
 * @returns 那一種裡的識別
 */
export function idOf(key: string): string {
  return key.slice(key.indexOf(':') + 1)
}

/**
 * 一樣東西的名稱：種類的名稱與識別，帳本的設定只有種類的名稱。
 * @param key 識別
 * @returns 一句字，不知道的種類原樣寫出識別
 */
export function labelOf(key: string): Message {
  const name = kindOf(key)
  const kind = name === 'ledger' ? name : ITEM_KINDS.find((k) => k === name)
  return kind ? itemNameOf(kind, idOf(key)) : literal(key)
}

/**
 * 帳本裡的每一樣東西：識別與內容，帳本的設定是 ledger: 那一樣。
 * @param ledger 帳本
 * @returns 識別 → 內容
 */
export function recordsOf(ledger: Ledger): Map<string, unknown> {
  const records = new Map<string, unknown>()
  for (const kind of ITEM_KINDS)
    for (const item of itemsOf(ledger, kind)) records.set(keyOf(kind, itemIdOf(kind, item)), item)
  records.set(keyOf('ledger', ''), settingsOf(ledger))
  return records
}

/**
 * 兩本帳差在哪幾樣：兩邊都修改了要人選的時候，畫面用它列出差在哪裡。
 * @param a 帳本甲
 * @param b 帳本乙
 * @returns 只在一邊有的與兩邊內容不同的每一樣的識別
 */
export function changedOf(a: Ledger, b: Ledger): Set<string> {
  const before = recordsOf(a)
  const after = recordsOf(b)
  const changed = new Set<string>()

  // 同一個物件沒有變，其餘的比內容
  for (const [key, item] of before) {
    const other = after.get(key)
    if (!after.has(key) || (other !== item && stable(other) !== stable(item))) changed.add(key)
  }
  for (const key of after.keys()) if (!before.has(key)) changed.add(key)
  return changed
}

/**
 * 同步一次：每碰一次儲存空間交出一步，其他裝置的動作可以穿插在每一步之間。記號只在這一次同步裡用，寫入時帶著剛才讀到的記號，中間被其他裝置改過就寫不進去。
 * @param device 裝置，原地換掉它的檔案與上一次同步時的雜湊
 * @param space 儲存空間
 * @param choose 兩邊都修改了時選擇哪一邊，交回沒有時是還沒選
 * @yields 這一步碰了儲存空間的哪一個動作
 * @returns 走了哪一條，遠端的檔案讀不出來時是問題
 */
export async function* sync(
  device: DeviceCopy,
  space: StorageSpace,
  choose?: (device: DeviceCopy, remote: SaveFile) => SyncSide | undefined,
): AsyncGenerator<SyncStep, SyncRoute | { problem: Message }> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const head = await space.read()
    yield 'read'

    // 遠端有檔案：兩邊一樣、只有遠端改了、兩邊都改了，各走一條
    let chose = false
    if (head) {
      const read = readFile(head.body)
      if ('problem' in read) return read
      const remote = read.file
      const remoteHash = hashOf(remote.ledger, remote.state)
      const localHash = hashOf(device.file.ledger, device.file.state)
      if (remoteHash === localHash) {
        device.synced = localHash
        return 'same'
      }
      if (localHash === device.synced) {
        adopt(device, remote, remoteHash)
        return 'adoptRemote'
      }

      // 兩邊都改了：要人選，被換掉的那一邊先存成備份，遠端的那一份原樣存，記的是寫它的那一台
      if (remoteHash !== device.synced) {
        const side = choose?.(device, remote)
        if (!side) return 'needsChoice'
        await space.keep(side === 'remote' ? backup(device) : head.body)
        yield 'backup'

        // 選了遠端：存備份的當中本機又記了東西時，那一份備份不含它，從頭再來
        if (side === 'remote') {
          if (hashOf(device.file.ledger, device.file.state) !== localHash) continue
          adopt(device, remote, remoteHash)
          return 'choseRemote'
        }
        chose = true
      }
    }

    // 只有本機改了，或選了本機：整份上傳，遠端又變了時從頭再來，要選擇的再詢問一次
    const sent = device.file
    let written: { tag: string } | undefined
    try {
      written = await space.write(backup(device), head ? head.tag : null)
    } catch {
      yield 'writeInterrupted'
      return 'interrupted'
    }
    yield written ? 'written' : 'rejected'
    if (!written) continue

    // 上傳之後再讀一次記號，確認真的存進去了
    const again = await space.read()
    yield 'verified'
    if (!again || again.tag !== written.tag) continue
    device.synced = hashOf(sent.ledger, sent.state)
    return chose ? 'choseLocal' : 'upload'
  }
  return 'tooManyRetries'
}

/**
 * 同步一次，一口氣做完。
 * @param device 裝置，原地換掉它的檔案與上一次同步時的雜湊
 * @param space 儲存空間
 * @param choose 兩邊都修改了時選擇哪一邊，交回沒有時是還沒選
 * @returns 走了哪一條，遠端的檔案讀不出來時是問題
 */
export async function syncNow(
  device: DeviceCopy,
  space: StorageSpace,
  choose?: (device: DeviceCopy, remote: SaveFile) => SyncSide | undefined,
): Promise<SyncRoute | { problem: Message }> {
  const steps = sync(device, space, choose)
  let step = await steps.next()
  while (!step.done) step = await steps.next()
  return step.value
}
