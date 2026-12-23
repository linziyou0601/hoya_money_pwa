/** TheIsland.vue 的測試：不能操作的是一張撐滿的圖，同一個風格共用一張；可以操作的是舞台，點到島上的東西送出選取的事件，內容相同時交給舞台的是同一份；讓出的四邊照螢幕裡的頂列、目前的頁面、任務追蹤與導覽 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { IslandProps, IslandSource } from '@/types/page'
import type { StageInset } from '@/types/scene'

import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { SCREEN } from '@/constants/screen'
import { keeperLook } from '@/utils/blocks/shell'

import TheIsland from '../TheIsland.vue'

/** 世界：虛構的帳本 */
const WORLD = widgetEnv().world

/** 一座島：中午、不能操作 */
const ISLAND: IslandProps = {
  source: () => ({
    keeper: keeperLook(SCREEN),
    nameOf: (id) => id,
    style: 'neoclassical',
    world: WORLD,
  }),
}

/**
 * 一個元素：量到的範圍照給的寫。
 * @param tag 標籤
 * @param box 上下左右
 * @param attrs 屬性
 * @returns 元素
 */
function boxed(
  tag: string,
  box: [number, number, number, number],
  attrs: Record<string, string> = {},
): HTMLElement {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  const [top, right, bottom, left] = box
  el.getBoundingClientRect = () => new DOMRect(left, top, right - left, bottom - top)
  return el
}

describe('TheIsland.vue', () => {
  it('不能操作 → 撐滿的圖，同一個風格共用一張，標上頁面的背景', () => {
    const wrapper = mount(TheIsland, {
      global: { stubs: { ScenePicture: true } },
      props: { island: ISLAND },
    })
    const picture = wrapper.getComponent({ name: 'ScenePicture' })
    expect(picture.props('fill')).toBe(true)
    expect(picture.props('reuse')).toBe('island|neoclassical')
    expect(picture.props('sky')).toBe('noon')
    expect(picture.attributes('data-backdrop')).toBe('')
  })

  it('可以操作 → 舞台；點到島上的東西送出選取的事件，港口裡的站不送', () => {
    const wrapper = mount(TheIsland, {
      global: { stubs: { SceneStage: true } },
      props: { island: { ...ISLAND, live: true } },
    })
    const stage = wrapper.getComponent({ name: 'SceneStage' })
    stage.vm.$emit('pick', 'holding', 'bankA')
    stage.vm.$emit('pick', 'station', 1)
    expect(wrapper.emitted('send')).toEqual([[{ id: 'bankA', type: 'pick', what: 'holding' }]])
  })

  it('換上內容相同的一座島 → 交給舞台的世界與選項是同一份；選取了一片地或換了世界 → 換上新的', async () => {
    const wrapper = mount(TheIsland, {
      global: { stubs: { SceneStage: true } },
      props: { island: { ...ISLAND, live: true } },
    })
    const optionsAfter = async (more: Partial<IslandSource>): Promise<unknown> => {
      const source = (): IslandSource => ({ ...ISLAND.source(), nameOf: (id) => id, ...more })
      await wrapper.setProps({ island: { live: true, source } })
      return wrapper.getComponent({ name: 'SceneStage' }).props('options')
    }
    const first = wrapper.getComponent({ name: 'SceneStage' }).props('options')
    const same = await optionsAfter({})
    const picked = await optionsAfter({ picked: 'bankA|TWD' })
    const moved = await optionsAfter({ picked: 'bankA|TWD', world: { ...WORLD } })
    expect([same === first, picked === first, moved === picked]).toEqual([true, false, false])
    expect(picked).toMatchObject({ picked: 'bankA|TWD', style: 'neoclassical' })
  })

  it('平板與桌機的螢幕裡 → 上面讓出頂列、下面讓出導覽、左邊讓出目前的頁面、右邊讓出任務追蹤', () => {
    const wrapper = mount(TheIsland, {
      global: { stubs: { ScenePicture: true } },
      props: { island: ISLAND },
    })
    const inset = wrapper.getComponent({ name: 'ScenePicture' }).props('inset')
    const screen = boxed('div', [0, 1000, 800, 0], { 'data-size': 'desk', 'data-ui': 'screen' })
    const hud = document.createElement('div')
    hud.setAttribute('data-hud', '')
    hud.append(
      boxed('header', [0, 1000, 100, 0], { 'data-ui': 'topbar' }),
      boxed('main', [100, 480, 600, 16]),
      boxed('aside', [100, 984, 700, 700]),
      boxed('div', [740, 700, 790, 300], { 'data-ui': 'navbar' }),
    )
    const spot = document.createElement('div')
    screen.append(hud, spot)
    const room: StageInset = inset(spot)
    expect(room).toEqual({ bottom: 60, left: 480, right: 300, top: 100 })
  })

  it('不在螢幕裡 → 四邊都不讓出', () => {
    const wrapper = mount(TheIsland, {
      global: { stubs: { ScenePicture: true } },
      props: { island: ISLAND },
    })
    const inset = wrapper.getComponent({ name: 'ScenePicture' }).props('inset')
    expect(inset(document.createElement('div'))).toEqual({ bottom: 0, left: 0, right: 0, top: 0 })
  })
})
