/** 黏土縮圖：一台離開畫面的正交相機，替任何一個黏土物件拍一張透明底的縮圖；和舞台同一組光、偏航與俯仰，光取 lightsOf，相機的數值取 THUMB，同一個繪製器重複使用，一台相機拍每一張縮圖 */

import type { Matrix4Tuple, Object3D } from 'three'

import {
  Box3,
  Group,
  InterleavedBufferAttribute,
  Mesh,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'

import type { ScenePalette, ThumbAxes, ThumbCamera, ThumbShot } from '@/types/scene'

import { SCENE, THUMB } from '@/scene/settings'

import { release } from './clay'
import { backOf, lightsOf } from './stage'

/**
 * 相機的方向：back 指向相機，right 與 up 是畫面的右方與上方；偏航和舞台相同，俯仰預設和舞台相同，頭貼這一些取景給比較平的俯仰。
 * @param pitch 俯仰，單位是弧度
 * @returns 單位向量
 */
function axesOf(pitch: number = SCENE.view.pitch): ThumbAxes {
  const back = backOf(SCENE.view.yaw, pitch)
  const right = new Vector3(0, 1, 0).cross(back).normalize()
  return { back, right, up: back.clone().cross(right) }
}

/**
 * 物件放進一個暫時的支架：正對相機時，相機在偏航 yaw 的方向，物件也轉同樣的角度。
 * @param object 要拍或要量的物件
 * @param frontal 為 true 時支架轉到正對相機
 * @returns 算好世界矩陣的支架，以及把物件放回原本的父物件的函式，原本沒有父物件時留在外面
 */
function mount(object: Object3D, frontal: boolean): { holder: Group; restore: () => void } {
  const parent = object.parent
  const holder = new Group()
  holder.add(object)
  holder.rotation.y = frontal ? SCENE.view.yaw : 0
  holder.updateMatrixWorld(true)
  const restore = (): void => {
    holder.remove(object)
    parent?.add(object)
  }
  return { holder, restore }
}

/**
 * 物件投影到畫面上的外框：每一個頂點投影到 right、up 兩軸，取最小與最大。
 * @param holder 已經算好世界矩陣的支架
 * @param axes 畫面的右方與上方
 * @returns 兩軸的範圍與三維外框的中心
 */
function outlineOf(
  holder: Object3D,
  axes: Pick<ThumbAxes, 'right' | 'up'>,
): { x: [number, number]; y: [number, number]; centre: Vector3 } {
  // 世界矩陣和畫面的一軸合成一組係數：頂點 x、y、z 投影到那一軸是 x·a + y·b + z·c + d，矩陣是行優先
  const { right, up } = axes
  const x: [number, number] = [Infinity, -Infinity]
  const y: [number, number] = [Infinity, -Infinity]
  const vertex = new Vector3()
  const along = (e: Matrix4Tuple, axis: Vector3): [number, number, number, number] => [
    e[0] * axis.x + e[1] * axis.y + e[2] * axis.z,
    e[4] * axis.x + e[5] * axis.y + e[6] * axis.z,
    e[8] * axis.x + e[9] * axis.y + e[10] * axis.z,
    e[12] * axis.x + e[13] * axis.y + e[14] * axis.z,
  ]

  // 每一個網格的頂點：群組本身沒有頂點；交錯或正規化的頂點照原樣換到世界座標，其餘直接讀陣列，每一個頂點三次乘加就投影到一軸
  holder.traverse((mesh) => {
    const position = mesh instanceof Mesh ? mesh.geometry.attributes.position : undefined
    if (!position) return
    const plain =
      !(position instanceof InterleavedBufferAttribute) &&
      !position.normalized &&
      position.itemSize === 3
    const [ax, ay] = [along(mesh.matrixWorld.elements, right), along(mesh.matrixWorld.elements, up)]
    const array = position.array
    for (let index = 0; index < position.count; index += 1) {
      let across: number
      let upward: number
      if (plain) {
        const [px, py, pz] = [
          array[index * 3] ?? 0,
          array[index * 3 + 1] ?? 0,
          array[index * 3 + 2] ?? 0,
        ]
        across = px * ax[0] + py * ax[1] + pz * ax[2] + ax[3]
        upward = px * ay[0] + py * ay[1] + pz * ay[2] + ay[3]
      } else {
        vertex.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld)
        across = vertex.dot(right)
        upward = vertex.dot(up)
      }
      x[0] = Math.min(x[0], across)
      x[1] = Math.max(x[1], across)
      y[0] = Math.min(y[0], upward)
      y[1] = Math.max(y[1], upward)
    }
  })
  return { x, y, centre: new Box3().setFromObject(holder).getCenter(new Vector3()) }
}

/**
 * 外框的半邊長：寬與高取大的一邊的一半。
 * @param bounds 外框在畫面上的範圍
 * @param bounds.x 右方的最小與最大
 * @param bounds.y 上方的最小與最大
 * @returns 半邊長
 */
function halfOf(bounds: { x: readonly [number, number]; y: readonly [number, number] }): number {
  return Math.max(bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0]) / 2
}

/**
 * 建一台縮圖相機：一台透明底、保留畫面緩衝的繪製器，像素密度照裝置，一個 CSS 像素對到幾個實際的像素，讀不到時用 THUMB.ratio；和舞台同一組光，太陽離原點 THUMB.sun。
 * @param palette 色票，paletteOf 讀出的
 * @returns 拍一張與釋放
 */
export function thumbsOf(palette: ScenePalette): ThumbCamera {
  // 繪製器、場景、正交相機與光
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(window.devicePixelRatio || THUMB.ratio)
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, THUMB.near, THUMB.far)
  scene.add(...lightsOf(palette, THUMB.sun))

  // 拍一張：沒有 focus 時畫面依物件投影的外框置中，視野半邊長是 half，沒有 half 時是外框的半邊長除以 fill；focus 給了時對準那一點，視野半邊長是 half，裁出頭貼這一些局部
  const shot = (
    object: Object3D,
    { size = THUMB.size, fill = THUMB.fill, focus, half, frontal = false, pitch }: ThumbShot = {},
  ): HTMLCanvasElement => {
    // 放上支架、量投影的外框，支點是對準的點，沒有時是外框的中心
    renderer.setSize(size, size, false)
    const { holder, restore } = mount(object, frontal)
    const { back, right, up } = axesOf(pitch)
    scene.add(holder)
    const bounds = outlineOf(holder, { right, up })
    const pivot = focus ? new Vector3(...focus) : bounds.centre

    // 畫面的中心：對準一點時是那一點，其餘是投影外框的中心，座標以支點為原點
    const [centreX, centreY] = focus
      ? [0, 0]
      : [
          (bounds.x[0] + bounds.x[1]) / 2 - pivot.dot(right),
          (bounds.y[0] + bounds.y[1]) / 2 - pivot.dot(up),
        ]
    const span = half ?? halfOf(bounds) / fill
    Object.assign(camera, {
      left: centreX - span,
      right: centreX + span,
      top: centreY + span,
      bottom: centreY - span,
    })

    // 相機在支點往相機方向的遠處，和舞台同一個偏航，俯仰依這一張
    camera.position.copy(pivot).addScaledVector(back, THUMB.distance)
    camera.up.set(0, 1, 0)
    camera.lookAt(pivot)
    camera.updateProjectionMatrix()

    // 拍下來複製到一張放在記憶體裡的 2D 畫布，再把支架由場景移除、物件放回原來的父物件；留在畫布上，一頁拍幾百張時省下 PNG 的編碼與解碼
    renderer.render(scene, camera)
    const picture = document.createElement('canvas')
    Object.assign(picture, {
      width: renderer.domElement.width,
      height: renderer.domElement.height,
    })
    const ink = picture.getContext('2d', { willReadFrequently: true })
    if (!ink) throw new Error('no 2d canvas')
    ink.drawImage(renderer.domElement, 0, 0)
    scene.remove(holder)
    restore()

    // 拍完用不到的物件，釋放它一次性的幾何與材質，快取來的留著
    release(object)
    return picture
  }

  // 釋放繪製器與它的 WebGL 環境
  const dispose = (): void => {
    renderer.dispose()
    renderer.forceContextLoss()
  }

  // 交出拍一張與釋放
  return Object.freeze({ shot, dispose })
}
