/** useScreenSize.ts 的測試：照視窗的寬是手機、平板或桌機，寬跨過時照著換，卸下時收掉 */

import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import { useScreenSize } from '../useScreenSize'

/** 模擬的視窗寬，與每一個 media query 的監聽 */
const media = { listeners: new Set<() => void>(), width: 390 }

/** 用它的元件：畫出螢幕的種類 */
const Probe = defineComponent({
  setup() {
    const size = useScreenSize()
    return () => h('p', size.value)
  },
})

/**
 * 換一個視窗寬，通知每一個監聽。
 * @param width 寬，像素
 */
function resize(width: number): void {
  media.width = width
  for (const listener of media.listeners) listener()
}

describe('useScreenSize.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    media.listeners.clear()
  })

  describe('useScreenSize', () => {
    it('手機的寬 → 手機；跨過平板與桌機的寬 → 照著換；卸下 → 收掉監聽', async () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        addEventListener: (_: string, f: () => void) => media.listeners.add(f),
        get matches() {
          return media.width >= Number(/(\d+)rem/.exec(query)?.[1] ?? 0) * 16
        },
        removeEventListener: (_: string, f: () => void) => media.listeners.delete(f),
      }))
      resize(390)
      const wrapper = mount(Probe)
      const seen = [wrapper.text()]
      resize(820)
      await wrapper.vm.$nextTick()
      seen.push(wrapper.text())
      resize(1440)
      await wrapper.vm.$nextTick()
      seen.push(wrapper.text())
      wrapper.unmount()
      expect([seen, media.listeners.size]).toEqual([['phone', 'tablet', 'desk'], 0])
    })
  })
})
