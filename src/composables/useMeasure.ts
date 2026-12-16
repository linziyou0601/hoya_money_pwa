/** 量一個元素：元素第一次排好、大小改變的下一個畫面與元件重畫之後照給的函式重讀一次，讀到的和上一次不同才換，畫面照讀到的重畫。元件在 setup 裡交進元素的 template ref */

import { onBeforeUnmount, onMounted, onUpdated, type ShallowRef, shallowRef } from 'vue'

/**
 * 量 template ref 的元素：排好之後讀一次，大小改變與重畫之後再讀。
 * @param target 元素的 template ref
 * @param read 讀的函式，收到元素
 * @returns 讀到的，還沒排好時沒有
 */
export function useMeasure<T>(
  target: Readonly<ShallowRef<HTMLElement | null>>,
  read: (el: HTMLElement) => T,
): Readonly<ShallowRef<T | undefined>> {
  const value = shallowRef<T>()
  let last: string | undefined
  let watch: ResizeObserver | undefined

  // 讀一次：和上一次不同才換
  const update = (): void => {
    const el = target.value
    if (!el) return
    const next = read(el)
    const text = JSON.stringify(next)
    if (text === last) return
    last = text
    value.value = next
  }

  // 放上畫面時開始量：大小改變時在下一個畫面讀，重畫之後再讀
  onMounted(() => {
    if (!target.value) return
    watch = new ResizeObserver(() => requestAnimationFrame(update))
    watch.observe(target.value)
  })
  onUpdated(update)

  // 離開畫面之前不再量
  onBeforeUnmount(() => watch?.disconnect())
  return value
}
