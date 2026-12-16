/** 提示框：在根上統一聽滑鼠、筆、觸控與鍵盤，讀零件上的 data-tip，沒有寫提示的元素讀被省略的字，交出提示框要寫的每一行，照時機打開、收起根裡浮著的提示框並放到位置。元件在 setup 裡交進根的 template ref，根裡放一個浮著的 BaseTip，行接到交出的那一份 */

import { nextTick, onBeforeUnmount, onMounted, type ShallowRef, shallowRef } from 'vue'

import type { TipLine } from '@/types/parts'

import { MASK_DOTS } from '@/constants/screen'

/** 按鈕上按住多久算長按，毫秒 */
const LONG_MS = 500

/** 長按時手指移動多遠以內不算移動，px */
const SLOP = 8

/** 有動作的元素：觸控時點一下是做它的事，長按才出現提示 */
const ACTIONS = 'button, a[href], input, select, textarea'

/** 浮著的提示框，在根的直接子元素裡找 */
const BOX = ':scope > [data-ui="tip"][data-float]'

/** 隱藏金額時提示裡換成點的數字 */
const DIGITS = /\d[\d,.]*/g

/**
 * 讀進來的一行是提示的一行：字，或字與快捷鍵。
 * @param value 讀進來的一行
 * @returns 是提示的一行時是 true
 */
function isTipLine(value: unknown): value is TipLine {
  return (
    typeof value === 'string' ||
    (Array.isArray(value) && value.length === 2 && value.every((x) => typeof x === 'string'))
  )
}

/**
 * data-tip 的每一行：隱藏金額的地方字裡的數字換成點。
 * @param text data-tip 的值
 * @param masked 在隱藏金額的地方
 * @returns 每一行
 */
function linesOf(text: string, masked: boolean): TipLine[] {
  const read: unknown = JSON.parse(text)
  const lines = Array.isArray(read) ? read.filter(isTipLine) : []
  return lines.map((line) =>
    masked && typeof line === 'string' ? line.replace(DIGITS, MASK_DOTS) : line,
  )
}

/**
 * 元素裡的字被省略了：放不下，樣式是省略號。
 * @param el 元素
 * @returns 被省略時是 true
 */
function clipped(el: Element): boolean {
  return el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis'
}

/**
 * 游標所在的元素的提示：由裡往外找第一個寫了 data-tip 的元素，或字被省略的元素與按鈕裡每一段被省略的字，找到根為止。
 * @param target 游標所在的元素
 * @param root 根
 * @param box 浮著的提示框，裡面的不找
 * @returns 帶提示的元素與每一行，沒有提示時是沒有
 */
function tipFor(
  target: EventTarget | null,
  root: HTMLElement,
  box: Element | null,
): { lines: TipLine[]; source: Element } | undefined {
  for (
    let el: Element | null = target instanceof Element ? target : null;
    el && el !== box;
    el = el.parentElement
  ) {
    const tip = el.getAttribute('data-tip')
    if (tip !== null) {
      const lines = linesOf(tip, el.closest('[data-masked]') !== null)
      return lines.length ? { lines, source: el } : undefined
    }
    const cuts = clipped(el)
      ? [el]
      : el.tagName === 'BUTTON'
        ? [...el.querySelectorAll('*')].filter(clipped)
        : []
    if (cuts.length) return { lines: cuts.map((x) => x.textContent ?? ''), source: el }
    if (el === root) break
  }
  return undefined
}

/**
 * 隨著游標：預設在游標的右下，放不下時在游標的左上。
 * @param event 指標的事件
 * @returns 由間距與提示框的寬高算出預設的與放不下時的左上角
 */
function atCursor(
  event: PointerEvent,
): (gap: number, wide: number, tall: number) => [number, number, number, number] {
  return (gap, wide, tall) => [
    event.clientX + gap,
    event.clientY + gap,
    event.clientX - gap - wide,
    event.clientY - gap - tall,
  ]
}

/**
 * 在元素的下面：預設左緣對齊、在下面，放不下時右緣對齊、在上面。
 * @param el 帶提示的元素
 * @returns 由間距與提示框的寬高算出預設的與放不下時的左上角
 */
function atElement(
  el: Element,
): (gap: number, wide: number, tall: number) => [number, number, number, number] {
  const r = el.getBoundingClientRect()
  return (gap, wide, tall) => [r.left, r.bottom + gap, r.right - wide, r.top - gap - tall]
}

/**
 * 把提示框放好：先選放得下的那一個左上角，再留在根看得到的範圍裡，離游標與邊緣都是提示框的上內距。左上角是畫面上的 px，寫在 --tip-x、--tip-y。
 * @param box 浮著的提示框
 * @param root 根
 * @param corners 由間距與提示框的寬高算出預設的與放不下時的左上角
 */
function place(box: HTMLElement, root: HTMLElement, corners: ReturnType<typeof atCursor>): void {
  const area = root.getBoundingClientRect()
  const view = document.documentElement
  const gap = parseFloat(getComputedStyle(box).paddingTop) || 0
  const [wide, tall] = [box.offsetWidth, box.offsetHeight]
  const [left, top] = [Math.max(0, area.left), Math.max(0, area.top)]
  const [right, bottom] = [
    Math.min(view.clientWidth, area.right),
    Math.min(view.clientHeight, area.bottom),
  ]
  const [x0, y0, x1, y1] = corners(gap, wide, tall)
  const x = x0 + wide > right - gap ? x1 : x0
  const y = y0 + tall > bottom - gap ? y1 : y0
  box.style.setProperty('--tip-x', String(Math.max(left + gap, Math.min(x, right - gap - wide))))
  box.style.setProperty('--tip-y', String(Math.max(top + gap, Math.min(y, bottom - gap - tall))))
}

/**
 * 接上提示框：放上畫面時在根上接上指標、點選與焦點的監聽，在視窗上接上放開、按鍵與捲動，離開畫面之前收掉。
 * 滑鼠與筆停在帶提示的元素上時出現在游標的右下、隨著游標移動；鍵盤的焦點停在上面時出現在那個元素的下面；觸控時點一下沒有動作的東西出現，有動作的元素長按才出現。按下去、拖曳、離開、捲動與按 Esc 時收起。
 * @param root 根的 template ref，裡面放一個浮著的 BaseTip
 * @returns 提示框要寫的每一行
 */
export function useTips(
  root: Readonly<ShallowRef<HTMLElement | null>>,
): Readonly<ShallowRef<TipLine[]>> {
  const lines = shallowRef<TipLine[]>([])
  const fingers = new Set<number>()
  let bound: HTMLElement | undefined
  let current: Element | undefined
  let last: EventTarget | null = null
  let found: ReturnType<typeof tipFor>
  let muted: Element | undefined
  let shown = false
  let hold: { timer: ReturnType<typeof setTimeout>; x: number; y: number } | undefined
  let held = false
  const boxOf = (): HTMLElement | null => root.value?.querySelector<HTMLElement>(BOX) ?? null
  const find = (target: EventTarget | null): ReturnType<typeof tipFor> =>
    root.value ? tipFor(target, root.value, boxOf()) : undefined

  // 收起：提示框留著原本的行，下一次換了元素才重寫
  const hide = (): void => {
    current = undefined
    if (shown) boxOf()?.hidePopover()
    shown = false
  }

  // 寫出提示並放好：換了元素時換掉每一行，畫好之後打開、量提示框的大小再放
  const show = (
    tip: { lines: TipLine[]; source: Element },
    corners: ReturnType<typeof atCursor>,
  ): void => {
    if (tip.source !== current) lines.value = tip.lines
    current = tip.source
    void nextTick(() => {
      const box = boxOf()
      if (current !== tip.source || !box || !root.value) return
      if (!shown) box.showPopover()
      shown = true
      place(box, root.value, corners)
    })
  }

  // 指標移動：觸控移動超過一點時不算長按；滑鼠與筆按著時收起，換了元素時重新找提示，按過的那一個移開之前先不出現
  const moved = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') {
      if (hold && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > SLOP)
        clearTimeout(hold.timer)
      return
    }
    if (event.buttons) return hide()
    if (event.target !== last) {
      last = event.target
      found = find(event.target)
      if (found?.source !== muted) muted = undefined
    }
    if (found && found.source !== muted) show(found, atCursor(event))
    else hide()
  }

  // 離開根：收起，下一次進來重新找
  const left = (): void => {
    last = null
    hide()
  }

  // 按下：滑鼠與筆按下時收起；觸控時第一指落在有動作的元素上，按住半秒、沒有移動才出現，其餘點一下出現，再點同一個或第二指落下時收起
  const pressed = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') {
      muted = found?.source
      return hide()
    }
    fingers.add(event.pointerId)
    clearTimeout(hold?.timer)
    held = false
    const tip = fingers.size === 1 ? find(event.target) : undefined
    if (tip?.source.closest(ACTIONS)) {
      hide()
      const timer = setTimeout(() => {
        held = true
        show(tip, atElement(tip.source))
      }, LONG_MS)
      hold = { timer, x: event.clientX, y: event.clientY }
      return
    }
    if (tip && tip.source !== current) show(tip, atCursor(event))
    else hide()
  }

  // 長按之後放開的那一次點選不算
  const clicked = (event: MouseEvent): void => {
    if (!held) return
    held = false
    event.preventDefault()
    event.stopPropagation()
  }

  // 手指放開或取消：不再算長按
  const released = (event: PointerEvent): void => {
    fingers.delete(event.pointerId)
    clearTimeout(hold?.timer)
  }

  // 鍵盤的焦點：停在帶提示的元素上時出現在它下面
  const focused = (event: FocusEvent): void => {
    const target = event.target
    const tip =
      target instanceof Element && target.matches(':focus-visible') ? find(target) : undefined
    if (tip) show(tip, atElement(tip.source))
  }

  // 按 Esc 時收起
  const keyed = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') hide()
  }

  // 捲動時元素離開游標：收起，下一次移動重新找
  const scrolled = (): void => {
    last = null
    hide()
  }

  // 放上畫面時接上監聽
  onMounted(() => {
    bound = root.value ?? undefined
    if (!bound) return
    bound.addEventListener('pointermove', moved)
    bound.addEventListener('pointerleave', left)
    bound.addEventListener('pointerdown', pressed)
    bound.addEventListener('click', clicked, true)
    bound.addEventListener('focusin', focused)
    bound.addEventListener('focusout', hide)
    window.addEventListener('pointerup', released)
    window.addEventListener('pointercancel', released)
    window.addEventListener('keydown', keyed)
    window.addEventListener('scroll', scrolled, true)
  })

  // 離開畫面之前收掉監聽與長按的計時
  onBeforeUnmount(() => {
    bound?.removeEventListener('pointermove', moved)
    bound?.removeEventListener('pointerleave', left)
    bound?.removeEventListener('pointerdown', pressed)
    bound?.removeEventListener('click', clicked, true)
    bound?.removeEventListener('focusin', focused)
    bound?.removeEventListener('focusout', hide)
    window.removeEventListener('pointerup', released)
    window.removeEventListener('pointercancel', released)
    window.removeEventListener('keydown', keyed)
    window.removeEventListener('scroll', scrolled, true)
    clearTimeout(hold?.timer)
  })
  return lines
}
