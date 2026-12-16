/** SceneStage.vue 的測試：載入中、畫好了與畫不出來的樣子，島上的名稱，舞台的事件交出去，撐滿；舞台換成假的 */

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'

import type { PlacedLabel, StageEvent, StageState } from '@/types/scene'

import SceneStage from '../SceneStage.vue'

/** 假的舞台：狀態、擺好的名稱、大小與交出事件的函式 */
const fake = vi.hoisted(() => {
  const state: {
    state: StageState
    labels: PlacedLabel[]
    emit?: (...event: StageEvent) => void
  } = { labels: [], state: 'loading' }
  return state
})

// 舞台換成假的：交出照設定的狀態，記下交出事件的函式；名稱的字照種類
vi.mock('@/composables/useStage', () => ({
  useStage: (
    _figure: unknown,
    _canvas: unknown,
    _request: unknown,
    emit: (...event: StageEvent) => void,
  ) => {
    fake.emit = emit
    return {
      labels: shallowRef(fake.labels),
      size: shallowRef(
        fake.state === 'ready' ? { height: 300, width: 400 } : { height: 0, width: 0 },
      ),
      state: shallowRef(fake.state),
    }
  },
}))

// 名稱的字照種類
vi.mock('@/composables/useThumb', () => ({ labelClassOf: (kind: string) => `label-${kind}` }))

// 每一個測試由載入中、沒有名稱開始
beforeEach(() => {
  fake.state = 'loading'
  fake.labels = []
})

describe('SceneStage.vue', () => {
  it('載入中 → 中間寫載入中，畫布看不見，四比三，名稱是島嶼', () => {
    const figure = mount(SceneStage).get('figure[data-ui="stage"]')
    expect([figure.attributes('data-state'), figure.attributes('aria-label')]).toEqual([
      'loading',
      '島嶼',
    ])
    expect(figure.get('p').text()).toBe('載入中')
    expect(figure.get('canvas').classes()).toContain('invisible')
    expect(figure.classes()).toContain('aspect-4/3')
    expect(figure.find('svg').exists()).toBe(false)
  })

  it('畫好了 → 畫布看得見，島上的名稱疊在畫面上', () => {
    fake.state = 'ready'
    fake.labels = [
      {
        gap: 0,
        kind: 'island',
        level: 0,
        sub: '',
        text: '銀行',
        weight: Infinity,
        x: 10,
        y: 20,
        z: 0,
      },
    ]
    const figure = mount(SceneStage).get('figure')
    expect(figure.get('canvas').classes()).not.toContain('invisible')
    expect(figure.get('svg[data-over]').attributes('viewBox')).toBe('0 0 400 300')
    expect(figure.get('text').text()).toBe('銀行')
  })

  it('畫不出來 → 中間寫畫不出來', () => {
    fake.state = 'failed'
    expect(mount(SceneStage).get('p').text()).toBe('本裝置畫不出場景')
  })

  it('舞台的事件 → 視角、點到的物件與時刻交出去', () => {
    const wrapper = mount(SceneStage)
    fake.emit?.('view')
    fake.emit?.('pick', 'holding', 'n|TWD')
    fake.emit?.('phase', 'night')
    expect(wrapper.emitted('view')).toEqual([[]])
    expect(wrapper.emitted('pick')).toEqual([['holding', 'n|TWD']])
    expect(wrapper.emitted('phase')).toEqual([['night']])
  })

  it('撐滿 → 沒有比例與圓角', () => {
    const figure = mount(SceneStage, { props: { fill: true } }).get('figure')
    expect(figure.attributes('data-fill')).toBe('')
    expect(figure.classes()).not.toContain('aspect-4/3')
  })
})
