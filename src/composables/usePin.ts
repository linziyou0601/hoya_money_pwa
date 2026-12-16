/** 捲動框對準錨點：第一次排好時捲到錨點，寬改變時再對準一次；人捲過或縮放過之後不再對準。元件在 setup 裡交進捲動框的 template ref */

import { onBeforeUnmount, onMounted, type ShallowRef } from 'vue'

/** 捲動和對準的位置差多少以內，算是對準時自己捲的 */
const DRIFT = 1

/**
 * 接上對準：放上畫面時捲動框標上 data-pinned，它或它的第一個子元素大小改變時捲到錨點；捲到別的地方時移除 data-pinned，之後不再對準；離開畫面之前收掉監聽。
 * @param target 捲動框的 template ref
 * @param at 要捲到的 scrollLeft，收到捲動框；交出沒有時不對準
 */
export function usePin(
  target: Readonly<ShallowRef<HTMLElement | null>>,
  at: (el: HTMLElement) => number | undefined,
): void {
  let watch: ResizeObserver | undefined
  let mine: number | undefined

  // 捲到對準以外的地方時不再對準
  const scrolled = (): void => {
    const el = target.value
    if (el && mine !== undefined && Math.abs(el.scrollLeft - mine) > DRIFT) delete el.dataset.pinned
  }

  // 放上畫面時：寬改變時，還在對準就捲到錨點
  onMounted(() => {
    const el = target.value
    if (!el || at(el) === undefined) return
    el.dataset.pinned = ''
    el.addEventListener('scroll', scrolled, { passive: true })
    watch = new ResizeObserver(() => {
      const left = at(el)
      if (!('pinned' in el.dataset) || !el.clientWidth || left === undefined) return
      el.scrollLeft = left
      mine = el.scrollLeft
    })
    watch.observe(el)
    if (el.firstElementChild) watch.observe(el.firstElementChild)
  })

  // 離開畫面之前收掉監聽
  onBeforeUnmount(() => {
    target.value?.removeEventListener('scroll', scrolled)
    watch?.disconnect()
  })
}
