/** useCenter.ts 的測試：一排第一次量得到寬、有選取的那一格時把那一格捲到正中間，只捲一次，捲動的那一層可以在零件裡面 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import { useCenter } from '../useCenter'

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notify: (() => void) | undefined

/** 量大小的觀察者停止觀察過 */
let stopped = false

/**
 * 量好位置的一排：看得到的寬、選取的那一格的位置與寬。
 * @param width 看得到的寬
 * @param left 選取的那一格的左緣，相對於視窗
 * @param size 選取的那一格的寬
 * @returns 那一排與放進去的捲動的那一層
 */
function rowOf(width: number, left: number, size: number) {
  const Row = defineComponent({
    setup() {
      const center = useCenter('[data-strip]')
      return () =>
        h('div', { ref: center }, [
          h('div', { 'data-strip': '' }, [h('button', { 'aria-pressed': 'true' })]),
        ])
    },
  })
  const wrapper = mount(Row)
  const strip = wrapper.get('[data-strip]').element
  const cell = wrapper.get('button').element
  Object.defineProperty(strip, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(strip, 'getBoundingClientRect', { value: () => ({ left: 0 }) })
  Object.defineProperty(cell, 'getBoundingClientRect', { value: () => ({ left }) })
  Object.defineProperty(cell, 'offsetWidth', { value: size })
  return { strip, wrapper }
}

describe('useCenter.ts', () => {
  beforeEach(() => {
    stopped = false
    vi.stubGlobal('ResizeObserver', function (callback: () => void) {
      notify = callback
      return {
        disconnect: () => {
          stopped = true
          notify = undefined
        },
        observe: () => {},
      }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('useCenter', () => {
    it('量到寬、有選取的那一格 → 捲到那一格在正中間，之後不再觀察', () => {
      const { strip } = rowOf(300, 500, 100)
      notify?.()
      expect(strip.scrollLeft).toBe(400)
      expect(stopped).toBe(true)
    })

    it('還量不到寬 → 不捲，量到寬之後才捲', () => {
      const { strip } = rowOf(0, 500, 100)
      notify?.()
      expect(strip.scrollLeft).toBe(0)
      Object.defineProperty(strip, 'clientWidth', { value: 300 })
      notify?.()
      expect(strip.scrollLeft).toBe(400)
    })
  })
})
