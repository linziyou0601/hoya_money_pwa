/** 縮圖與場景的圖：一樣 3D 的東西拍成一張透明底的圖畫在畫布上，一個世界拍成一張場景的圖與擺好的島上的名稱；場景的圖排隊拍，同一時間只有一個世界在記憶體裡，有鍵的同一個鍵只拍一次。元件在 setup 裡交進畫布或場景的一塊的 template ref */

import { nextTick, onMounted, type ShallowRef, shallowRef, watch } from 'vue'

import type { ScenePictureProps, SceneThumbProps } from '@/types/parts'
import type {
  LabelKind,
  LabelRoom,
  PictureTaken,
  Stage,
  StageInset,
  StageState,
  ThumbShot,
} from '@/types/scene'

import { NO_INSET } from '@/constants/world'
import { badge3d } from '@/scene/assets/extras'
import { batchOf } from '@/scene/batch'
import { stageOf } from '@/scene/render/stage'

import { loadIcons, useSolidIcons } from './useIcons'
import { useScene } from './useScene'

/** 島上的名稱共用的字：淺色的字、深色的描邊，描邊在字的下面，字置中 */
const LABEL =
  'fill-ink-50 stroke-ink-950 [stroke-width:calc(var(--stroke-line)*1.5)] [stroke-linejoin:round] [paint-order:stroke] [text-anchor:middle]'

/** 島上的名稱的每一種字：島名是標題的字，物件名是加粗的註記字，第二行是小字 */
const LABELS: Record<LabelKind | 'sub', string> = {
  island: `${LABEL} text-title`,
  item: `${LABEL} text-note-strong`,
  sub: 'text-micro',
}

/** 3D 的徽章的拍法：正面、略為俯看 */
const BADGE_SHOT: ThumbShot = { fill: 0.86, frontal: true, pitch: 0.24 }

/** 修掉透明的邊時，透明度到這個值才算畫到；更淡的邊看不出來 */
const SOLID = 32

/** SVG 的命名空間 */
const SVG = 'http://www.w3.org/2000/svg'

/** 量過的長度：樣式的長度 → 畫面上的像素，一頁幾百張縮圖不用每一張都排一次版 */
const lengths = new Map<string, number>()

/** 拍過的圖：鍵、大小、時刻與讓出的範圍 → 那一張 */
const taken = new Map<string, PictureTaken>()

/** 離開畫面的舞台：只用來拍場景的圖，整頁共用一個 */
let offstage: Stage | undefined

/** 量過的島上的名稱的字 */
let labelRoom: LabelRoom | undefined

/** 場景的圖排隊：前一張的一批建好、拍完，才建下一張的 */
let queue: Promise<unknown> = Promise.resolve()

/**
 * 一個樣式的長度在畫面上是幾個像素：放一個看不到的元素量，量得出來的記下來。
 * @param css 樣式的長度
 * @returns 像素，量不出來時是 0
 */
function pxOf(css: string): number {
  const known = lengths.get(css)
  if (known) return known
  const probe = document.createElement('i')
  probe.style.cssText = `position:absolute;visibility:hidden;width:${css}`
  document.body.append(probe)
  const px = probe.getBoundingClientRect().width
  probe.remove()
  if (px) lengths.set(css, px)
  return px
}

/**
 * 修掉透明的邊：畫布只留畫到的範圍。
 * @param el 畫好的畫布
 * @returns 留下的寬與高是原本的幾成，一點也沒畫到或讀不出畫布時沒有
 */
function trimOf(el: HTMLCanvasElement): { width: number; height: number } | undefined {
  const ink = el.getContext('2d', { willReadFrequently: true })
  if (!ink) return undefined

  // 透明度到 SOLID 的像素圍出的範圍
  const { width: w, height: hh } = el
  const data = ink.getImageData(0, 0, w, hh).data
  let [x0, x1, y0, y1] = [w, -1, hh, -1]
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) >= SOLID) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
    }
  }
  if (x1 < 0) return undefined

  // 只留那一塊
  const cut = ink.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1)
  Object.assign(el, { width: cut.width, height: cut.height })
  ink.putImageData(cut, 0, 0)
  return { width: cut.width / w, height: cut.height / hh }
}

/**
 * 等元素放進畫面、有了寬，最多等六十次換畫面。
 * @param el 元素
 * @returns 有了寬或等完了時完成
 */
async function placed(el: HTMLElement): Promise<void> {
  for (let k = 0; k < 60 && !(el.isConnected && el.getBoundingClientRect().width); k++)
    await new Promise((done) => requestAnimationFrame(done))
}

/**
 * 島上的名稱的一種字的樣式。
 * @param kind 島名、物件名或第二行
 * @returns class
 */
export function labelClassOf(kind: LabelKind | 'sub'): string {
  return LABELS[kind]
}

/**
 * 擺島上的名稱要的字：放一組看不到的名稱，讀每一種字與描邊算出來的值，第一次用到時量一次；寬含兩側的描邊，交給舞台估一個名稱佔多大。
 * @returns 每一種字的字級與量一段字的寬的函式，讀不出畫布時沒有量的函式
 */
export function labelRoomOf(): LabelRoom {
  if (labelRoom) return labelRoom

  // 看不到的一組名稱：島名、物件名與它的第二行
  const make = <K extends 'text' | 'tspan'>(
    tag: K,
    kind: LabelKind | 'sub',
  ): SVGElementTagNameMap[K] => {
    const el = document.createElementNS(SVG, tag)
    el.setAttribute('class', LABELS[kind])
    return el
  }
  const island = make('text', 'island')
  const item = make('text', 'item')
  const sub = make('tspan', 'sub')
  item.append(sub)
  const svg = document.createElementNS(SVG, 'svg')
  svg.append(island, item)
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;visibility:hidden'
  probe.append(svg)
  document.body.append(probe)

  // 每一種的字級、字型與描邊的寬
  const read = (el: Element): { size: number; font: string; stroke: number } => {
    const style = getComputedStyle(el)
    return {
      size: parseFloat(style.fontSize),
      font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
      stroke: parseFloat(style.strokeWidth),
    }
  }
  const fonts = { island: read(island), item: read(item), sub: read(sub) }
  probe.remove()

  // 一段字的寬：照那一種字量，加上兩側的描邊
  const ink = document.createElement('canvas').getContext('2d')
  labelRoom = {
    sizes: { island: fonts.island.size, item: fonts.item.size, sub: fonts.sub.size },
    ...(ink && {
      measure: (kind: LabelKind | 'sub', text: string): number => {
        ink.font = fonts[kind].font
        return ink.measureText(text).width + fonts[kind].stroke * 2
      },
    }),
  }
  return labelRoom
}

/**
 * 縮圖：邊長是樣式的長度，照它量出的像素拍；放上畫面之後拍，名稱或邊長換了時重拍，拍好之後畫上畫布，修掉透明的邊的只留畫到的範圍。
 * @param canvas 畫布的 template ref
 * @param request 交出縮圖的屬性
 * @returns 畫不出來了沒有，與修掉透明的邊之後留下的寬與高是原本的幾成
 */
export function useThumb(
  canvas: Readonly<ShallowRef<HTMLCanvasElement | null>>,
  request: () => SceneThumbProps,
): {
  failed: Readonly<ShallowRef<boolean>>
  trimmed: Readonly<ShallowRef<{ width: number; height: number } | undefined>>
} {
  const failed = shallowRef(false)
  const trimmed = shallowRef<{ width: number; height: number }>()
  const iconOf = useSolidIcons()

  // 拍一張：素材與圖示載入好之後做出物件，3D 的徽章拍正面，其餘照屬性的拍法；對準一點時才有視野的半邊長
  const draw = async (): Promise<void> => {
    const el = canvas.value
    const props = request()
    const { badge, fill = 0.8, focus, frontal = false, half, make, pitch } = props
    const size = props.size ?? 'var(--spacing-thumb)'
    if (!el) return
    const px = pxOf(size)
    if (!px) throw new Error(`no size: ${size}`)
    const [{ camera, kits }] = await Promise.all([useScene(), loadIcons()])
    const object = badge ? badge3d(kits, badge, iconOf) : make?.(kits, iconOf)
    if (!object) return
    const shot: ThumbShot = badge
      ? { size: px, ...BADGE_SHOT }
      : {
          size: px,
          fill,
          frontal,
          ...(pitch === undefined ? {} : { pitch }),
          ...(focus ? { focus, half } : {}),
        }
    const picture = camera.shot(object, shot)

    // 畫上畫布
    Object.assign(el, { width: picture.width, height: picture.height })
    el.getContext('2d', { willReadFrequently: true })?.drawImage(picture, 0, 0)
    trimmed.value = props.trim ? trimOf(el) : undefined
  }

  // 拍一次，畫不出來時記下來
  const shoot = (): void => {
    failed.value = false
    draw().catch(() => {
      failed.value = true
    })
  }

  // 放上畫面之後拍；名稱或邊長換了時重拍
  onMounted(shoot)
  watch(() => [request().name, request().size], shoot)
  return { failed, trimmed }
}

/**
 * 場景的圖：輪到這一張時建一批、拍好，換上圖與島上的名稱，圖解碼好了才算畫好；撐滿的圖輪到它時量它在畫面上的大小，有鍵時同一個鍵、同樣的大小與讓出的範圍拍過就用那一張。屬性改變時重拍。
 * @param figure 場景的一塊的 template ref
 * @param image 圖的 template ref
 * @param request 交出場景的圖的屬性
 * @returns 狀態與拍好的圖，還沒拍好時沒有圖
 */
export function usePicture(
  figure: Readonly<ShallowRef<HTMLElement | null>>,
  image: Readonly<ShallowRef<HTMLImageElement | null>>,
  request: () => ScenePictureProps,
): {
  state: Readonly<ShallowRef<StageState>>
  picture: Readonly<ShallowRef<PictureTaken | undefined>>
} {
  const state = shallowRef<StageState>('loading')
  const picture = shallowRef<PictureTaken>()
  const iconOf = useSolidIcons()

  // 拍一張：沒有世界時不拍；撐滿的寬與高照它在畫面上的大小
  const take = async (): Promise<PictureTaken | undefined> => {
    const el = figure.value
    const props = request()
    const { fill, inset = (): StageInset => NO_INSET, margin = 1.2, reuse, world } = props
    const [sky, width, height] = [props.sky ?? 'noon', props.width ?? 320, props.height ?? 240]
    if (!el || !world) return undefined
    if (fill) await placed(el)
    const r = el.getBoundingClientRect()
    const w = fill ? Math.round(r.width) || width : width
    const hh = fill ? Math.round(r.height) || height : height
    const room = inset(el)
    const id = reuse
      ? `${reuse}|${w}x${hh}|${sky}|${Object.values(room).map(Math.round).join(',')}`
      : undefined
    const known = id === undefined ? undefined : taken.get(id)
    if (known) return known

    // 離開畫面的舞台畫這一批、拍一張、擺島上的名稱
    const [{ kits, palette }] = await Promise.all([useScene(), loadIcons()])
    const batch = batchOf(world, kits, { ...props.options, iconOf })
    offstage ??= stageOf(palette)
    offstage.setSky(sky)
    offstage.draw(batch)
    const url = offstage.shoot({ width: w, height: hh, margin, inset: room }) ?? ''
    const got = { url, labels: offstage.place(labelRoomOf()), width: w, height: hh }
    if (id !== undefined) taken.set(id, got)
    return got
  }

  // 排進隊伍：輪到時拍，拍好之後換上圖，圖解碼好了才算畫好，畫不出來時記下來
  const run = (): void => {
    const mine = queue.then(take)
    queue = mine.catch(() => undefined)
    mine
      .then(async (got) => {
        if (!got) return
        picture.value = got
        await nextTick()
        await image.value?.decode()
        state.value = 'ready'
      })
      .catch(() => {
        state.value = 'failed'
      })
  }

  // 放上畫面時拍，屬性改變時重拍
  onMounted(run)
  watch(() => ({ ...request() }), run)
  return { state, picture }
}
