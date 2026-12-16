/** SceneKeeper.vue 的測試：拍法照引擎的頭像，拍全身時照引擎的全身，沒有物種與穿戴時照畫面的選擇的預設，做出來的島主照物種、穿戴與表情；拍照換成假的 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'

import { THUMB } from '@/scene/settings'

import SceneKeeper from '../SceneKeeper.vue'

/** 假的拍照：記下收到的屬性 */
const fake = vi.hoisted(() => {
  const state: {
    props?: { make?: (kits: unknown) => unknown; name?: string; half?: number; fill?: number }
  } = {}
  return state
})

// 拍照換成假的：記下收到的屬性
vi.mock('@/composables/useThumb', () => ({
  useThumb: (_: unknown, request: () => typeof fake.props) => {
    fake.props = request()
    return { failed: shallowRef(false), trimmed: shallowRef(undefined) }
  },
}))

describe('SceneKeeper.vue', () => {
  it('沒有物種與穿戴 → 拍法照引擎的頭像，做出來的是穿日常的衣服、不戴頭飾、不拿道具的水獺', () => {
    mount(SceneKeeper, { props: { expression: 'focus', name: '島主' } })
    const character = vi.fn<(input: unknown) => string>(() => 'keeper')
    const made = fake.props?.make?.({ characters: { character } })
    expect([fake.props?.name, fake.props?.half, made]).toEqual([
      '島主',
      THUMB.shots.avatar.half,
      'keeper',
    ])
    expect(character).toHaveBeenCalledWith({
      expression: 'focus',
      headwear: 'none',
      outfit: 'daily',
      prop: 'none',
      species: 'otter',
    })
  })

  it('給了物種與穿戴、拍全身 → 拍法照引擎的全身，做出來的島主照給的', () => {
    const look = { headwear: 'beret', keeper: 'cat', outfit: 'winter', prop: 'pouch' } as const
    mount(SceneKeeper, { props: { look, name: '島主', whole: true } })
    const character = vi.fn<(input: unknown) => string>(() => 'keeper')
    fake.props?.make?.({ characters: { character } })
    expect([fake.props?.half, fake.props?.fill]).toEqual([undefined, THUMB.shots.figure.fill])
    expect(character).toHaveBeenCalledWith({
      expression: 'smile',
      headwear: 'beret',
      outfit: 'winter',
      prop: 'pouch',
      species: 'cat',
    })
  })
})
