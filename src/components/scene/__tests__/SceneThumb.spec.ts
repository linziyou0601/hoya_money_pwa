/** SceneThumb.vue 的測試：一張縮圖的畫布帶名稱與邊長，修掉透明的邊時寬與高照留下的比例，畫不出來時標上；拍照換成假的 */

import { mount } from '@vue/test-utils'
import { Group } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'

import SceneThumb from '../SceneThumb.vue'

/** 假的拍照：畫不出來了沒有、修掉透明的邊之後的比例，與收到的屬性 */
const fake = vi.hoisted(() => {
  const state: {
    failed: boolean
    trimmed?: { width: number; height: number }
    props?: unknown
  } = { failed: false }
  return state
})

/** 做出一組空的 */
const make = (): Group => new Group()

// 拍照換成假的：交出照設定的結果，記下收到的屬性
vi.mock('@/composables/useThumb', () => ({
  useThumb: (_: unknown, request: () => unknown) => {
    fake.props = request()
    return { failed: shallowRef(fake.failed), trimmed: shallowRef(fake.trimmed) }
  },
}))

// 每一個測試由畫得出來、沒有修掉邊開始
beforeEach(() => {
  fake.failed = false
  fake.trimmed = undefined
})

describe('SceneThumb.vue', () => {
  it('一張縮圖 → 畫布帶名稱與邊長，沒有填寫邊長時是縮圖的邊長，見方', () => {
    const el = mount(SceneThumb, { props: { make, name: '建築' } }).get('canvas[data-ui="thumb"]')
    expect([el.attributes('aria-label'), el.attributes('role')]).toEqual(['建築', 'img'])
    expect(el.attributes('style')).toContain('--side: var(--spacing-thumb)')
    expect(el.classes()).toContain('size-(--side)')
    expect(fake.props).toMatchObject({ make, name: '建築' })
  })

  it('修掉透明的邊 → 寬與高照留下的比例，帶 data-trim', () => {
    fake.trimmed = { height: 0.5, width: 0.25 }
    const el = mount(SceneThumb, {
      props: { make, name: '樹', size: 'calc(var(--spacing) * 20)', trim: true },
    }).get('canvas')
    expect(el.attributes('data-trim')).toBe('')
    expect(el.attributes('style')).toContain('--trim-w: 0.25')
    expect(el.attributes('style')).toContain('--trim-h: 0.5')
    expect(el.classes()).not.toContain('size-(--side)')
  })

  it('畫不出來 → 帶 data-failed', () => {
    fake.failed = true
    const el = mount(SceneThumb, { props: { make, name: '樹' } }).get('canvas')
    expect(el.attributes('data-failed')).toBe('')
  })
})
