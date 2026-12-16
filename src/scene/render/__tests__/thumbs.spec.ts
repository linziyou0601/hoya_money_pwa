/** thumbs.ts 的測試：拍一張縮圖的取景、畫布的大小、釋放與放回；jsdom 沒有 WebGL，繪製器換成記下每一張的假繪製器 */

import type * as Three from 'three'
import type { Camera, Scene } from 'three'
import type { Mock } from 'vitest'

import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  SphereGeometry,
  Vector3,
} from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SCENE, THUMB } from '@/scene/settings'

import { paletteOf } from '../colors'
import { backOf } from '../stage'
import { thumbsOf } from '../thumbs'

/** 假的繪製器：建出的每一台，與畫過的每一張的場景與相機 */
const fake = vi.hoisted(() => ({
  renderers: new Array<{
    dispose: Mock<() => void>
    forceContextLoss: Mock<() => void>
    setSize: Mock<(width: number, height: number) => void>
  }>(),
  renders: new Array<{ scene: Scene; camera: Camera }>(),
}))

/** 換掉畫布的 2D 繪圖之前的那一個，每一個測試之後換回來 */
const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')

/**
 * 最後畫的那一張的正交相機。
 * @returns 相機，沒有畫過正交相機時沒有
 */
function lastCamera(): OrthographicCamera | undefined {
  const camera = fake.renders.at(-1)?.camera
  return camera instanceof OrthographicCamera ? camera : undefined
}

// three 的繪製器換成假的：畫布的大小照像素密度，畫一張時記下場景與相機
vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof Three>()

  // 假的繪製器
  class FakeRenderer {
    ratio = 1
    domElement = Object.assign(document.createElement('canvas'), {
      toDataURL: () => 'data:image/png;base64,',
    })
    dispose = vi.fn<() => void>()
    forceContextLoss = vi.fn<() => void>()
    setSize = vi.fn<(width: number, height: number) => void>((width, height) => {
      this.domElement.width = Math.floor(width * this.ratio)
      this.domElement.height = Math.floor(height * this.ratio)
    })
    constructor() {
      fake.renderers.push(this)
    }
    setPixelRatio(ratio: number): void {
      this.ratio = ratio
    }
    render(scene: Scene, camera: Camera): void {
      fake.renders.push({ scene, camera })
    }
  }
  return { ...three, WebGLRenderer: FakeRenderer }
})

// 畫布的 2D 繪圖換成假的：讀色票時每一個顏色是同一個像素，複製縮圖時什麼都不做
beforeEach(() => {
  const context = {
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    drawImage: () => undefined,
    fillRect: () => undefined,
    fillStyle: '',
    getImageData: () => ({ data: new Uint8ClampedArray([1, 2, 3, 255]) }),
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => context,
  })
})

// 換回原本的 2D 繪圖
afterEach(() => {
  if (original) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', original)
})

describe('thumbs.ts', () => {
  describe('thumbsOf', () => {
    it('拍一張 → 和繪製器同大的畫布，邊長是 size 乘上像素密度，拍完釋放一次性的形狀、放回原本的父物件', () => {
      const camera = thumbsOf(paletteOf())
      const parent = new Group()
      const box = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
      const released = vi.fn<() => void>()
      box.geometry.addEventListener('dispose', released)
      parent.add(box)
      const picture = camera.shot(box, { size: 64 })
      const ratio = window.devicePixelRatio || THUMB.ratio
      expect([picture.width, picture.height]).toEqual([64 * ratio, 64 * ratio])
      expect(released).toHaveBeenCalledTimes(1)
      expect(box.parent).toBe(parent)
    })

    it('沒有對準的點 → 視野是外框的半邊長除以 fill，半徑 1 的球半邊長約是 1；相機在外框的中心往相機方向的遠處', () => {
      const camera = thumbsOf(paletteOf())
      const ball = new Mesh(new SphereGeometry(1, 64, 32), new MeshBasicMaterial())
      ball.position.set(0, 3, 0)
      camera.shot(ball, { fill: 0.5 })
      const shot = lastCamera()
      expect(shot ? shot.right - shot.left : 0).toBeCloseTo((1 / 0.5) * 2, 1)
      const pivot = new Vector3(0, 3, 0).addScaledVector(
        backOf(SCENE.view.yaw, SCENE.view.pitch),
        THUMB.distance,
      )
      expect(shot?.position.distanceTo(pivot)).toBeCloseTo(0, 3)
    })

    it('對準一點 → 視野的半邊長是 half，畫面的中心是那一點', () => {
      const camera = thumbsOf(paletteOf())
      const box = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
      camera.shot(box, { focus: [0, 0.5, 0], half: 0.2, pitch: 0.1 })
      const shot = lastCamera()
      expect([shot?.left, shot?.right, shot?.top, shot?.bottom]).toEqual([-0.2, 0.2, 0.2, -0.2])
      const pivot = new Vector3(0, 0.5, 0).addScaledVector(
        backOf(SCENE.view.yaw, 0.1),
        THUMB.distance,
      )
      expect(shot?.position.distanceTo(pivot)).toBeCloseTo(0, 3)
    })

    it('dispose → 釋放繪製器與 WebGL 環境', () => {
      const camera = thumbsOf(paletteOf())
      const renderer = fake.renderers.at(-1)
      camera.dispose()
      expect(renderer?.dispose).toHaveBeenCalledTimes(1)
      expect(renderer?.forceContextLoss).toHaveBeenCalledTimes(1)
    })
  })
})
