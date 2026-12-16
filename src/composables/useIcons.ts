/** 圖示的資料：第一次用到時載入每一個圖示集，交出一個圖示的邊長與每一段路徑，與 3D 的徽章用的實心形狀 */

import { shallowRef } from 'vue'

import type { IconId, IconPath, IconSet, IconVariant } from '@/types/parts'
import type { IconShapeOf } from '@/types/scene'
import type { IconIndex } from '@/types/widgets'

import hoyaUrl from '@/assets/icons/hoya.json?url'
import phosphorUrl from '@/assets/icons/phosphor.json?url'
import { isRecord } from '@/utils/ledger/value'

/** 每一個圖示集的網址 */
const URLS = [phosphorUrl, hoyaUrl]

/** 載入中或載入好的；載入失敗時清掉，下一次用到時再載入 */
let loading: Promise<void> | undefined

/** 載入好的圖示集：名稱的開頭 → 圖示集 */
const sets = shallowRef<Record<string, IconSet>>({})

/**
 * 讀進來的資料是一個圖示集：有名稱的開頭、邊長、每一種變體與每一個圖示的說明。
 * @param value 讀進來的資料
 * @returns 是圖示集時是 true
 */
function isIconSet(value: unknown): value is IconSet {
  return (
    isRecord(value) &&
    typeof value.set === 'string' &&
    typeof value.box === 'number' &&
    isRecord(value.shapes) &&
    Array.isArray(value.meta)
  )
}

/**
 * 讀一個圖示集。
 * @param url 網址
 * @returns 圖示集
 * @throws 讀到的資料缺圖示集的欄位時
 */
async function fetchSet(url: string): Promise<IconSet> {
  const response = await fetch(url)
  const data: unknown = await response.json()
  if (!isIconSet(data)) throw new Error(`not an icon set: ${url}`)
  return data
}

/**
 * 載入每一個圖示集，載入過的不再載入。
 * @returns 載入完時完成
 * @throws 讀不到檔或讀到的資料缺圖示集的欄位時
 */
export function loadIcons(): Promise<void> {
  loading ??= Promise.all(URLS.map(fetchSet)).then(
    (list) => {
      sets.value = Object.fromEntries(list.map((icons) => [icons.set, icons]))
    },
    (error: unknown) => {
      loading = undefined
      throw error
    },
  )
  return loading
}

/**
 * 挑圖示用的資料：自己的與 Phosphor 的每一個圖示的說明，由載入好的圖示集讀出來。
 * @returns 資料，還沒載入好時兩邊都是空的
 */
export function iconIndex(): IconIndex {
  const { hoya, ph } = sets.value
  return { meta: ph?.meta ?? [], own: hoya?.meta ?? [] }
}

/**
 * 圖示的形狀：開始載入，交出讀形狀的函式；圖示集沒有畫那一個圖示的線條時用實心的。
 * @returns 名稱與變體 → 邊長與每一段路徑，還沒載入好或沒有這個圖示時是沒有
 */
export function useIcons(): (
  id: IconId,
  variant: IconVariant,
) => { box: number; paths: IconPath[] } | undefined {
  loadIcons().catch(() => undefined)
  return (id, variant) => {
    const [set = '', name = ''] = id.split(':')
    const icons = sets.value[set]
    const paths = icons?.shapes[variant]?.[name] ?? icons?.shapes.fill?.[name]
    return icons && paths ? { box: icons.box, paths } : undefined
  }
}

/**
 * 實心圖示的形狀：開始載入，3D 的徽章用它。
 * @returns 名稱 → 邊長與每一段路徑，還沒載入好或沒有這個圖示時是沒有
 */
export function useSolidIcons(): IconShapeOf {
  const shapeOf = useIcons()
  return (id) => shapeOf(id, 'fill')
}
