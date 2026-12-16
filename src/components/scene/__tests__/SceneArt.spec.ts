/** SceneArt.vue 的測試：奇蹟拍正面、略為俯看，其餘照舞台；建築的類型照島的順序輪流；拍照換成假的 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'

import { BUILDING_FAMILIES } from '@/scene/batch'

import SceneArt from '../SceneArt.vue'

/** 假的拍照：記下收到的屬性 */
const fake = vi.hoisted(() => {
  const state: {
    props?: { frontal?: boolean; make?: (kits: unknown) => unknown; pitch?: number; trim?: boolean }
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

describe('SceneArt.vue', () => {
  it('奇蹟 → 拍正面、略為俯看；其餘 → 照舞台，修掉透明的邊照屬性', () => {
    mount(SceneArt, {
      props: { art: { badge: null, kind: 'wonder', name: '奇蹟' }, name: '奇蹟' },
    })
    expect([fake.props?.frontal, fake.props?.pitch]).toEqual([true, 0.2])
    mount(SceneArt, { props: { art: { cleared: true, kind: 'crane' }, name: '吊車', trim: true } })
    expect([fake.props?.frontal, fake.props?.trim]).toEqual([false, true])
  })

  it('建築 → 類型照島的順序輪流，第幾座島超過類型的個數時從頭輪', () => {
    mount(SceneArt, {
      props: {
        art: { island: BUILDING_FAMILIES.length + 1, kind: 'building', tier: 2 },
        name: '建築',
      },
    })
    const building = vi.fn<(input: { family: string }) => string>(() => 'building')
    fake.props?.make?.({ buildings: { building }, palette: { LANDS: ['#111'], PAPER: '#fff' } })
    expect(building.mock.calls[0]?.[0].family).toBe(BUILDING_FAMILIES[1])
  })
})
