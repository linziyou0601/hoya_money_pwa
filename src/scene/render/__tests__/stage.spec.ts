/** stage.ts 的測試：指向相機的方向、黏土物件的光，與舞台的畫、取景、晝夜、視角、標籤、手勢、點選與釋放；jsdom 沒有 WebGL，繪製器換成記下每一張的假繪製器 */

import type * as Three from 'three'
import type { Camera, Scene } from 'three'
import type { Mock } from 'vitest'

import {
  BoxGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  ShaderMaterial,
  Vector3,
} from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SceneCell, StageEvent, StageLabel } from '@/types/scene'

import { CLAY, CONTROLS, LAYOUT, SCENE } from '@/scene/settings'

import { paletteOf } from '../colors'
import { centreOf } from '../hex'
import { heightOf } from '../land'
import { backOf, lightsOf, stageOf } from '../stage'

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

/** 標籤的字級 */
const SIZES = { island: 16, item: 12, sub: 10 }

/**
 * 版面上的一格，位置照軸座標算。
 * @param q 軸座標的 q
 * @param r 軸座標的 r
 * @param level 階，海是 -1
 * @returns 一格
 */
function cellOf(q: number, r: number, level: number): SceneCell {
  const [x, y] = centreOf(q, r)
  return { q, r, x, y, level, color: '#808080', region: 'a', plot: 0, picked: false }
}

/**
 * 最後畫的那一張的場景與正交相機。
 * @returns 場景與相機，沒有畫過時沒有
 */
function lastShot(): { scene: Scene; camera: OrthographicCamera } | undefined {
  const shot = fake.renders.at(-1)
  return shot && shot.camera instanceof OrthographicCamera
    ? { scene: shot.scene, camera: shot.camera }
    : undefined
}

/**
 * 最後畫的那一張裡，舞台這一批的物件群組：場景裡最後加進去的群組。
 * @returns 群組，沒有畫過時沒有
 */
function lastGroup(): Group | undefined {
  const found = lastShot()?.scene.children.filter((child) => child instanceof Group)
  const group = found?.at(-1)
  return group instanceof Group ? group : undefined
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

// 畫布的 2D 繪圖換成假的：讀色票時每一個顏色是同一個像素，接觸陰影的漸層什麼都不做；系統要求減少動態，計時不動畫
beforeEach(() => {
  const context = {
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    fillRect: () => undefined,
    fillStyle: '',
    getImageData: () => ({ data: new Uint8ClampedArray([1, 2, 3, 255]) }),
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => context,
  })
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
})

// 換回原本的 2D 繪圖與 matchMedia
afterEach(() => {
  if (original) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', original)
  vi.unstubAllGlobals()
})

describe('stage.ts', () => {
  describe('backOf', () => {
    it('偏航與俯仰都是 0 → 指向 +z；俯仰 90 度 → 指向正上；任何角度 → 單位向量', () => {
      expect(backOf(0, 0).toArray()).toEqual([0, 0, 1])
      const up = backOf(0, Math.PI / 2)
      expect(up.y).toBeCloseTo(1)
      expect(up.z).toBeCloseTo(0)
      expect(backOf(SCENE.view.yaw, SCENE.view.pitch).length()).toBeCloseTo(1)
    })
  })

  describe('lightsOf', () => {
    it('色票與距離 → 天光與太陽，強度取 CLAY，太陽在 SCENE.light.from 的方向、離原點 distance', () => {
      const [sky, sun] = lightsOf(paletteOf(), 30)
      expect(sky).toBeInstanceOf(HemisphereLight)
      expect(sun).toBeInstanceOf(DirectionalLight)
      expect([sky?.intensity, sun?.intensity]).toEqual([CLAY.sky, CLAY.sun])
      expect(sun?.position.length()).toBeCloseTo(30)
      const direction = new Vector3(...SCENE.light.from).normalize()
      expect(sun?.position.clone().normalize().distanceTo(direction)).toBeCloseTo(0)
    })
  })

  describe('stageOf', () => {
    it('還沒有畫過 → shoot 沒有圖，place 沒有標籤', () => {
      const stage = stageOf(paletteOf())
      expect(stage.shoot({ width: 320, height: 240 })).toBeUndefined()
      expect(stage.place({ sizes: SIZES })).toEqual([])
    })

    it('一批格子 → 每一階一片板，水面在地圖的中心；沒有畫布時 shoot 交出 PNG 的網址', () => {
      const stage = stageOf(paletteOf())
      stage.draw({ cells: [cellOf(0, 0, 1), cellOf(1, 0, 0), cellOf(0, 1, -1)] })
      expect(stage.shoot({ width: 320, height: 240 })).toMatch(/^data:image\/png/u)
      const slabs = lastGroup()?.children.filter(
        (child) => child instanceof Mesh && child.material instanceof ShaderMaterial,
      )
      expect(slabs?.length).toBe(2)
      const water = lastShot()?.scene.children.find(
        (child) => child instanceof Mesh && child.material instanceof ShaderMaterial,
      )
      expect(water?.position.y).toBe(SCENE.water.level)
    })

    it('取景 → 每一格的頂面都在相機的視野裡，四周留邊', () => {
      const stage = stageOf(paletteOf())
      const cells = [cellOf(0, 0, 2), cellOf(3, -1, 0), cellOf(-2, 2, 1)]
      stage.draw({ cells })
      stage.shoot({ width: 320, height: 240, ratio: 1, margin: 1 })
      const camera = lastShot()?.camera
      const projected = cells.map((cell) =>
        camera ? new Vector3(cell.x, heightOf(cell.level), cell.y).project(camera) : new Vector3(9),
      )
      expect(projected.every((point) => Math.abs(point.x) < 1 && Math.abs(point.y) < 1)).toBe(true)
    })

    it('沒有任何格子 → 一片海，沒有陸地的板', () => {
      const stage = stageOf(paletteOf())
      stage.draw({ cells: [] })
      expect(stage.shoot({ width: 100, height: 100 })).toMatch(/^data:image\/png/u)
      expect(lastGroup()?.children.length).toBe(0)
    })

    it('物件 → 站在格子的頂面之上 lift，放大到格子的尺寸、轉向，有陰影半徑時腳下一片陰影', () => {
      const stage = stageOf(paletteOf())
      const object = new Group()
      stage.draw({
        cells: [cellOf(0, 0, 1)],
        objects: [{ object, cell: [0, 0], lift: 0.1, scale: 2, turn: 90, shadow: 0.5 }],
      })
      const holder = object.parent
      expect(holder?.position.y).toBeCloseTo(heightOf(1) + 0.1 * LAYOUT.radius)
      expect(holder?.scale.x).toBeCloseTo(2 * LAYOUT.radius)
      expect(holder?.rotation.y).toBeCloseTo(Math.PI / 2)
      const blot = holder?.parent?.children.find(
        (child) => child instanceof Mesh && child.material instanceof MeshBasicMaterial,
      )
      expect(blot?.position.y).toBeCloseTo(heightOf(1) + SCENE.shadow.lift)
      expect(blot?.scale.x).toBeCloseTo(0.5 * LAYOUT.radius)
    })

    it('沒有站在格子上 → 平面的位置以格子半徑計，站在水面', () => {
      const stage = stageOf(paletteOf())
      const object = new Group()
      stage.draw({ cells: [cellOf(0, 0, 0)], objects: [{ object, at: [2, 1] }] })
      expect(object.parent?.position.toArray()).toEqual([
        2 * LAYOUT.radius,
        SCENE.water.level,
        LAYOUT.radius,
      ])
    })

    it('按鍵的視角指令 → 發出 view；縮放 → 視野照 CONTROLS.step 變小', () => {
      const events: StageEvent[] = []
      const stage = stageOf(paletteOf(), { emit: (...event) => events.push(event) })
      stage.draw({ cells: [cellOf(0, 0, 0)] })
      stage.shoot({ width: 320, height: 240 })
      const before = lastShot()?.camera
      const wide = before ? before.right - before.left : 0
      stage.steer('zoom', 1)
      stage.steer('turn', -1)
      stage.steer('home')
      expect(events).toEqual([['view'], ['view'], ['view']])
      stage.steer('zoom', 1)
      stage.shoot({ width: 320, height: 240 })
      const after = lastShot()?.camera
      expect(after ? after.right - after.left : 0).toBeCloseTo(wide / CONTROLS.step)
    })

    it('換了主要的時刻 → 發出 phase；方式沒有變 → 不發出', () => {
      const events: StageEvent[] = []
      const stage = stageOf(paletteOf(), { emit: (...event) => events.push(event) })
      stage.draw({ cells: [cellOf(0, 0, 0)] })
      stage.setSky('night')
      stage.setSky('night')
      expect(events).toEqual([['phase', 'night']])
    })

    it('標籤 → 依份量由大到小佔位置，疊在一起時往上下移，畫面外的不擺，一定要留的推回畫面裡', () => {
      const stage = stageOf(paletteOf())
      const far = 1e4
      const labels: StageLabel[] = [
        { kind: 'item', text: 'b', x: 0, y: 0, level: 0, weight: 1 },
        { kind: 'item', text: 'a', sub: 'sub', x: 0, y: 0, level: 0, weight: 2 },
        { kind: 'island', text: 'far', x: far, y: -far, level: 0, weight: 3, keep: true },
        { kind: 'island', text: 'gone', x: -far, y: far, level: 0, weight: 0 },
      ]
      stage.draw({ cells: [cellOf(0, 0, 0)], labels })
      stage.shoot({ width: 320, height: 240 })
      const placed = stage.place({ sizes: SIZES })
      expect(placed.map((one) => one.text)).toEqual(['far', 'a', 'b'])
      const [kept, first, second] = placed
      expect(kept?.x).toBeCloseTo(320 - (3 * SIZES.island * SCENE.label.wide + SCENE.label.pad) / 2)
      expect(first?.sub).toBe('sub')
      expect(first?.gap).toBeCloseTo(SIZES.sub * SCENE.label.tall)
      expect(second?.y).not.toBeCloseTo(first?.y ?? 0)
    })

    it('有畫布與 emit → 滾輪與點兩下發出 view，按住 Shift 拖曳旋轉，沒怎麼移動就放開時點到帶 pick 的物件發出 pick', () => {
      const canvas = Object.assign(document.createElement('canvas'), {
        setPointerCapture: () => undefined,
      })
      const events: StageEvent[] = []
      const stage = stageOf(paletteOf(), { canvas, emit: (...event) => events.push(event) })
      const object = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
      stage.draw({
        cells: [cellOf(0, 0, 0), cellOf(2, 0, 0)],
        objects: [{ object, cell: [0, 0], pick: ['holding', 'h1'] }],
      })
      expect(stage.shoot({ width: 320, height: 240 })).toBeUndefined()
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }))
      canvas.dispatchEvent(new MouseEvent('dblclick'))
      canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, shiftKey: true }))
      canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 30 }))
      canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 30 }))
      expect(events).toEqual([['view'], ['view'], ['view']])
      stage.steer('home')
      stage.shoot({ width: 320, height: 240 })
      const camera = lastShot()?.camera
      object.updateMatrixWorld(true)
      const point = camera
        ? new Vector3().setFromMatrixPosition(object.matrixWorld).project(camera)
        : new Vector3()
      const [clientX, clientY] = [((point.x + 1) / 2) * 320, ((1 - point.y) / 2) * 240]
      canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientX, clientY }))
      canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, clientX, clientY }))
      expect(events.at(-1)).toEqual(['pick', 'holding', 'h1'])
    })

    it('兩指的手勢 → 認定之後只做那一個：繞著轉時島往手指轉的方向轉，一起往下拖曳時相機抬高，張開時視野變小', () => {
      const canvas = Object.assign(document.createElement('canvas'), {
        setPointerCapture: () => undefined,
      })
      Object.defineProperty(canvas, 'clientHeight', { value: 240 })
      const stage = stageOf(paletteOf(), { canvas, emit: () => undefined })
      const [near, far] = [
        new Mesh(new BoxGeometry(), new MeshBasicMaterial()),
        new Mesh(new BoxGeometry(), new MeshBasicMaterial()),
      ]
      stage.draw({
        cells: [cellOf(0, 0, 0), cellOf(2, 0, 0)],
        objects: [
          { object: near, cell: [0, 0] },
          { object: far, cell: [2, 0] },
        ],
      })

      // 拍一張，交出近的物件到遠的物件在畫面上的方向、相機的高與視野的寬
      const look = (): { angle: number; high: number; wide: number } => {
        stage.shoot({ width: 320, height: 240 })
        const camera = lastShot()?.camera
        if (!camera) throw new Error('no shot')
        const [one, other] = [near, far].map((object) => {
          object.updateMatrixWorld(true)
          return new Vector3().setFromMatrixPosition(object.matrixWorld).project(camera)
        })
        return {
          angle: Math.atan2(
            -((other?.y ?? 0) - (one?.y ?? 0)) * 240,
            ((other?.x ?? 0) - (one?.x ?? 0)) * 320,
          ),
          high: camera.position.y,
          wide: camera.right - camera.left,
        }
      }

      // 兩根手指依序走過每一組位置，再一起放開
      const drag = (...steps: [number, number, number, number][]): void => {
        steps.forEach(([x1, y1, x2, y2], i) => {
          const type = i ? 'pointermove' : 'pointerdown'
          canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x1, clientY: y1 }))
          canvas.dispatchEvent(new PointerEvent(type, { pointerId: 2, clientX: x2, clientY: y2 }))
        })
        canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }))
        canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 }))
      }

      // 繞著轉：連線順時針轉，島在畫面上也順時針轉，相機的高不變
      const home = look()
      drag([100, 120, 220, 120], [100, 100, 220, 140], [100, 80, 220, 160])
      const turned = look()
      expect(Math.sin(turned.angle - home.angle)).toBeGreaterThan(0)
      expect(turned.high).toBeCloseTo(home.high)

      // 一起往下拖曳：相機抬高
      stage.steer('home')
      drag([100, 60, 220, 60], [100, 66, 220, 66], [100, 72, 220, 72], [100, 100, 220, 100])
      const tilted = look()
      expect(tilted.high).toBeGreaterThan(home.high)

      // 張開：認定之後視野照距離的比例變小，相機的高不變
      stage.steer('home')
      drag([130, 120, 190, 120], [110, 120, 210, 120], [70, 120, 250, 120])
      const zoomed = look()
      expect(zoomed.wide).toBeCloseTo(home.wide / (180 / 80))
      expect(zoomed.high).toBeCloseTo(home.high)
    })

    it('dispose → 釋放繪製器與 WebGL 環境', () => {
      const stage = stageOf(paletteOf())
      const renderer = fake.renderers.at(-1)
      stage.draw({ cells: [cellOf(0, 0, 0)] })
      stage.dispose()
      expect(renderer?.dispose).toHaveBeenCalledTimes(1)
      expect(renderer?.forceContextLoss).toHaveBeenCalledTimes(1)
    })
  })
})
