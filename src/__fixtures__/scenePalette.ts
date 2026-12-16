/** 測試用的場景的色票：讀的時候把畫布換成每一個顏色都塗成同一個像素的假畫布，讀完換回來 */

import type { ScenePalette } from '@/types/scene'

import { paletteOf } from '@/scene/render/colors'

/**
 * 每一個顏色都是 #010203 的色票。
 * @returns 色票
 */
export function fakePalette(): ScenePalette {
  const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')
  const fake = {
    fillRect: () => undefined,
    fillStyle: '',
    getImageData: () => ({ data: new Uint8ClampedArray([1, 2, 3, 255]) }),
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => fake,
  })
  const palette = paletteOf()
  if (original) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', original)
  else Reflect.deleteProperty(HTMLCanvasElement.prototype, 'getContext')
  return palette
}
