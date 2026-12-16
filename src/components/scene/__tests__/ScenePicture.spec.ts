/** ScenePicture.vue 的測試：載入中、畫好了與畫不出來的樣子，圖的網址與大小、比例，島上的名稱與第二行，撐滿；拍照換成假的 */

import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'

import type { PictureTaken, StageState } from '@/types/scene'

import ScenePicture from '../ScenePicture.vue'

/** 假的拍照：狀態與拍好的圖 */
const fake = vi.hoisted(() => {
  const state: { state: StageState; picture?: PictureTaken } = { state: 'loading' }
  return state
})

/** 拍好的一張：一個島名與一個有第二行的名稱 */
const TAKEN: PictureTaken = {
  height: 268,
  labels: [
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
    { gap: 14, kind: 'item', level: 0, sub: '第二行', text: '活存', weight: 1, x: 30, y: 40, z: 0 },
  ],
  url: 'data:image/png;base64,',
  width: 358,
}

// 拍照換成假的：交出照設定的狀態與圖；名稱的字照種類
vi.mock('@/composables/useThumb', () => ({
  labelClassOf: (kind: string) => `label-${kind}`,
  usePicture: () => ({ picture: shallowRef(fake.picture), state: shallowRef(fake.state) }),
}))

// 每一個測試由載入中、還沒有圖開始
beforeEach(() => {
  fake.state = 'loading'
  fake.picture = undefined
})

describe('ScenePicture.vue', () => {
  it('載入中 → 中間寫載入中，圖看不見，名稱是島嶼，比例照寬與高', () => {
    const figure = mount(ScenePicture, { props: { height: 268, width: 358 } }).get('figure')
    expect([figure.attributes('data-state'), figure.attributes('aria-label')]).toEqual([
      'loading',
      '島嶼',
    ])
    expect(figure.get('p').text()).toBe('載入中')
    expect(figure.get('img').classes()).toContain('invisible')
    expect(figure.attributes('style')).toContain('--ratio: 358 / 268')
  })

  it('畫好了 → 圖的網址與大小，島上的名稱照擺好的位置，有第二行時接在下面', () => {
    fake.state = 'ready'
    fake.picture = TAKEN
    const figure = mount(ScenePicture, { props: { height: 268, name: '島', width: 358 } }).get(
      'figure',
    )
    const img = figure.get('img')
    expect([img.attributes('src'), img.attributes('width'), img.attributes('height')]).toEqual([
      TAKEN.url,
      '358',
      '268',
    ])
    expect(figure.get('p').classes()).toContain('hidden')
    expect(figure.get('svg[data-over]').attributes('viewBox')).toBe('0 0 358 268')
    const texts = figure.findAll('text')
    expect(
      texts.map((t) => [t.attributes('data-label'), t.attributes('x'), t.attributes('y')]),
    ).toEqual([
      ['island', '10', '20'],
      ['item', '30', '40'],
    ])
    expect(texts.map((t) => t.element.textContent)).toEqual(['銀行', '活存第二行'])
    expect(texts[1]?.findAll('tspan')[1]?.attributes()).toMatchObject({ dy: '14', x: '30' })
  })

  it('畫不出來 → 中間寫畫不出來', () => {
    fake.state = 'failed'
    const figure = mount(ScenePicture).get('figure')
    expect(figure.get('p').text()).toBe('本裝置畫不出場景')
  })

  it('撐滿 → 沒有比例與圓角，圖沒有寬與高', () => {
    fake.state = 'ready'
    fake.picture = TAKEN
    const figure = mount(ScenePicture, { props: { fill: true } }).get('figure')
    expect(figure.attributes('data-fill')).toBe('')
    expect(figure.classes()).toContain('rounded-none')
    expect(figure.get('img').attributes('width')).toBeUndefined()
  })
})
