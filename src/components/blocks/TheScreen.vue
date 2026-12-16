<script setup lang="ts">
/** 撐滿螢幕的一頁：由下往上是島、HUD 與打開的一頁。HUD 是頂列、任務追蹤、目前的頁面、導覽後面的一層底、導覽與提示訊息，空白的地方點得到後面的島；打開的是整頁時它佔滿螢幕、HUD 藏起來，是視窗時後面一層暗幕。有打開的一層時後面的島與 HUD 帶 inert，焦點與點擊都留在打開的那一層；打開時焦點移進那一層、搜尋那一頁是打字的那一格，關掉時回到打開它的那一顆。手機上目前的頁面是由下面升起的底部面板，停在滿、一般、總覽、最低其中一段，按住把手或標題列上下拖、放開時停到最近的一段，按把手換下一段，焦點在把手上時按上下鍵。平板與桌機上目前的頁面與打開的視窗按住標題列拖、留在螢幕裡，右緣的把手往左右拉換寬度、放開時吸到最近的一種寬，按一下換下一種，焦點在把手上時按左右鍵。停的那一段、拖過的位置與寬記在這裡，照頁面的鍵放回去 */

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue'

import type { Detent, ScreenLayers, SpotValue, WidthSpot, WidthStep } from '@/types/page'

import BaseGrab from '@/components/base/container/BaseGrab.vue'
import BaseScrim from '@/components/base/container/BaseScrim.vue'
import BaseShade from '@/components/base/container/BaseShade.vue'

/** 拖曳的視窗：目前的頁面或打開的視窗 */
type Pane = 'main' | 'open'

/** 每一種寬與停得下的幾種 */
type Widths = Record<WidthStep, number> & {
  /** 停得下的幾種，由窄到寬 */
  steps: WidthStep[]
}

/** 屬性 */
const props = defineProps<{
  /** 這一頁的幾層 */
  screen: ScreenLayers
}>()

/** 插槽 */
const slots = defineSlots<{
  /** 島 */
  island?: () => unknown
  /** 頂列 */
  top?: () => unknown
  /** 導覽 */
  nav?: () => unknown
  /** 任務追蹤 */
  tracker?: () => unknown
  /** 目前的頁面 */
  main?: () => unknown
  /** 打開的一頁 */
  open?: () => unknown
  /** 提示訊息 */
  toast?: () => unknown
}>()

/** 底部面板的每一段，由高到低 */
const DETENTS: Detent[] = ['full', 'normal', 'summary', 'low']

/** 一般那一段的上緣在螢幕的幾成高 */
const NORMAL = 0.3

/** 總覽那一段最高到螢幕的幾成高 */
const SUMMARY = 0.55

/** 視窗的幾種寬：標準以外的欄數 */
const COLUMNS = [8, 12, 16] as const

/** 移動不到這個距離算按一下 */
const TAP = 4

/** 可以聚焦的元素 */
const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** 打開一層時游標先放進去的地方：搜尋那一頁最上面的一格 */
const FIRST = '[data-first] input'

/** 一頁：撐滿一種螢幕，裡面的幾層疊在一起，量自己的大小；拖過的視窗照 --dx 與 --dy 移位，拉過寬的視窗照 --width 取寬，都是沒有單位的數；正在收合或展開的那一個帶著變形的名稱 */
const SCREEN =
  'relative isolate box-border h-full min-w-0 overflow-hidden [container-type:size] [--dx:0] [--dy:0] [--sheet-y:0] [&_[data-moved]]:[translate:calc(var(--dx)*1px)_calc(var(--dy)*1px)] [&_[data-widened]]:w-[calc(var(--width)*1px)] [&_[data-widened]]:max-w-none [&_[data-morph]]:[view-transition-name:hud-morph]'

/** HUD：外圈一個面板的間距，三列是頂列、中間與導覽，空白的地方點得到後面的島 */
const HUD =
  'pointer-events-none absolute inset-0 box-border grid grid-rows-[auto_minmax(0,1fr)_auto] gap-item p-panel'

/** 目前的頁面與任務追蹤：一格，在頂列上面、導覽下面 */
const LAYER = 'z-2 grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]'

/** 手機上的目前的頁面：由下面升起，上緣照停的那一段，拖曳與重畫出來的那一刻不跑過場 */
const SHEET =
  'pointer-events-none absolute inset-x-0 top-[30cqh] bottom-0 data-placed:top-[calc(var(--sheet-y)*1px)] data-placed:not-data-dragging:not-data-still:[transition:top_var(--duration-quick)_var(--ease-out)]'

/** 導覽後面的一層底：螢幕的下緣到導覽上緣 */
const SHADE =
  'absolute inset-x-0 bottom-0 z-2 h-[calc(var(--spacing-control)*2+var(--spacing-panel)*2)] min-h-0 min-w-0'

/** 調寬度的把手的位置：感應範圍的中線對齊視窗右緣、上下置中，膠囊在視窗外面 */
const GRIP = 'absolute top-1/2 end-[calc(var(--spacing-control)/-2)] z-1 -translate-y-1/2'

/** 把手的外距：面板裡排在最後的把手上下各往外一行，視窗裡沒有 */
const GRIP_MARGINS: Record<Pane, string> = { main: '-my-line mx-0', open: 'm-0' }

/** 拖過的位置與寬：照頁面的鍵 */
const spots = props.screen.spots ?? new Map<string, SpotValue>()

/** 每一個接上監聽的元素與收掉的函式 */
const bound = new Map<HTMLElement, () => void>()

/** 接上的時候的螢幕是手機：換成另一種螢幕時整批收掉重接 */
let boundPhone: boolean | undefined

/** 拖底部面板的那一次 */
let sheetDrag: { y: number; top: number; stops: Record<Detent, number>; moved: number } | undefined

/** 拉寬度的那一次 */
let widen: { x: number; w: number; steps: Widths; moved: number } | undefined

/** 打開一層之前焦點所在的那一顆：關掉時焦點回到它 */
let opener: HTMLElement | undefined

/** 這一頁 */
const root = useTemplateRef('root')

/** 放目前的頁面的那一層 */
const mainBox = useTemplateRef('mainBox')

/** 放打開的一頁的那一層 */
const openBox = useTemplateRef('openBox')

/** 底部面板停的那一段 */
const detent = ref<Detent>(props.screen.sheet?.at() ?? 'normal')

/** 底部面板的上緣，相對螢幕的上緣 */
const sheetY = ref(props.screen.sheet?.y?.())

/** 重畫出來的那一刻：放在原來的位置，不跑過場 */
const still = ref(sheetY.value !== undefined)

/** 底部面板正在拖 */
const dragging = ref(false)

/** 平板與桌機上的目前的頁面 */
const mainWin = shallowRef<HTMLElement>()

/** 平板與桌機上打開的視窗 */
const openWin = shallowRef<HTMLElement>()

/** 正在拉的那一個把手 */
const widening = ref<Pane>()

/** 手機 */
const phone = computed(() => (props.screen.size ?? 'phone') === 'phone')

/** 有打開的一層：後面的島與 HUD 帶 inert */
const opened = computed(() => Boolean(props.screen.open && slots.open))

/** 打開的是整頁：佔滿螢幕，HUD 藏起來 */
const covered = computed(() => opened.value && props.screen.open === 'page')

/**
 * 目前的頁面的那一頁：放目前的頁面的那一層的第一個元素。
 * @returns 那一頁，沒有時是沒有
 */
function pageOf(): HTMLElement | undefined {
  const el = mainBox.value?.firstElementChild
  return el instanceof HTMLElement ? el : undefined
}

/**
 * 底部面板每一段的上緣：總覽與最低讓出導覽的高，最低那一段留得下標題列與內容上下的內距，總覽那一段最高到五成五。
 * @returns 每一段的像素，沒有螢幕或那一頁時沒有
 */
function detentsOf(): Record<Detent, number> | undefined {
  const screen = root.value
  const page = pageOf()
  if (!screen || !page) return undefined
  const outer = screen.getBoundingClientRect()
  const top = page.getBoundingClientRect().top
  const bottomOf = (selector: string): number =>
    page.querySelector(selector)?.getBoundingClientRect().bottom ?? top

  // 導覽讓出的高與內容上下的內距
  const nav = screen.querySelector(':scope > [data-hud] > [data-ui="navbar"]')
  const room = outer.height - (nav ? outer.bottom - nav.getBoundingClientRect().top : 0)
  const body = page.querySelector(':scope > [data-body]')
  const style = body ? getComputedStyle(body) : undefined
  const pad = style ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : 0

  // 最低只有標題列，總覽到釘住的一段與第一段
  const low = outer.height - (bottomOf(':scope > header') - top) - pad
  const shown = Math.max(bottomOf(':scope > [data-head]'), bottomOf(':scope > [data-body] > *'))
  const summary = room - (shown - top)
  return {
    full: 0,
    low: Math.round(low),
    normal: Math.round(outer.height * NORMAL),
    summary: Math.round(Math.min(low, Math.max(outer.height * SUMMARY, summary))),
  }
}

/**
 * 底部面板停到一段：記下那一段與上緣；不跑過場的那一次下一刻才恢復過場。
 * @param name 那一段
 * @param quiet 不跑過場
 */
function place(name: Detent, quiet = false): void {
  const stops = detentsOf()
  if (!stops) return
  if (quiet) still.value = true
  sheetY.value = stops[name]
  detent.value = name
  props.screen.sheet?.set(name, stops[name])
  if (quiet) requestAnimationFrame(() => (still.value = false))
}

/**
 * 按住把手或標題列：標題列上的按鈕保留按鈕的操作。
 * @param event 按下的那一刻
 */
function sheetDown(event: PointerEvent): void {
  const target = event.target instanceof Element ? event.target : null
  const screen = root.value
  const box = mainBox.value
  const stops = detentsOf()
  if (!screen || !box || !stops || (target?.closest('button') && !target.closest('[data-grab]')))
    return
  const top = box.getBoundingClientRect().top - screen.getBoundingClientRect().top
  sheetDrag = { moved: 0, stops, top, y: event.clientY }
  dragging.value = true
  if (event.currentTarget instanceof Element)
    event.currentTarget.setPointerCapture?.(event.pointerId)
}

/**
 * 拖著底部面板：隨著手指連續移動，停在滿與最低之間。
 * @param event 移動的那一刻
 */
function sheetMove(event: PointerEvent): void {
  if (!sheetDrag) return
  const { stops, top, y } = sheetDrag
  sheetDrag.moved = Math.max(sheetDrag.moved, Math.abs(event.clientY - y))
  sheetY.value = Math.round(Math.min(stops.low, Math.max(0, top + event.clientY - y)))
}

/**
 * 放開底部面板：停到最近的一段；在把手上按一下換下一段。
 * @param event 放開的那一刻
 */
function sheetUp(event: PointerEvent): void {
  if (!sheetDrag) return
  const { moved, stops, top, y } = sheetDrag
  const now = top + event.clientY - y
  const near = DETENTS.reduce((a, k) =>
    Math.abs(stops[k] - now) < Math.abs(stops[a] - now) ? k : a,
  )
  const tap = moved < TAP && event.target instanceof Element && event.target.closest('[data-grab]')
  sheetDrag = undefined
  dragging.value = false
  place(tap ? (DETENTS[(DETENTS.indexOf(detent.value) + 1) % DETENTS.length] ?? near) : near)
}

/**
 * 焦點在把手上按上下鍵：往上一段或往下一段。
 * @param event 按鍵
 */
function sheetKey(event: KeyboardEvent): void {
  const k = DETENTS.indexOf(detent.value)
  const to =
    event.key === 'ArrowUp'
      ? DETENTS[k - 1]
      : event.key === 'ArrowDown'
        ? DETENTS[k + 1]
        : undefined
  if (!to) return
  event.preventDefault()
  place(to)
}

/**
 * 接上底部面板的拖曳：把手與標題列，收掉的函式記在一起。
 * @param page 目前的頁面
 */
function bindSheet(page: HTMLElement): void {
  if (bound.has(page)) return
  const parts = [page.querySelector(':scope > [data-grab]'), page.querySelector(':scope > header')]
  const handles = parts.filter((el): el is HTMLElement => el instanceof HTMLElement)
  for (const el of handles) {
    el.addEventListener('pointerdown', sheetDown)
    el.addEventListener('pointermove', sheetMove)
    el.addEventListener('pointerup', sheetUp)
    el.addEventListener('pointercancel', sheetUp)
  }
  const grab = handles.find((el) => el.matches('[data-grab]'))
  grab?.addEventListener('keydown', sheetKey)
  bound.set(page, () => {
    for (const el of handles) {
      el.removeEventListener('pointerdown', sheetDown)
      el.removeEventListener('pointermove', sheetMove)
      el.removeEventListener('pointerup', sheetUp)
      el.removeEventListener('pointercancel', sheetUp)
    }
    grab?.removeEventListener('keydown', sheetKey)
  })
}

/**
 * 視窗移到拖過的位置。
 * @param win 視窗
 * @param at 拖過的距離
 */
function put(win: HTMLElement, at: [number, number]): void {
  win.style.setProperty('--dx', String(at[0]))
  win.style.setProperty('--dy', String(at[1]))
  win.setAttribute('data-moved', '')
}

/**
 * 接上視窗的拖放：按住標題列拖，留在螢幕裡，拖過的距離照鍵記下來；重畫之後放回去。
 * @param win 視窗
 * @param key 頁面的鍵
 */
function bindMove(win: HTMLElement, key: string): void {
  if (bound.has(win)) return
  const handle = win.querySelector(':scope > header')
  const was = spots.get(key)
  if (Array.isArray(was)) put(win, was)
  if (!(handle instanceof HTMLElement)) return
  handle.setAttribute('data-drag-by', '')
  handle.style.cursor = 'grab'
  handle.style.touchAction = 'none'
  let drag: { x: number; y: number; from: [number, number]; lo: number[]; hi: number[] } | undefined

  // 按住：記下起點與留在螢幕裡的範圍
  const down = (event: PointerEvent): void => {
    const target = event.target instanceof Element ? event.target : null
    const screen = root.value
    if (!screen || target?.closest('button, input, select, textarea')) return
    const now = spots.get(key)
    const from: [number, number] = Array.isArray(now) ? now : [0, 0]
    const outer = screen.getBoundingClientRect()
    const box = win.getBoundingClientRect()
    drag = {
      from,
      hi: [outer.right - box.right + from[0], outer.bottom - box.bottom + from[1]],
      lo: [outer.left - box.left + from[0], outer.top - box.top + from[1]],
      x: event.clientX,
      y: event.clientY,
    }
    handle.setPointerCapture?.(event.pointerId)
  }

  // 拖：隨著手，留在螢幕裡
  const move = (event: PointerEvent): void => {
    if (!drag) return
    const { from, hi, lo, x, y } = drag
    const along = (i: 0 | 1, d: number): number =>
      Math.round(Math.min(hi[i] ?? 0, Math.max(lo[i] ?? 0, from[i] + d)))
    const at: [number, number] = [along(0, event.clientX - x), along(1, event.clientY - y)]
    spots.set(key, at)
    put(win, at)
  }
  const up = (): void => {
    drag = undefined
  }
  handle.addEventListener('pointerdown', down)
  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', up)
  handle.addEventListener('pointercancel', up)
  bound.set(win, () => {
    handle.removeEventListener('pointerdown', down)
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', up)
    handle.removeEventListener('pointercancel', up)
  })
}

/**
 * 幾個長度：一次放好幾個看不見的元素、一起量、一起收掉。
 * @param el 放它們的地方
 * @param lengths CSS 的長度
 * @returns 每一個的像素
 */
function lengthsOf(el: HTMLElement, lengths: string[]): number[] {
  const probes = lengths.map((css) => {
    const probe = document.createElement('i')
    probe.style.cssText = `position:absolute;visibility:hidden;width:${css}`
    return probe
  })
  el.append(...probes)
  const widths = probes.map((probe) => probe.getBoundingClientRect().width)
  for (const probe of probes) probe.remove()
  return widths
}

/**
 * 視窗的每一種寬：標準、八欄、十二欄、十六欄與滿；放不下的那一種和滿相同，和下一種差不到一格資訊卡寬的併到下一種。
 * @param win 視窗
 * @returns 每一種寬與停得下的幾種，沒有螢幕時沒有
 */
function widthsOf(win: HTMLElement): Widths | undefined {
  const screen = root.value
  if (!screen) return undefined
  const [gap = 0, cell = 0, pane = 0, ...cols] = lengthsOf(screen, [
    'var(--spacing-panel)',
    'calc(var(--spacing-control) * 4)',
    'var(--container-pane)',
    ...COLUMNS.map(
      (n) =>
        `calc(var(--spacing-control) * 2 * ${n} + var(--spacing-item) * ${n - 1} + var(--spacing-panel) * 2)`,
    ),
  ])

  // 滿：目前的頁面到任務追蹤，沒有時到螢幕右緣；對話框是打開的那一層的寬；都留一段面板的內距
  const outer = screen.getBoundingClientRect()
  const side = screen.querySelector(':scope > [data-hud] > aside')?.getBoundingClientRect()
  const left = win.getBoundingClientRect().left
  const full = Math.round(
    win.matches('[data-ui="dialog"]')
      ? (win.parentElement?.getBoundingClientRect().width ?? 0) - gap * 2
      : (side?.width ? side.left : outer.right) - gap - left,
  )
  const style = getComputedStyle(win)
  const edges = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)
  const [c8 = 0, c12 = 0, c16 = 0] = cols
  const ws: Record<WidthStep, number> = {
    cols12: Math.min(c12 + edges, full),
    cols16: Math.min(c16 + edges, full),
    cols8: Math.min(c8 + edges, full),
    full,
    pane: Math.min(pane, full),
  }

  // 停得下的幾種：和前一種差一格資訊卡寬，也和滿差一格
  const steps: WidthStep[] = ['pane']
  for (const k of ['cols8', 'cols12', 'cols16', 'full'] as const) {
    const last = steps.at(-1) ?? 'pane'
    if (ws[k] - ws[last] >= cell && (k === 'full' || ws.full - ws[k] >= cell)) steps.push(k)
  }
  if (steps.at(-1) !== 'full' && ws.full - ws.pane >= cell) steps.push('full')
  return { ...ws, steps }
}

/**
 * 視窗換成一個寬：拖曳中不跑過場，其餘彈一下停好。
 * @param win 視窗
 * @param px 寬
 * @param quiet 不跑過場
 */
function stretch(win: HTMLElement, px: number, quiet: boolean): void {
  win.style.transition = quiet ? 'none' : 'width var(--duration-quick) var(--ease-spring)'
  win.style.setProperty('--width', String(Math.round(px)))
  win.setAttribute('data-widened', '')
}

/**
 * 拉寬度的那一個視窗與它的鍵。
 * @param which 目前的頁面或打開的視窗
 * @returns 視窗與鍵，沒有時沒有
 */
function windowOf(which: Pane): { win: HTMLElement; key: string } | undefined {
  const win = which === 'main' ? mainWin.value : openWin.value
  return win ? { key: `${win.dataset.page ?? which}|width`, win } : undefined
}

/**
 * 記下的寬。
 * @param key 寬的鍵
 * @returns 記下的寬，沒有拉過時沒有
 */
function widthAt(key: string): WidthSpot | undefined {
  const was = spots.get(key)
  return was && !Array.isArray(was) ? was : undefined
}

/**
 * 停到一種寬：照現在的螢幕量出那一種的像素，記下來；沒有拉過、停在標準的不動。
 * @param which 目前的頁面或打開的視窗
 * @param name 那一種寬
 * @param quiet 不跑過場
 */
function placeWidth(which: Pane, name: WidthStep, quiet = false): void {
  const one = windowOf(which)
  const ws = one && widthsOf(one.win)
  if (!one || !ws || (!spots.has(one.key) && name === 'pane')) return
  spots.set(one.key, { at: name, px: ws[name] })
  stretch(one.win, ws[name], quiet)
  if (quiet) requestAnimationFrame(() => (one.win.style.transition = ''))
}

/**
 * 按住寬度的把手。
 * @param which 目前的頁面或打開的視窗
 * @param event 按下的那一刻
 */
function widenDown(which: Pane, event: PointerEvent): void {
  const one = windowOf(which)
  const steps = one && widthsOf(one.win)
  if (!one || !steps) return
  widen = { moved: 0, steps, w: one.win.getBoundingClientRect().width, x: event.clientX }
  widening.value = which
  one.win.style.transition = 'none'
  if (event.currentTarget instanceof Element)
    event.currentTarget.setPointerCapture?.(event.pointerId)
}

/**
 * 拉著寬度的把手：寬隨著手走，置中的視窗兩邊一起長。
 * @param which 目前的頁面或打開的視窗
 * @param event 移動的那一刻
 */
function widenMove(which: Pane, event: PointerEvent): void {
  const one = windowOf(which)
  if (!widen || !one) return
  const { steps, w, x } = widen
  const twice = one.win.matches('[data-ui="dialog"]') ? 2 : 1
  widen.moved = Math.max(widen.moved, Math.abs(event.clientX - x))
  stretch(
    one.win,
    Math.min(steps.full, Math.max(steps.pane, w + (event.clientX - x) * twice)),
    true,
  )
}

/**
 * 放開寬度的把手：吸到最近的一種寬；按一下換下一種。
 * @param which 目前的頁面或打開的視窗
 */
function widenUp(which: Pane): void {
  const one = windowOf(which)
  if (!widen || !one) return
  const { moved, steps } = widen
  const now = one.win.getBoundingClientRect().width
  const near = steps.steps.reduce((a, k) =>
    Math.abs(steps[k] - now) < Math.abs(steps[a] - now) ? k : a,
  )
  const at = widthAt(one.key)?.at ?? 'pane'
  widen = undefined
  widening.value = undefined
  const next = steps.steps[(steps.steps.indexOf(at) + 1) % steps.steps.length] ?? near
  placeWidth(which, moved < TAP ? next : near)
}

/**
 * 焦點在寬度的把手上按左右鍵：換寬一種或窄一種。
 * @param which 目前的頁面或打開的視窗
 * @param event 按鍵
 */
function widenKey(which: Pane, event: KeyboardEvent): void {
  const one = windowOf(which)
  const ws = one && widthsOf(one.win)
  if (!one || !ws) return
  const k = ws.steps.indexOf(widthAt(one.key)?.at ?? 'pane')
  const to =
    event.key === 'ArrowRight'
      ? ws.steps[k + 1]
      : event.key === 'ArrowLeft'
        ? ws.steps[k - 1]
        : undefined
  if (!to) return
  event.preventDefault()
  placeWidth(which, to)
}

/**
 * 接上現在畫著的幾層：手機上的底部面板，平板與桌機上的視窗；已經不在畫面上的收掉監聽，手機與平板、桌機之間換了時整批收掉重接。重畫出來的視窗先放在上一次的寬，量得到之後再對準那一種。
 */
function attach(): void {
  // 手機與平板、桌機之間換了：底部面板與視窗的監聽整批收掉，照現在的螢幕重接
  if (boundPhone !== undefined && boundPhone !== phone.value) {
    for (const off of bound.values()) off()
    bound.clear()
    mainWin.value = undefined
    openWin.value = undefined
  }
  boundPhone = phone.value
  const page = pageOf()
  const dialog = openBox.value?.querySelector(':scope > [data-ui="dialog"]')
  const shown = new Set<HTMLElement>()

  // 手機的底部面板；平板與桌機的目前的頁面
  if (page && !covered.value) {
    shown.add(page)
    if (phone.value) bindSheet(page)
    else if (!bound.has(page)) {
      bindMove(page, page.dataset.page ?? 'main')
      mainWin.value = page
      const was = widthAt(`${page.dataset.page ?? 'main'}|width`)
      if (was) stretch(page, was.px, true)
      requestAnimationFrame(() => placeWidth('main', was?.at ?? 'pane', true))
    }
  }

  // 平板與桌機上打開的視窗
  if (dialog instanceof HTMLElement && !phone.value) {
    shown.add(dialog)
    if (!bound.has(dialog)) {
      bindMove(dialog, dialog.dataset.page ?? 'open')
      openWin.value = dialog
      const was = widthAt(`${dialog.dataset.page ?? 'open'}|width`)
      if (was) stretch(dialog, was.px, true)
      requestAnimationFrame(() => placeWidth('open', was?.at ?? 'pane', true))
    }
  }

  // 不在畫面上的：收掉監聽
  for (const [el, off] of bound) {
    if (shown.has(el)) continue
    off()
    bound.delete(el)
    if (mainWin.value === el) mainWin.value = undefined
    if (openWin.value === el) openWin.value = undefined
  }
}

/**
 * 焦點移進打開的那一層：有游標先放進去的地方時是它，其餘由前往後第一個聚焦得了的元素；那一層裡已經有焦點時留著。
 */
function focusIn(): void {
  const layer = openBox.value
  if (!layer || layer.contains(document.activeElement)) return
  const first = layer.querySelectorAll<HTMLElement>(FIRST)
  for (const el of [...first, ...layer.querySelectorAll<HTMLElement>(FOCUSABLE)]) {
    el.focus()
    if (document.activeElement === el) return
  }
}

// 打開一層：記下焦點所在的那一顆，畫好之後焦點移進那一層；關掉：畫好之後焦點回到記下的那一顆
watch(opened, async (now) => {
  const back = opener
  opener = now && document.activeElement instanceof HTMLElement ? document.activeElement : undefined
  await nextTick()
  if (now) focusIn()
  else back?.focus()
})

// 放上畫面：接上幾層，底部面板量得到之後對準那一段
onMounted(() => {
  attach()
  if (phone.value) requestAnimationFrame(() => place(detent.value, true))
})

// 重畫：換了頁面時重新接上
onUpdated(attach)

// 離開畫面：收掉每一個監聽
onBeforeUnmount(() => {
  for (const off of bound.values()) off()
  bound.clear()
})
</script>

<template>
  <div
    ref="root"
    :class="SCREEN"
    :data-masked="screen.masked ? '' : undefined"
    :data-size="screen.size ?? 'phone'"
    data-ui="screen"
  >
    <!-- 島：撐滿螢幕 -->
    <div class="absolute inset-0 grid" data-island :inert="opened || undefined">
      <slot name="island" />
    </div>
    <!-- HUD：頂列、目前的頁面、任務追蹤、導覽後面的底、導覽與提示訊息；打開整頁時藏起來 -->
    <div
      v-show="!covered"
      :class="[
        HUD,
        phone
          ? 'grid-cols-[minmax(0,1fr)]'
          : 'grid-cols-[minmax(0,var(--container-pane))_minmax(0,1fr)_minmax(0,calc(var(--spacing)*72))]',
      ]"
      data-hud
      :inert="opened || undefined"
    >
      <slot name="top" />
      <main
        v-if="slots.main"
        ref="mainBox"
        :class="[
          LAYER,
          'has-[[data-ui=pop]]:z-4',
          phone ? SHEET : 'pointer-events-auto relative col-start-1 row-start-2',
        ]"
        :data-dragging="dragging ? '' : undefined"
        :data-placed="sheetY === undefined ? undefined : ''"
        :data-still="still ? '' : undefined"
        :style="sheetY === undefined ? undefined : { '--sheet-y': sheetY }"
      >
        <slot name="main" />
      </main>
      <aside
        v-if="slots.tracker"
        :class="[
          LAYER,
          'pointer-events-auto relative row-start-2',
          phone
            ? 'z-4 col-start-1 w-[min(100%,calc(var(--spacing)*72))] justify-self-end'
            : 'col-start-3',
        ]"
      >
        <slot name="tracker" />
      </aside>
      <BaseShade :class="SHADE" />
      <slot name="nav" />
      <slot name="toast" />
    </div>
    <!-- 打開的一頁：整頁佔滿螢幕；視窗在暗幕上置中，外圈一個面板的間距；書在暗幕上撐滿，外圈一個面板的間距 -->
    <div
      v-if="opened"
      ref="openBox"
      :class="[
        'absolute inset-0 z-5 grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]',
        screen.open === 'dialog' && 'box-border place-items-center p-panel',
        screen.open === 'book' && 'box-border p-panel',
      ]"
      data-open
    >
      <BaseScrim
        v-if="screen.open !== 'page'"
        :class="[
          'absolute inset-0',
          screen.open === 'book' && '[backdrop-filter:var(--blur-panel)]',
        ]"
      />
      <slot name="open" />
    </div>
    <!-- 目前的頁面右緣調寬度的把手 -->
    <Teleport v-if="mainWin" :to="mainWin">
      <BaseGrab
        :class="[GRIP, GRIP_MARGINS.main]"
        :data-dragging="widening === 'main' ? '' : undefined"
        :name="$t('blocks.widen')"
        side="end"
        @keydown="widenKey('main', $event)"
        @pointercancel="widenUp('main')"
        @pointerdown="widenDown('main', $event)"
        @pointermove="widenMove('main', $event)"
        @pointerup="widenUp('main')"
      />
    </Teleport>
    <!-- 打開的視窗右緣調寬度的把手 -->
    <Teleport v-if="openWin" :to="openWin">
      <BaseGrab
        :class="[GRIP, GRIP_MARGINS.open]"
        :data-dragging="widening === 'open' ? '' : undefined"
        :name="$t('blocks.widen')"
        side="end"
        @keydown="widenKey('open', $event)"
        @pointercancel="widenUp('open')"
        @pointerdown="widenDown('open', $event)"
        @pointermove="widenMove('open', $event)"
        @pointerup="widenUp('open')"
      />
    </Teleport>
  </div>
</template>
