/** 螢幕的種類：照視窗的寬，Tailwind 的 md 以上是平板、xl 以上是桌機；元件在 setup 裡呼叫，寬改變時照著換，卸下時收掉 */

import { onBeforeUnmount, onMounted, readonly, ref, type Ref } from 'vue'

import type { ScreenSize } from '@/types/page'

/** 平板的寬：Tailwind 的 md */
const TABLET = '(min-width: 48rem)'

/** 桌機的寬：Tailwind 的 xl */
const DESK = '(min-width: 80rem)'

/**
 * 現在的螢幕的種類：執行環境沒有 matchMedia 時是手機。
 * @returns 螢幕的種類
 */
function sizeNow(): ScreenSize {
  if (typeof window.matchMedia !== 'function') return 'phone'
  if (window.matchMedia(DESK).matches) return 'desk'
  return window.matchMedia(TABLET).matches ? 'tablet' : 'phone'
}

/**
 * 接上螢幕的種類。
 * @returns 螢幕的種類，視窗的寬跨過平板或桌機的寬時換
 */
export function useScreenSize(): Readonly<Ref<ScreenSize>> {
  const size = ref(sizeNow())
  const update = (): void => {
    size.value = sizeNow()
  }
  const queries =
    typeof window.matchMedia === 'function'
      ? [window.matchMedia(TABLET), window.matchMedia(DESK)]
      : []

  // 寬跨過的時候換，卸下時收掉
  onMounted(() => {
    for (const q of queries) q.addEventListener('change', update)
  })
  onBeforeUnmount(() => {
    for (const q of queries) q.removeEventListener('change', update)
  })
  return readonly(size)
}
