/** 測試用的儲存空間：照儲存空間的介面在記憶體裡存最新檔與備份，故障照機率發生，亂數由外面交進來 */

import type { Backup, StorageHead, StorageSpace } from '@/types/file'

import type { Random } from './random'

/** 儲存空間的故障：每一種故障的機率，或打開的做法，測試可以在中途改 */
export interface SpaceFaults {
  /** 寫入時完全不比對記號 */
  uncond?: boolean
  /** 寫入時接受前一版的記號：比對和寫入之間有空隙 */
  race?: boolean
  /** 讀到前一版的機率 */
  lag?: number
  /** 沒寫上就中斷的機率 */
  drop?: number
  /** 回報成功卻沒存的機率 */
  silent?: number
  /** 寫上了卻回報失敗的機率 */
  ghost?: number
}

/** 模擬的儲存空間：介面之外，測試看得到最新檔與每一份備份 */
export interface SimulatedSpace extends StorageSpace {
  /** 最新檔，還沒有時是沒有 */
  peek: () => StorageHead | undefined
  /** 每一份備份的內容，由舊到新 */
  kept: string[]
}

/** 備份最多留幾份，多的由最舊的刪 */
const KEEP_LIMIT = 20

/**
 * 建一個空的儲存空間。亂數照用到的順序取：讀的時候在開了讀到前一版、而且有前一版時取一個，寫的時候每一次取一個。
 * @param faults 故障，每一次動作時讀，測試可以在中途改
 * @param random 亂數的來源
 * @returns 儲存空間
 */
export function spaceOf(faults: SpaceFaults = {}, random: Random = Math.random): SimulatedSpace {
  let head: StorageHead | undefined
  let previous: StorageHead | undefined
  let written = 0
  let keptCount = 0
  const kept: string[] = []
  const ids: string[] = []
  return {
    drop: async (id) => {
      const i = ids.indexOf(id)
      if (i < 0) return false
      ids.splice(i, 1)
      kept.splice(i, 1)
      return true
    },
    keep: async (body) => {
      kept.push(body)
      ids.push(`k${++keptCount}`)
      if (kept.length > KEEP_LIMIT) {
        kept.shift()
        ids.shift()
      }
      return `k${keptCount}`
    },
    kept,
    list: async (): Promise<Backup[]> => ids.map((id, i) => ({ body: kept[i] ?? '', id })),
    peek: () => head && { ...head },
    read: async () => {
      if (faults.lag && previous && random() < faults.lag) return { ...previous }
      return head && { ...head }
    },
    write: async (body, expected) => {
      const x = random()
      const drop = faults.drop ?? 0
      const silent = drop + (faults.silent ?? 0)
      const ghost = silent + (faults.ghost ?? 0)
      if (x < drop) throw new Error('dropped before writing')
      if (x < silent) return { tag: `s${++written}` }

      // 記號不符時寫不進去，寫上之後照機率回報失敗
      const current = head ? head.tag : null
      const accepted =
        faults.uncond || expected === current || (faults.race && previous?.tag === expected)
      if (!accepted) return undefined
      previous = head
      head = { body, tag: `t${++written}` }
      if (x < ghost) throw new Error('written but reported as failed')
      return { tag: head.tag }
    },
  }
}
