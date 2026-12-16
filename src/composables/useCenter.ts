/** 一排選取的那一格捲到正中間：一排第一次量得到寬、有選取的那一格時捲一次。元件把交出的函式放在那一排的 ref */

import type { ComponentPublicInstance } from 'vue'

/**
 * 接上一排的置中：第一次量得到寬、有選取的那一格時，把那一格捲到一排的正中間，每一排只捲一次。
 * @param inner 捲動的那一層在 ref 的元素裡的選擇器，沒有時 ref 的元素自己是捲動的那一層
 * @returns 放在 ref 的函式，收那一排的元素或零件，離開畫面時收到的是沒有值，不處理
 */
export function useCenter(
  inner?: string,
): (target: Element | ComponentPublicInstance | null) => void {
  const done = new WeakSet<Element>()
  return (target) => {
    const root: unknown = target instanceof Element ? target : target?.$el
    const el = root instanceof HTMLElement && inner ? root.querySelector(inner) : root
    if (!(el instanceof HTMLElement) || done.has(el)) return
    done.add(el)

    // 量得到寬、有選取的那一格之前不捲，捲完不再觀察
    const seen = new ResizeObserver(() => {
      const on = el.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (!el.clientWidth || !on) return
      seen.disconnect()
      el.scrollLeft +=
        on.getBoundingClientRect().left -
        el.getBoundingClientRect().left -
        (el.clientWidth - on.offsetWidth) / 2
    })
    seen.observe(el)
  }
}
