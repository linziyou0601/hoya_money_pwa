/** useStage.ts 的測試：有了世界時建舞台、畫一批、拍一張，視角改變時重拍，點一片地時選取那一片，大小沒有變時不重拍，畫不出來與離開畫面；舞台換成假的 */

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, shallowReactive, useTemplateRef } from 'vue'

import type { SceneStageProps } from '@/types/parts'
import type { StageEvent } from '@/types/scene'

import { useStage } from '../useStage'

/** 假的舞台：記下每一次畫的選取、拍了幾張、釋放了沒有與發出事件的函式 */
const fake = vi.hoisted(() => {
  const state: {
    disposed: number
    draws: Array<string | undefined>
    emit?: (...event: StageEvent) => void
    resize?: () => void
    shots: number
  } = { disposed: 0, draws: [], shots: 0 }
  return state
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
 * 放上畫面的一塊舞台。
 * @param props 舞台的屬性
 * @returns 舞台的狀態、名稱與大小，交出去的事件與包裝
 */
function stageOf(props: SceneStageProps): {
  result: ReturnType<typeof useStage>
  events: StageEvent[]
  unmount: () => void
} {
  let result: ReturnType<typeof useStage> | undefined
  const events: StageEvent[] = []
  const Box = defineComponent({
    setup() {
      result = useStage(
        useTemplateRef<HTMLElement>('figure'),
        useTemplateRef<HTMLCanvasElement>('canvas'),
        () => props,
        (...event) => events.push(event),
      )
      return () => h('figure', { ref: 'figure' }, [h('canvas', { ref: 'canvas' })])
    },
  })
  const wrapper = mount(Box)
  if (!result) throw new Error('not mounted')
  return { events, result, unmount: () => wrapper.unmount() }
}

// 場景的素材換成假的
vi.mock('../useScene', () => ({ useScene: () => Promise.resolve({ kits: {}, palette: {} }) }))

// 圖示不用載入
vi.mock('../useIcons', () => ({
  loadIcons: () => Promise.resolve(),
  useSolidIcons: () => () => undefined,
}))

// 排一批：問一次科目的名稱，交出選取的那一片
vi.mock('@/scene/batch', () => ({
  batchOf: (
    _world: unknown,
    _kits: unknown,
    options: { nameOf?: (id: string) => string; picked?: string },
  ) => {
    options.nameOf?.('x')
    return { picked: options.picked }
  },
}))

// 舞台：記下每一次畫、拍與釋放，擺好一個名稱
vi.mock('@/scene/render/stage', () => ({
  stageOf: (_: unknown, options: { emit: (...event: StageEvent) => void }) => {
    fake.emit = options.emit
    return {
      dispose: () => {
        fake.disposed += 1
      },
      draw: (batch: { picked?: string }) => {
        fake.draws.push(batch.picked)
      },
      place: () => [
        { gap: 0, kind: 'island', level: 0, sub: '', text: '島', weight: 1, x: 1, y: 2, z: 0 },
      ],
      setSky: () => undefined,
      shoot: () => {
        fake.shots += 1
      },
    }
  },
}))

// 名稱的字不用量
vi.mock('../useThumb', () => ({
  labelRoomOf: () => ({ sizes: { island: 20, item: 14, sub: 12 } }),
}))

// 每一個元素量得出大小，大小改變的通知手動呼叫
beforeEach(() => {
  fake.disposed = 0
  fake.draws.length = 0
  fake.shots = 0
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 400, 300),
  )
  vi.stubGlobal('ResizeObserver', function (callback: () => void) {
    fake.resize = callback
    return { disconnect: () => undefined, observe: () => undefined }
  })
})

// 換回原本的量法
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('useStage.ts', () => {
  describe('useStage', () => {
    it('有世界 → 建舞台、畫一批、拍一張、擺好島上的名稱，畫好了', async () => {
      const { result } = stageOf({ world: WORLD })
      await flushPromises()
      expect([result.state.value, fake.draws, fake.shots]).toEqual(['ready', [undefined], 1])
      expect(result.labels.value.map((l) => l.text)).toEqual(['島'])
      expect(result.size.value).toEqual({ height: 300, width: 400 })
    })

    it('沒有世界 → 載入中，不建舞台', async () => {
      const { result } = stageOf({})
      await flushPromises()
      expect([result.state.value, fake.draws]).toEqual(['loading', []])
    })

    it('視角改變 → 重拍一張；大小與讓出的範圍沒有變 → 不重拍；事件都交出去', async () => {
      const { events } = stageOf({ world: WORLD })
      await flushPromises()
      fake.resize?.()
      expect(fake.shots).toBe(1)
      fake.emit?.('view')
      expect(fake.shots).toBe(2)
      expect(events).toEqual([['view']])
    })

    it('點到島上的東西 → 只交出去，不重畫', async () => {
      const { events } = stageOf({ world: WORLD })
      await flushPromises()
      fake.emit?.('pick', 'holding', 'n|TWD')
      expect([fake.draws, fake.shots]).toEqual([[undefined], 1])
      expect(events).toEqual([['pick', 'holding', 'n|TWD']])
    })

    it('選項換成選取一片地 → 選取那一片重畫一批再拍；換上同一份選項 → 不重畫', async () => {
      const props = shallowReactive<SceneStageProps>({ options: {}, world: WORLD })
      stageOf(props)
      await flushPromises()
      const options = { picked: 'n|TWD' }
      props.options = options
      await flushPromises()
      props.options = options
      await flushPromises()
      expect([fake.draws, fake.shots]).toEqual([[undefined, 'n|TWD'], 2])
    })

    it('排一批時出錯 → 畫不出來', async () => {
      const broken = (): string => {
        throw new Error('broken')
      }
      const { result } = stageOf({ options: { nameOf: broken }, world: WORLD })
      await flushPromises()
      expect(result.state.value).toBe('failed')
    })

    it('離開畫面 → 釋放舞台', async () => {
      const { unmount } = stageOf({ world: WORLD })
      await flushPromises()
      unmount()
      expect(fake.disposed).toBe(1)
    })
  })
})
