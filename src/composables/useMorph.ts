/** 收合與展開的變形：狀態改變前的那一個與改變後的那一個之間用 View Transitions 變形，變形的那一個只在變形時帶 data-morph；瀏覽器不支援或減少動態時直接改。元件在 setup 裡交進放它們的那一層的 template ref */

import { nextTick, type ShallowRef } from 'vue'

/**
 * 標上變形的記號。
 * @param root 放它們的那一層
 * @param selector 那一個東西的選擇器
 */
function mark(root: HTMLElement, selector: string): void {
  root.querySelector(selector)?.setAttribute('data-morph', '')
}

/**
 * 接上變形：交回一個函式，改狀態之前標上之前的那一個，改完、畫面更新之後標上之後的那一個，變形完收掉記號。
 * @param root 放它們的那一層的 template ref
 * @returns 變形的函式：之前的選擇器、之後的選擇器與改狀態的函式；沒有那一層、瀏覽器不支援或減少動態時直接改狀態
 */
export function useMorph(
  root: Readonly<ShallowRef<HTMLElement | null>>,
): (from: string, to: string, change: () => void) => Promise<void> {
  return async (from, to, change) => {
    const box = root.value
    const still =
      !box ||
      typeof document.startViewTransition !== 'function' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!box || still) {
      change()
      return
    }
    mark(box, from)
    const turn = document.startViewTransition(async () => {
      change()
      await nextTick()
      mark(box, to)
    })
    // 變形完：收掉每一個記號
    await turn.finished.finally(() => {
      for (const one of box.querySelectorAll('[data-morph]')) one.removeAttribute('data-morph')
    })
  }
}
