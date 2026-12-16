/** 放不下而捲動的一排：捲動時在 data-more 寫出哪一頭還有東西，那一頭由樣式淡出，第一次量得到大小時把選取的那一顆捲進看得到的範圍。元件在 setup 裡交進那一排的 template ref */

import { onBeforeUnmount, onMounted, type ShallowRef } from 'vue'

/**
 * 哪一頭還有東西：捲過的是開頭，還沒捲到底的是結尾，差一個像素以內不算。
 * @param el 捲動的那一層
 * @param axis 方向
 * @returns start、end 或兩頭都有，以空格分開；兩頭都沒有時是空字串
 */
function moreOf(el: HTMLElement, axis: 'x' | 'y'): string {
  const [at, size, full] =
    axis === 'y'
      ? [el.scrollTop, el.clientHeight, el.scrollHeight]
      : [el.scrollLeft, el.clientWidth, el.scrollWidth]
  return [at > 1 ? 'start' : '', at + size < full - 1 ? 'end' : ''].filter(Boolean).join(' ')
}

/**
 * 寫出哪一頭還有東西，兩頭都沒有時移除 data-more。
 * @param el 捲動的那一層
 * @param axis 方向
 */
function markMore(el: HTMLElement, axis: 'x' | 'y'): void {
  const more = moreOf(el, axis)
  if (more) el.dataset.more = more
  else delete el.dataset.more
}

/**
 * 選取的那一顆捲進看得到的範圍：位置照它的 offsetLeft，兩邊各留捲動那一層的左內距，捲得最少。
 * @param el 捲動的那一層
 */
function bringPicked(el: HTMLElement): void {
  const now = el.querySelector<HTMLElement>(':scope > [aria-pressed="true"]')
  if (!now) return
  const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0
  el.scrollLeft = Math.max(
    0,
    Math.min(now.offsetLeft - pad, now.offsetLeft + now.offsetWidth + pad - el.clientWidth),
  )
}

/**
 * 接上一排的淡出：放上畫面時接上監聽，捲動時重寫哪一頭還有東西，第一次量得到大小時把選取的那一顆捲進看得到的範圍、寫出哪一頭還有東西；離開畫面之前收掉監聽。
 * @param target 捲動的那一層的 template ref
 * @param axis 方向，預設橫向
 */
export function useFade(
  target: Readonly<ShallowRef<HTMLElement | null>>,
  axis: 'x' | 'y' = 'x',
): void {
  let seen: ResizeObserver | undefined
  const scrolled = (): void => {
    if (target.value) markMore(target.value, axis)
  }

  // 放上畫面時：捲動時重寫，第一次量得到大小時捲到選取的那一顆再寫
  onMounted(() => {
    const el = target.value
    if (!el) return
    el.addEventListener('scroll', scrolled)
    seen = new ResizeObserver(() => {
      if (!(axis === 'y' ? el.clientHeight : el.clientWidth)) return
      seen?.disconnect()
      bringPicked(el)
      markMore(el, axis)
    })
    seen.observe(el)
  })

  // 離開畫面之前收掉監聽
  onBeforeUnmount(() => {
    target.value?.removeEventListener('scroll', scrolled)
    seen?.disconnect()
  })
}
