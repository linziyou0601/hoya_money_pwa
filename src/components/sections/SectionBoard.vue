<script setup lang="ts">
/** 資訊卡排成的格子：面板那一頁與任務追蹤的釘選都用它。正格線的一格是正方形、邊長照欄寬，欄數照格子的寬是 4、8、12、16，每一張照大小佔幾欄幾列，後面的卡往上補空格；視角的幾段畫在卡裡。有排好之後的事件時照 macOS 的小工具排：按住卡片任何地方拖著換位置，經過別的卡時換位置、其他的滑過去，放開時滑進格子、滑完才送出排好的順序；觸控在編輯中以外長按送出進編輯的事件；焦點在卡裡時按 Alt 加方向鍵換一格 */

import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

import type { AppEvent } from '@/types/app'
import type { BoardSection } from '@/types/sections'
import type { InfoCardProps } from '@/types/widgets'
import type { CardSize } from '@/types/world'

import PageContent from '@/components/blocks/PageContent.vue'
import InfoCard from '@/components/cards/InfoCard.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: BoardSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一張卡的事件、排好之後與長按的事件 */
  send: [event: AppEvent]
}>()

/** 正格線：欄數照格子的寬，一格是欄寬、最窄兩顆按鈕寬，列高至少一格，後面的卡往上補空格 */
const CELLS =
  'grid grid-flow-dense auto-rows-[minmax(var(--cell),auto)] grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-item [--cell:max(calc(var(--spacing-control)*2),calc((100cqw_-_(var(--cols)_-_1)_*_var(--spacing-item))/var(--cols)))] [--cols:4] @min-[39.5rem]:[--cols:8] @min-[59.5rem]:[--cols:12] @min-[79.5rem]:[--cols:16]'

/** 滿版以外的卡：佔幾欄幾列，高是幾列加列間的間距 */
const SPANNED =
  'col-span-(--w) row-span-(--h) h-[calc(var(--cell)*var(--h)+var(--spacing-item)*(var(--h)_-_1))]'

/** 每一種大小佔幾欄幾列：寬在四欄的格子裡是四欄，滿版是一整排 */
const SIZES: Record<CardSize, string> = {
  full: 'col-[1/-1]',
  l: `${SPANNED} [--w:4] [--h:4]`,
  m: `${SPANNED} [--w:4] [--h:3]`,
  s: `${SPANNED} [--w:2] [--h:2]`,
  t: `${SPANNED} [--w:2] [--h:4]`,
  w: `${SPANNED} [--w:4] [--h:2]`,
  xl: `${SPANNED} [--w:4] [--h:4] @min-[39.5rem]:[--w:8]`,
}

/** 能排的卡：換位置時由舊的位置滑到新的位置，拖著的那一張浮起來、隨著手移動；編輯中觸控時直接拖 */
const SORTABLE =
  '[transform:translate(calc(var(--glide-x,0)*1px),calc(var(--glide-y,0)*1px))] [transition:transform_var(--duration-quick)_var(--ease-out)] data-gliding:[transition:none] data-dragging:z-2 data-dragging:cursor-grabbing data-dragging:shadow-panel data-dragging:[transform:translate(calc(var(--drag-x,0)*1px),calc(var(--drag-y,0)*1px))] data-dragging:[transition:none] [[data-editing]>&]:touch-none'

/** 卡裡保留自己的操作的地方：圖的捲動區、輸入框與下拉的選單 */
const OWN = '[data-scroll], input, textarea, select, [data-ui="select-box"], [data-ui="menu"]'

/** 移動超過這個距離才開始拖，半顆按鈕寬 */
const START = 18

/** 長按的時間 */
const HOLD_MS = 500

/** 長按時手指移動超過這個距離就不算 */
const HOLD_SLOP = 8

/** 格子 */
const cells = useTemplateRef('cells')

/** 畫面上的順序：每一張卡的鍵，拖的時候隨著換 */
const order = ref(props.section.cards.map((card) => card.key))

/** 照畫面上的順序排好的卡 */
const cards = computed((): InfoCardProps[] => {
  const byKey = new Map(props.section.cards.map((card) => [card.key, card]))
  return order.value.flatMap((key) => byKey.get(key) ?? [])
})

/**
 * 一張卡在格子裡的樣子：大小，能排時加上滑動與拖著的樣子。
 * @param card 那一張
 * @returns class
 */
function placeOf(card: InfoCardProps): string[] {
  return [SIZES[card.size], props.section.reorder ? SORTABLE : '']
}

/**
 * 格子裡的每一張卡。
 * @returns 每一張，照畫面上的順序
 */
function items(): HTMLElement[] {
  return [...(cells.value?.children ?? [])].filter(
    (el): el is HTMLElement => el instanceof HTMLElement && Boolean(el.dataset.key),
  )
}

/**
 * 一格排好的位置：看到的位置扣掉它正在平移的距離。
 * @param el 那一張
 * @returns 範圍
 */
function slotOf(el: HTMLElement): DOMRect {
  const box = el.getBoundingClientRect()
  const shift = new DOMMatrix(getComputedStyle(el).transform)
  return new DOMRect(box.left - shift.m41, box.top - shift.m42, box.width, box.height)
}

/**
 * 換位置：換之前記下每一張的位置，換好之後先放回舊的位置、不跑過場，下一刻收回，由過場滑到新的位置；拖著的那一張不滑。
 * @param next 新的順序
 * @param still 不滑的那一張的鍵
 * @returns 換好、畫面更新之後完成
 */
async function glide(next: string[], still?: string): Promise<void> {
  const before = new Map(items().map((el) => [el.dataset.key, el.getBoundingClientRect()]))
  order.value = next
  await nextTick()
  for (const el of items()) {
    const from = before.get(el.dataset.key)
    if (!from || el.dataset.key === still) continue
    const to = slotOf(el)
    const dx = Math.round(from.left - to.left)
    const dy = Math.round(from.top - to.top)
    if (!dx && !dy) continue
    el.setAttribute('data-gliding', '')
    el.style.setProperty('--glide-x', String(dx))
    el.style.setProperty('--glide-y', String(dy))
    el.getBoundingClientRect()
    el.removeAttribute('data-gliding')
    el.style.removeProperty('--glide-x')
    el.style.removeProperty('--glide-y')
  }
}

/**
 * 滑完才送出排好的順序：先等過場跑完，滑進格子的那一下才看得到。
 * @param el 最後動的那一張
 */
function settle(el: HTMLElement): void {
  const wait = parseFloat(getComputedStyle(el).transitionDuration) * 1000 || 0
  const reorder = props.section.reorder
  if (!reorder) return
  setTimeout(() => emit('send', { ...reorder, order: [...order.value] }), wait)
}

/**
 * 一張卡換到另一張的前面之後的順序。
 * @param key 那一張的鍵
 * @param before 換到它的前面，沒有時放在最後
 * @returns 新的順序
 */
function placed(key: string, before?: string): string[] {
  const rest = order.value.filter((one) => one !== key)
  const at = before ? rest.indexOf(before) : rest.length
  return [...rest.slice(0, at), key, ...rest.slice(at)]
}

/**
 * 拖著一張卡：隨著手移動，經過別的卡時照閱讀的順序換位置；放開時滑進格子，滑完才送出。
 * @param el 那一張
 * @param start 開始拖的那一刻
 */
function drag(el: HTMLElement, start: PointerEvent): void {
  const key = el.dataset.key ?? ''
  const home = el.getBoundingClientRect()
  el.setAttribute('data-dragging', '')

  // 隨著手：照指標移動的距離平移，換過位置之後扣掉它的格子移動的距離
  const follow = (ev: PointerEvent): void => {
    const now = slotOf(el)
    el.style.setProperty(
      '--drag-x',
      String(Math.round(ev.clientX - start.clientX - (now.left - home.left))),
    )
    el.style.setProperty(
      '--drag-y',
      String(Math.round(ev.clientY - start.clientY - (now.top - home.top))),
    )
  }

  // 移動：找到指標前面的第一張，已經在那裡時不動
  const move = (ev: PointerEvent): void => {
    const others = items().filter((one) => one !== el)
    const after = others.find((one) => {
      const b = slotOf(one)
      return ev.clientY < b.top || (ev.clientY <= b.bottom && ev.clientX < b.left + b.width / 2)
    })
    const next = placed(key, after?.dataset.key)
    if (next.some((one, i) => one !== order.value[i])) void glide(next, key).then(() => follow(ev))
    else follow(ev)
  }

  // 放開：收回隨著手的位移，滑完送出
  const up = (): void => {
    document.removeEventListener('pointermove', move)
    document.removeEventListener('pointerup', up)
    el.removeAttribute('data-dragging')
    el.style.removeProperty('--drag-x')
    el.style.removeProperty('--drag-y')
    settle(el)
  }
  document.addEventListener('pointermove', move)
  document.addEventListener('pointerup', up)
  move(start)
}

/**
 * 觸控按住一張卡：沒有移動、按滿時間時送出長按的事件。
 * @param el 那一張
 * @param down 按下的那一刻
 */
function hold(el: HTMLElement, down: PointerEvent): void {
  const event = props.section.hold
  if (!event) return
  const timer = setTimeout(() => emit('send', event), HOLD_MS)
  const stop = (): void => {
    clearTimeout(timer)
    el.removeEventListener('pointerup', stop)
    el.removeEventListener('pointercancel', stop)
    el.removeEventListener('pointermove', far)
  }
  const far = (ev: PointerEvent): void => {
    if (Math.hypot(ev.clientX - down.clientX, ev.clientY - down.clientY) > HOLD_SLOP) stop()
  }
  el.addEventListener('pointerup', stop)
  el.addEventListener('pointercancel', stop)
  el.addEventListener('pointermove', far)
}

/**
 * 按住一張卡：卡裡保留自己的操作的地方；觸控在編輯中以外是長按；其餘移動超過半顆按鈕寬才開始拖，拖過之後那一下的按不算。
 * @param down 按下的那一刻
 */
function press(down: PointerEvent): void {
  const target = down.target instanceof Element ? down.target : null
  const el = target?.closest<HTMLElement>('[data-cells] > [data-key]')
  if (!props.section.reorder || !el || down.button !== 0 || target?.closest(OWN)) return

  // 觸控在編輯中以外：長按進編輯，其餘是捲動
  if (down.pointerType === 'touch' && !props.section.editing) {
    hold(el, down)
    return
  }

  // 移動夠遠才開始拖，拖過之後那一下的按不算
  const begin = (ev: PointerEvent): void => {
    if (Math.hypot(ev.clientX - down.clientX, ev.clientY - down.clientY) < START) return
    quit()
    el.addEventListener(
      'click',
      (click) => {
        click.stopPropagation()
        click.preventDefault()
      },
      { capture: true, once: true },
    )
    drag(el, ev)
  }
  const quit = (): void => {
    document.removeEventListener('pointermove', begin)
    document.removeEventListener('pointerup', quit)
  }
  document.addEventListener('pointermove', begin)
  document.addEventListener('pointerup', quit)
}

/**
 * 焦點在卡裡按 Alt 加方向鍵：那一張和前一張或後一張換位置，滑完送出，焦點留在原處。
 * @param event 按鍵
 */
function key(event: KeyboardEvent): void {
  const back = event.key === 'ArrowUp' || event.key === 'ArrowLeft'
  const on = event.key === 'ArrowDown' || event.key === 'ArrowRight'
  const target = event.target instanceof Element ? event.target : null
  const el = target?.closest<HTMLElement>('[data-cells] > [data-key]')
  if (!props.section.reorder || !event.altKey || (!back && !on) || !el) return

  // 前一張或後一張：沒有時不動
  const at = order.value.indexOf(el.dataset.key ?? '')
  const to = back ? at - 1 : at + 1
  if (at < 0 || to < 0 || to >= order.value.length) return
  event.preventDefault()
  const focused = document.activeElement
  const before = back ? order.value[to] : order.value[to + 1]
  void glide(placed(el.dataset.key ?? '', before)).then(() => {
    if (focused instanceof HTMLElement) focused.focus()
    settle(el)
  })
}

// 卡換了：順序照屬性
watch(
  () => props.section.cards.map((card) => card.key),
  (keys) => {
    order.value = keys
  },
)
</script>

<template>
  <div class="@container min-w-0 [[data-ui=group]>&]:mx-item" data-board :data-key="section.key">
    <!-- 正格線：每一張資訊卡，視角的幾段畫在卡裡 -->
    <div
      ref="cells"
      :class="CELLS"
      data-cells
      :data-editing="section.editing ? '' : undefined"
      :data-sortable="section.reorder ? '' : undefined"
      @keydown="key"
      @pointerdown="press"
    >
      <InfoCard
        v-for="card in cards"
        :key="card.key"
        :card="card"
        :class="placeOf(card)"
        @send="emit('send', $event)"
      >
        <PageContent :content="card" @send="emit('send', $event)" />
      </InfoCard>
    </div>
  </div>
</template>
