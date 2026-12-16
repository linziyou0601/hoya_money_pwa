/** 圖的縮放與平移：一個根裡每一張有繪圖區的圖，按住 Ctrl 滾動或捏合時以游標為中心放大，按住拖曳時平移。倍數寫在捲動框的 --zoom，繪圖區的寬乘上它 */

import { onBeforeUnmount, onMounted, type ShallowRef } from 'vue'

/** 最多放大幾倍 */
const ZOOM_MAX = 6

/** 滾輪滾一個單位放大的比例 */
const WHEEL = 0.0015

/** 按住拖曳超過幾個像素才算拖曳 */
const DRAG = 4

/**
 * 事件的目標所在的捲動框：有繪圖區的圖的捲動框。
 * @param target 事件的目標
 * @returns 捲動框，不在有繪圖區的圖裡時沒有
 */
function viewOf(target: EventTarget | null): HTMLElement | undefined {
  const view =
    target instanceof Element
      ? target.closest<HTMLElement>('[data-ui="chart"] [data-scroll]')
      : null
  return view?.querySelector('[data-plot]') ? view : undefined
}

/**
 * 以畫面上的一個 x 為中心縮放：那個 x 對到的那一點，縮放之後留在同一個 x；縮放過的捲動框不再對準錨點。
 * @param view 捲動框
 * @param factor 放大的比例
 * @param clientX 中心在畫面上的 x
 */
function zoomAt(view: HTMLElement, factor: number, clientX: number): void {
  const now = Number(view.style.getPropertyValue('--zoom')) || 1
  const next = Math.min(ZOOM_MAX, Math.max(1, now * factor))
  if (next === now) return
  const x = clientX - view.getBoundingClientRect().left
  const ratio = (view.scrollLeft + x) / view.scrollWidth
  delete view.dataset.pinned
  view.style.setProperty('--zoom', String(next))
  view.scrollLeft = ratio * view.scrollWidth - x
}

/**
 * 兩指之間的距離。
 * @param touches 兩指
 * @returns 距離，最少 1
 */
function spreadOf(touches: TouchList): number {
  const [a, b] = [touches[0], touches[1]]
  return a && b ? Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) : 1
}

/**
 * 在根上接上滾輪、捏合、拖曳與點選的監聽，收掉的訊號發出時一起收掉。
 * @param root 根
 * @param signal 收掉的訊號
 */
function bind(root: HTMLElement, signal: AbortSignal): void {
  // 滾輪：按住 Ctrl 時縮放，其餘交給瀏覽器捲動
  root.addEventListener(
    'wheel',
    (e) => {
      const view = viewOf(e.target)
      if (!view || !e.ctrlKey) return
      e.preventDefault()
      zoomAt(view, Math.exp(-e.deltaY * WHEEL), e.clientX)
    },
    { passive: false, signal },
  )

  // 兩指捏合：中心是兩指的中點
  let pinch: { spread: number; view: HTMLElement } | undefined
  root.addEventListener(
    'touchstart',
    (e) => {
      const view = viewOf(e.target)
      if (view && e.touches.length === 2) pinch = { spread: spreadOf(e.touches), view }
    },
    { passive: true, signal },
  )
  root.addEventListener(
    'touchmove',
    (e) => {
      const [a, b] = [e.touches[0], e.touches[1]]
      if (!pinch || !a || !b || e.touches.length !== 2) return
      e.preventDefault()
      const spread = spreadOf(e.touches)
      zoomAt(pinch.view, spread / pinch.spread, (a.clientX + b.clientX) / 2)
      pinch.spread = spread
    },
    { passive: false, signal },
  )
  for (const type of ['touchend', 'touchcancel'] as const) {
    root.addEventListener(
      type,
      (e) => {
        if (e.touches.length < 2) pinch = undefined
      },
      { signal },
    )
  }

  // 滑鼠拖曳：內容比捲動框寬時，按住左鍵拖曳超過一點點就捲動
  let swallow = false
  root.addEventListener(
    'pointerdown',
    (e) => {
      swallow = false
      const view = viewOf(e.target)
      if (!view || e.pointerType !== 'mouse' || e.button !== 0) return
      if (view.scrollWidth <= view.clientWidth) return
      const startX = e.clientX
      const startLeft = view.scrollLeft
      let dragging = false
      const drag = (moved: PointerEvent): void => {
        const dx = moved.clientX - startX
        if (!dragging && Math.abs(dx) <= DRAG) return
        dragging = true
        view.dataset.dragging = ''
        view.scrollLeft = startLeft - dx
      }
      const drop = (): void => {
        removeEventListener('pointermove', drag)
        removeEventListener('pointerup', drop)
        removeEventListener('pointercancel', drop)
        delete view.dataset.dragging
        swallow = dragging
      }
      addEventListener('pointermove', drag, { signal })
      addEventListener('pointerup', drop, { signal })
      addEventListener('pointercancel', drop, { signal })
    },
    { signal },
  )

  // 拖曳之後放開的那一次點選不發出
  root.addEventListener(
    'click',
    (e) => {
      if (!swallow) return
      swallow = false
      e.stopPropagation()
      e.preventDefault()
    },
    { capture: true, signal },
  )
}

/**
 * 接上縮放與平移：放上畫面時在根上接上監聽，離開畫面之前收掉。滾輪按住 Ctrl 時縮放，觸控板捏合也帶 Ctrl；兩指捏合照距離的變化縮放；滑鼠按住左鍵拖曳時捲動，放開後的那一次點選不發出。
 * @param root 根的 template ref
 */
export function useZoom(root: Readonly<ShallowRef<HTMLElement | null>>): void {
  const off = new AbortController()
  onMounted(() => {
    if (root.value) bind(root.value, off.signal)
  })
  onBeforeUnmount(() => off.abort())
}
