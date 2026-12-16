/** useMorph.ts 的測試：不支援 View Transitions 時直接改狀態；支援時改之前標上之前的那一個、改完標上之後的那一個，變形完收掉記號 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'

import { useMorph } from '../useMorph'

/**
 * 一層：裡面有之前與之後的那一個。
 * @returns 那一層
 */
function boxOf(): HTMLElement {
  const box = document.createElement('div')
  box.innerHTML = '<button data-corner></button><section data-opened></section>'
  return box
}

describe('useMorph.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document, 'startViewTransition')
  })

  describe('useMorph', () => {
    it('瀏覽器不支援 → 直接改狀態，不標記號', async () => {
      const box = boxOf()
      const change = vi.fn<() => void>()
      await useMorph(shallowRef(box))('[data-corner]', '[data-opened]', change)
      expect(change).toHaveBeenCalledOnce()
      expect(box.querySelector('[data-morph]')).toBeNull()
    })

    it('支援 → 改之前標上之前的那一個，改完標上之後的那一個，變形完收掉記號', async () => {
      const box = boxOf()
      const seen: string[] = []
      vi.stubGlobal('matchMedia', () => ({ matches: false }))
      Object.defineProperty(document, 'startViewTransition', {
        configurable: true,
        value: (update: () => Promise<void>) => {
          seen.push(`before:${box.querySelector('[data-corner]')?.hasAttribute('data-morph')}`)
          const done = update().then(() => {
            seen.push(`after:${box.querySelector('[data-opened]')?.hasAttribute('data-morph')}`)
          })
          return { finished: done }
        },
      })
      await useMorph(shallowRef(box))('[data-corner]', '[data-opened]', () => seen.push('change'))
      expect(seen).toEqual(['before:true', 'change', 'after:true'])
      expect(box.querySelector('[data-morph]')).toBeNull()
    })
  })
})
