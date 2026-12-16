/** useScene.ts 的測試：第一次呼叫時讀色票、建素材與縮圖的相機，之後交出同一份，讀不出來時下一次再讀；jsdom 沒有 WebGL，繪製器換成假的 */

import type * as Three from 'three'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { useScene } from '../useScene'

/** 換掉畫布的 2D 繪圖之前的那一個，每一個測試之後換回來 */
const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')

/**
 * 畫布的 2D 繪圖：有給時每一個顏色是同一個像素，沒有給時讀不出畫布。
 * @param readable 讀得出畫布
 */
function stubCanvas(readable: boolean): void {
  const context = {
    fillRect: () => undefined,
    fillStyle: '',
    getImageData: () => ({ data: new Uint8ClampedArray([1, 2, 3, 255]) }),
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => (readable ? context : null),
  })
}

// three 的繪製器換成假的：設定與釋放都不做事
vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof Three>()

  // 假的繪製器
  class FakeRenderer {
    domElement = document.createElement('canvas')
    dispose = (): void => undefined
    forceContextLoss = (): void => undefined
    setPixelRatio = (): void => undefined
    setSize = (): void => undefined
  }
  return { ...three, WebGLRenderer: FakeRenderer }
})

// 換回原本的 2D 繪圖
afterEach(() => {
  if (original) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', original)
})

describe('useScene.ts', () => {
  describe('useScene', () => {
    it('讀不出畫布 → 拋出錯誤；下一次呼叫 → 再讀一次，讀得出來時交出色票、素材與縮圖的相機', async () => {
      stubCanvas(false)
      await expect(useScene()).rejects.toThrow('no 2d canvas')
      stubCanvas(true)
      const scene = await useScene()
      expect(scene.kits.palette).toBe(scene.palette)
      expect(typeof scene.camera.shot).toBe('function')
    })

    it('呼叫兩次 → 交出同一份', async () => {
      stubCanvas(true)
      expect(useScene()).toBe(useScene())
      expect(await useScene()).toBe(await useScene())
    })
  })
})
