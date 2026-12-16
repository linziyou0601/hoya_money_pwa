/** 手機鍵盤遮住的高：iOS 的 Safari 不照 interactive-widget 縮版面，鍵盤出現時由看得到的範圍算出被遮住的高，寫在根的 --keyboard，沒有單位；彈出的一層照它往上抬。其他瀏覽器照 viewport 縮版面，算出來是 0；元件在 setup 裡呼叫，卸下時收掉 */

import { onBeforeUnmount, onMounted } from 'vue'

/** 寫在根上的變數：鍵盤遮住的高，沒有單位 */
const PROPERTY = '--keyboard'

/**
 * 把鍵盤遮住的高寫在根上：視窗的高減去看得到的範圍的高與上緣的位移，最少是 0。
 */
function lift(): void {
  const view = window.visualViewport
  if (!view) return
  const hidden = Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))
  document.documentElement.style.setProperty(PROPERTY, String(hidden))
}

/**
 * 接上鍵盤遮住的高。
 */
export function useKeyboard(): void {
  // 看得到的範圍縮小或捲動時重算，卸下時收掉並清掉寫在根上的值
  onMounted(() => {
    window.visualViewport?.addEventListener('resize', lift)
    window.visualViewport?.addEventListener('scroll', lift)
    lift()
  })
  onBeforeUnmount(() => {
    window.visualViewport?.removeEventListener('resize', lift)
    window.visualViewport?.removeEventListener('scroll', lift)
    document.documentElement.style.removeProperty(PROPERTY)
  })
}
