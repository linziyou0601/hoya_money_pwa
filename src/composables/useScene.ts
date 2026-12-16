/** 場景的素材：第一次用到時讀頁面上的色票，建一組素材與一台縮圖的相機，整頁共用一份 */

import type { SceneKit } from '@/types/scene'

import { kitsOf } from '@/scene/assets/kits'
import { paletteOf } from '@/scene/render/colors'
import { thumbsOf } from '@/scene/render/thumbs'

/** 載入中或載入好的；載入失敗時清掉，下一次用到時再載入 */
let loading: Promise<SceneKit> | undefined

/**
 * 場景的素材：第一次呼叫時讀色票、建素材與縮圖的相機，之後交出同一份；色票照呼叫當下頁面上的顏色變數。
 * @returns 色票、素材與縮圖的相機
 * @throws 瀏覽器給不出畫布的 2D 繪圖或 WebGL 時
 */
export function useScene(): Promise<SceneKit> {
  loading ??= Promise.resolve()
    .then(() => {
      const palette = paletteOf()
      const kits = kitsOf(palette)
      return { camera: thumbsOf(palette), kits, palette }
    })
    .catch((error: unknown) => {
      loading = undefined
      throw error
    })
  return loading
}
