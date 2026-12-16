/** useThumb.ts 的測試：島上的名稱的字與量法，縮圖照邊長拍、名稱換了重拍、3D 的徽章拍正面、修掉透明的邊，場景的圖排隊拍、同一個鍵只拍一次、畫不出來；場景與繪製換成假的 */

import { flushPromises, mount } from '@vue/test-utils'
import { Group } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive, type ShallowRef, useTemplateRef } from 'vue'

import type { ScenePictureProps, SceneThumbProps } from '@/types/parts'
import type { ThumbShot } from '@/types/scene'

import { labelClassOf, labelRoomOf, usePicture, useThumb } from '../useThumb'

/** 畫布、場景的一塊與圖的 template ref */
interface Refs {
  canvas: Readonly<ShallowRef<HTMLCanvasElement | null>>
  figure: Readonly<ShallowRef<HTMLElement | null>>
  image: Readonly<ShallowRef<HTMLImageElement | null>>
}

/** 假的場景：縮圖的相機記下每一次拍法，離開畫面的舞台記下拍了幾張 */
const fake = vi.hoisted(() => ({
  shots: new Array<unknown>(),
  takes: 0,
  badges: 0,
}))

/** 換掉畫布的 2D 繪圖之前的那一個，每一個測試之後換回來 */
const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')

/** 放上畫面時接上 composable 的函式，每一個測試換成自己的 */
let attach: ((refs: Refs) => void) | undefined

/** 放上畫面的一塊：場景的一塊裡有圖與畫布，setup 裡接上 composable */
const Host = defineComponent({
  setup() {
    attach?.({
      canvas: useTemplateRef<HTMLCanvasElement>('canvas'),
      figure: useTemplateRef<HTMLElement>('figure'),
      image: useTemplateRef<HTMLImageElement>('image'),
    })
    return () =>
      h('figure', { ref: 'figure' }, [h('img', { ref: 'image' }), h('canvas', { ref: 'canvas' })])
  },
})

/** 一個世界：一座島一片地 */
const WORLD = {
  boats: [],
  flags: [],
  land: {
    debts: [],
    islands: [
      {
        group: 'g',
        lands: [{ cells: 3, cloud: 0, fog: false, node: 'n', unit: 'TWD' }],
        name: 'g',
      },
    ],
    sunk: 0,
  },
  lighthouse: { floors: 1, light: 0, room: 1 },
  wonders: [],
}

/**
 * 放上畫面的一張縮圖。
 * @param props 縮圖的屬性
 * @returns 畫布、畫不出來了沒有與修掉透明的邊之後的比例
 */
function thumbOf(props: SceneThumbProps): {
  canvas: () => HTMLCanvasElement
  result: ReturnType<typeof useThumb>
} {
  let result: ReturnType<typeof useThumb> | undefined
  attach = (refs) => {
    result = useThumb(refs.canvas, () => props)
  }
  const wrapper = mount(Host)
  if (!result) throw new Error('not mounted')
  return { canvas: () => wrapper.get('canvas').element, result }
}

/**
 * 放上畫面的一張場景的圖。
 * @param props 場景的圖的屬性
 * @returns 狀態與拍好的圖
 */
function pictureOf(props: ScenePictureProps): ReturnType<typeof usePicture> {
  let result: ReturnType<typeof usePicture> | undefined
  attach = (refs) => {
    result = usePicture(refs.figure, refs.image, () => props)
  }
  mount(Host, { attachTo: document.body })
  if (!result) throw new Error('not mounted')
  return result
}

/**
 * 等排好的每一件事做完。
 */
async function settle(): Promise<void> {
  for (let k = 0; k < 10; k++) await flushPromises()
}

// 場景的素材換成假的：縮圖的相機交出一張邊長兩倍的畫布
vi.mock('../useScene', () => ({
  useScene: () =>
    Promise.resolve({
      camera: {
        dispose: () => undefined,
        shot: (_: unknown, shot: { size: number }) => {
          fake.shots.push(shot)
          return Object.assign(document.createElement('canvas'), {
            height: shot.size * 2,
            width: shot.size * 2,
          })
        },
      },
      kits: {},
      palette: {},
    }),
}))

// 圖示不用載入
vi.mock('../useIcons', () => ({
  loadIcons: () => Promise.resolve(),
  useSolidIcons: () => () => undefined,
}))

// 3D 的徽章換成一組空的
vi.mock('@/scene/assets/extras', () => ({
  badge3d: () => {
    fake.badges += 1
    return new Group()
  },
}))

// 排一批時問一次科目的名稱
vi.mock('@/scene/batch', () => ({
  batchOf: (_world: unknown, _kits: unknown, options: { nameOf?: (id: string) => string }) => {
    options.nameOf?.('x')
    return { cells: [] }
  },
}))

// 離開畫面的舞台：拍一張交出網址，擺好一個名稱
vi.mock('@/scene/render/stage', () => ({
  stageOf: () => ({
    draw: () => undefined,
    place: () => [
      { gap: 0, kind: 'island', level: 0, sub: '', text: '島', weight: 1, x: 1, y: 2, z: 0 },
    ],
    setSky: () => undefined,
    shoot: () => {
      fake.takes += 1
      return 'data:image/png;base64,'
    },
  }),
}))

// 每一個元素量得出寬，圖解碼得好，畫布的 2D 繪圖只有正中一個像素畫到
beforeEach(() => {
  fake.shots.length = 0
  fake.takes = 0
  fake.badges = 0
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 96, 72),
  )
  vi.stubGlobal('ResizeObserver', function () {
    return { disconnect: () => undefined, observe: () => undefined }
  })
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value: () => Promise.resolve(),
  })
  const context = {
    drawImage: () => undefined,
    getImageData: (x: number, y: number, w: number, hh: number) => ({
      data: Uint8ClampedArray.from({ length: w * hh * 4 }, (_, i) =>
        i === ((hh >> 1) * w + (w >> 1)) * 4 + 3 ? 255 : 0,
      ),
      height: x === 0 && y === 0 ? hh : 1,
      width: x === 0 && y === 0 ? w : 1,
    }),
    putImageData: () => undefined,
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => context,
  })
})

// 換回原本的 2D 繪圖與量法
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (original) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', original)
})

describe('useThumb.ts', () => {
  describe('labelClassOf', () => {
    it('島名、物件名與第二行 → 標題的字、加粗的註記字與小字', () => {
      expect(labelClassOf('island')).toContain('text-title')
      expect(labelClassOf('item')).toContain('text-note-strong')
      expect(labelClassOf('sub')).toBe('text-micro')
    })
  })

  describe('labelRoomOf', () => {
    it('每一種字 → 字級照算出來的樣式；一段字的寬是量到的寬加兩側的描邊', () => {
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el) =>
        Object.assign(document.createElement('i').style, {
          fontFamily: 'sans',
          fontSize: el.getAttribute('class')?.includes('text-title') ? '20px' : '12px',
          fontWeight: '700',
          strokeWidth: '3px',
        }),
      )
      const ink = { font: '', measureText: (text: string) => ({ width: text.length * 10 }) }
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: () => ink,
      })
      const room = labelRoomOf()
      expect(room.sizes).toEqual({ island: 20, item: 12, sub: 12 })
      expect(room.measure?.('island', '島嶼')).toBe(26)
      expect(labelRoomOf()).toBe(room)
    })
  })

  describe('useThumb', () => {
    it('放上畫面 → 照邊長量出的像素拍一張，畫布的大小是拍出來的那一張', async () => {
      const { canvas } = thumbOf({ make: () => new Group(), name: '建築' })
      await settle()
      expect(fake.shots).toEqual([{ fill: 0.8, frontal: false, size: 96 }])
      expect([canvas().width, canvas().height]).toEqual([192, 192])
    })

    it('3D 的徽章 → 拍正面、略為俯看；對準一點 → 帶著視野的半邊長', async () => {
      thumbOf({ badge: { main: 'ph:bank' }, name: '徽章' })
      thumbOf({ focus: [0, 0.5, 0], half: 0.2, make: () => new Group(), name: '頭像' })
      await settle()
      const shots: ThumbShot[] = [
        { fill: 0.86, frontal: true, pitch: 0.24, size: 96 },
        { fill: 0.8, focus: [0, 0.5, 0], frontal: false, half: 0.2, size: 96 },
      ]
      expect(fake.shots).toEqual(shots)
      expect(fake.badges).toBe(1)
    })

    it('名稱換了 → 重拍一張；名稱與邊長都沒有變 → 留著原本的那一張', async () => {
      const props = reactive<SceneThumbProps>({ make: () => new Group(), name: '巨石' })
      thumbOf(props)
      await settle()
      props.fill = 0.5
      await settle()
      expect(fake.shots).toHaveLength(1)
      props.name = '韓屋'
      await settle()
      expect(fake.shots).toEqual([
        { fill: 0.8, frontal: false, size: 96 },
        { fill: 0.5, frontal: false, size: 96 },
      ])
    })

    it('修掉透明的邊 → 只留畫到的範圍，交出留下的比例', async () => {
      const { result } = thumbOf({ make: () => new Group(), name: '樹', trim: true })
      await settle()
      expect(result.trimmed.value).toEqual({ height: 1 / 192, width: 1 / 192 })
    })

    it('量不出邊長 → 畫不出來', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect())
      const { result } = thumbOf({ make: () => new Group(), name: '量不出', size: 'nothing' })
      await settle()
      expect(result.failed.value).toBe(true)
    })
  })

  describe('usePicture', () => {
    it('有世界 → 輪到時拍一張，換上圖與島上的名稱，圖解碼好了才算畫好', async () => {
      const picture = pictureOf({ world: WORLD })
      expect(picture.state.value).toBe('loading')
      await settle()
      expect(picture.state.value).toBe('ready')
      expect(picture.picture.value?.labels.map((l) => l.text)).toEqual(['島'])
      expect([picture.picture.value?.width, picture.picture.value?.height]).toEqual([320, 240])
    })

    it('沒有世界 → 一直是載入中', async () => {
      const picture = pictureOf({})
      await settle()
      expect([picture.state.value, fake.takes]).toEqual(['loading', 0])
    })

    it('同一個鍵、同樣大小與讓出的範圍 → 只拍一次；撐滿 → 寬與高照它在畫面上的大小', async () => {
      pictureOf({ reuse: 'home', world: WORLD })
      pictureOf({ reuse: 'home', world: WORLD })
      const filled = pictureOf({ fill: true, world: WORLD })
      await settle()
      expect(fake.takes).toBe(2)
      expect([filled.picture.value?.width, filled.picture.value?.height]).toEqual([96, 72])
    })

    it('排一批時出錯 → 畫不出來，後面排隊的拍得出來', async () => {
      const broken = pictureOf({
        options: {
          nameOf: () => {
            throw new Error('broken')
          },
        },
        world: WORLD,
      })
      const next = pictureOf({ world: WORLD })
      await settle()
      expect([broken.state.value, next.state.value]).toEqual(['failed', 'ready'])
    })
  })
})
