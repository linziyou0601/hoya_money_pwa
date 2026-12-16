/** 可以操作的舞台：畫布上一個自己處理拖曳、旋轉、縮放與點選的舞台，每一次移動之後重拍一張、重擺島上的名稱，點一片地時重畫一批、選取那一片；所在的地方改變大小或讓出的範圍改變時重拍，世界改變時重畫一批。元件在 setup 裡交進場景的一塊與畫布的 template ref */

import { onBeforeUnmount, onMounted, type ShallowRef, shallowRef, watch } from 'vue'

import type { SceneStageProps } from '@/types/parts'
import type {
  AssetKits,
  PlacedLabel,
  Stage,
  StageEvent,
  StageInset,
  StageState,
} from '@/types/scene'

import { NO_INSET } from '@/constants/world'
import { batchOf } from '@/scene/batch'
import { stageOf } from '@/scene/render/stage'

import { loadIcons, useSolidIcons } from './useIcons'
import { useScene } from './useScene'
import { labelRoomOf } from './useThumb'

/**
 * 接上一塊可以操作的舞台：放上畫面、有了世界時建舞台、畫一批、拍一張；離開畫面之前釋放舞台。
 * @param figure 場景的一塊的 template ref
 * @param canvas 畫布的 template ref
 * @param request 交出舞台的屬性
 * @param emit 舞台發出的事件交出去
 * @returns 狀態、擺好的島上的名稱與拍的大小
 */
export function useStage(
  figure: Readonly<ShallowRef<HTMLElement | null>>,
  canvas: Readonly<ShallowRef<HTMLCanvasElement | null>>,
  request: () => SceneStageProps,
  emit: (...event: StageEvent) => void,
): {
  state: Readonly<ShallowRef<StageState>>
  labels: Readonly<ShallowRef<PlacedLabel[]>>
  size: Readonly<ShallowRef<{ width: number; height: number }>>
} {
  const state = shallowRef<StageState>('loading')
  const labels = shallowRef<PlacedLabel[]>([])
  const size = shallowRef({ width: 0, height: 0 })
  const iconOf = useSolidIcons()
  let stage: Stage | undefined
  let kits: AssetKits | undefined
  let seen: ResizeObserver | undefined
  let starting = false
  let last = ''

  // 重拍：大小、像素密度與讓出的範圍都和上一次相同時不拍，轉了視角與換了一批時一定要拍；拍完重擺島上的名稱
  const paint = (force = false): void => {
    const el = figure.value
    if (!stage || !el) return
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return
    const { inset = (): StageInset => NO_INSET } = request()
    const shot = { width: r.width, height: r.height, ratio: devicePixelRatio, inset: inset(el) }
    const key = JSON.stringify(shot)
    if (!force && key === last) return
    last = key
    stage.shoot(shot)
    labels.value = stage.place(labelRoomOf())
    size.value = { width: r.width, height: r.height }
  }

  // 照現在的世界畫一批，點了一片地時選取那一片
  const draw = (picked?: string): void => {
    const { options, world } = request()
    if (!stage || !kits || !world) return
    stage.draw(
      batchOf(world, kits, { ...options, iconOf, ...(picked === undefined ? {} : { picked }) }),
    )
  }

  // 建舞台，只建一次：素材載入好之後還在畫面上才建；視角改變時重拍，點一片地時重畫一批再拍，每一個事件都交出去；畫好第一批之後所在的地方改變大小時重拍
  const start = async (): Promise<void> => {
    if (starting || !request().world) return
    starting = true
    const [scene] = await Promise.all([useScene(), loadIcons()])
    const surface = canvas.value
    const el = figure.value
    if (!surface || !el) return
    kits = scene.kits
    stage = stageOf(scene.palette, {
      canvas: surface,
      emit: (...event) => {
        if (event[0] === 'view') paint(true)
        else if (event[0] === 'pick' && event[1] === 'holding') {
          draw(String(event[2]))
          paint(true)
        }
        emit(...event)
      },
    })
    stage.setSky(request().sky ?? 'noon')
    draw()
    seen = new ResizeObserver(() => paint())
    seen.observe(el)
    paint(true)
    state.value = 'ready'
  }

  // 放上畫面時建舞台；世界改變時建舞台或重畫一批，時刻改變時換天色，讓出的範圍改變時重拍；畫不出來時記下來
  const failed = (): void => {
    state.value = 'failed'
  }
  onMounted(() => start().catch(failed))
  watch(
    () => [request().world, request().options],
    () => {
      if (!stage) {
        start().catch(failed)
        return
      }
      draw()
      paint(true)
    },
  )
  watch(
    () => request().sky,
    (sky) => stage?.setSky(sky ?? 'noon'),
  )
  watch(
    () => request().inset,
    () => paint(),
  )

  // 離開畫面之前不再量，釋放舞台
  onBeforeUnmount(() => {
    seen?.disconnect()
    stage?.dispose()
    stage = undefined
  })
  return { state, labels, size }
}
