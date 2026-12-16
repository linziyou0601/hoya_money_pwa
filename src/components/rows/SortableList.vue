<script setup lang="ts">
/** 拖放排序的清單：按住一列的把手拖，拖著的那一組隨著指標移動，經過另一組的中線時換位置，其他的由舊位置滑到新位置；放開時滑進空出來的位置，滑完才送出排好之後的事件，補上由上到下每一列的鍵。焦點在把手上時按上下鍵一次換一格。樹裡拖著的是那一列連同它底下的列，只和同一個上層的其他組換位置 */

import { nextTick } from 'vue'

import type { AppEvent, ReorderEvent } from '@/types/app'
import type { ListRowProps } from '@/types/widgets'

import BaseList from '@/components/base/list/BaseList.vue'

import ListRow from './ListRow.vue'

/** 屬性 */
const props = defineProps<{
  /** 每一列 */
  rows: ListRowProps[]
  /** 排好之後的事件 */
  reorder: ReorderEvent
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一列的事件，或排好之後的事件 */
  send: [event: AppEvent]
}>()

/**
 * 清單裡的每一列。
 * @param box 清單
 * @returns 每一列，照畫面上的順序
 */
function rowsIn(box: Element): HTMLElement[] {
  return [...box.children].filter(
    (el): el is HTMLElement => el instanceof HTMLElement && el.dataset.ui === 'row',
  )
}

/**
 * 一列在樹裡的第幾層。
 * @param row 一列
 * @returns 層，沒有層時是 0
 */
function depthOf(row: HTMLElement): number {
  return Number(row.style.getPropertyValue('--depth')) || 0
}

/**
 * 一組：那一列與緊接在後面、比它深的列。
 * @param order 每一列的順序
 * @param row 那一列
 * @returns 那一組的每一列
 */
function blockOf(order: HTMLElement[], row: HTMLElement): HTMLElement[] {
  const at = order.indexOf(row)
  const end = order.findIndex((one, i) => i > at && depthOf(one) <= depthOf(row))
  return order.slice(at, end < 0 ? order.length : end)
}

/**
 * 同一個上層的其他組的第一列。
 * @param order 每一列的順序
 * @param row 那一列
 * @returns 其他組的第一列，照順序
 */
function peersOf(order: HTMLElement[], row: HTMLElement): HTMLElement[] {
  return order.filter(
    (one) =>
      one !== row && one.dataset.parent === row.dataset.parent && depthOf(one) === depthOf(row),
  )
}

/**
 * 那一組換到另一組的前面之後的順序。
 * @param order 每一列的順序
 * @param row 那一組的第一列
 * @param before 換到它的前面，沒有時放在同一個上層的最後一組的後面
 * @returns 新的順序
 */
function placed(order: HTMLElement[], row: HTMLElement, before: HTMLElement | null): HTMLElement[] {
  const moving = blockOf(order, row)
  const last = peersOf(order, row).at(-1)
  const rest = order.filter((one) => !moving.includes(one))

  // 插在那一組前面，或最後一組的最後一列後面
  const tail = last ? blockOf(rest, last).at(-1) : undefined
  const at = before ? rest.indexOf(before) : tail ? rest.indexOf(tail) + 1 : order.indexOf(row)
  return [...rest.slice(0, at), ...moving, ...rest.slice(at)]
}

/**
 * 照新的順序，每一列在畫面上的上緣：列和列緊接著，由清單最上面往下排。
 * @param order 新的順序
 * @param home 每一列原本的位置
 * @returns 每一列 → 新的上緣
 */
function topsOf(order: HTMLElement[], home: Map<HTMLElement, DOMRect>): Map<HTMLElement, number> {
  const tops = new Map<HTMLElement, number>()
  let y = Math.min(...[...home.values()].map((box) => box.top))
  for (const one of order) {
    tops.set(one, y)
    y += home.get(one)?.height ?? 0
  }
  return tops
}

/**
 * 每一列由原本的位置滑到新的位置：拖著的那幾列隨著指標移動，不滑。
 * @param order 新的順序
 * @param home 每一列原本的位置
 * @param still 不滑的列
 */
function glide(order: HTMLElement[], home: Map<HTMLElement, DOMRect>, still: HTMLElement[]): void {
  const tops = topsOf(order, home)
  for (const one of order) {
    if (still.includes(one)) continue
    const dy = Math.round((tops.get(one) ?? 0) - (home.get(one)?.top ?? 0))
    one.style.setProperty('--glide-y', String(dy))
  }
}

/**
 * 滑完才送出排好的順序；畫面照新的順序畫好之後，收回每一列的位移，不跑過場。
 * @param box 清單
 * @param order 新的順序
 * @param focus 換好之後要放回焦點的那一列的鍵，沒有時不動焦點
 */
function settle(box: HTMLElement, order: HTMLElement[], focus?: string): void {
  const first = order[0]
  const wait = first ? parseFloat(getComputedStyle(first).transitionDuration) * 1000 || 0 : 0
  setTimeout(() => {
    emit('send', { ...props.reorder, order: order.map((one) => one.dataset.key ?? '') })
    void nextTick(() => {
      for (const one of rowsIn(box)) {
        one.setAttribute('data-gliding', '')
        one.style.removeProperty('--glide-y')
        one.getBoundingClientRect()
        one.removeAttribute('data-gliding')
      }
      if (focus)
        box.querySelector<HTMLElement>(`[data-key="${focus}"] > [data-ui="handle"]`)?.focus()
    })
  }, wait)
}

/**
 * 按住一列的把手：拖著的那一組隨著指標移動，經過同一個上層的另一組的中線時換位置，放開時滑進它的位置。
 * @param event 按下的那一刻
 */
function down(event: PointerEvent): void {
  const box = event.currentTarget
  const grip = event.target instanceof Element ? event.target.closest('[data-ui="handle"]') : null
  const row = grip?.parentElement
  if (!(box instanceof HTMLElement) || !(row instanceof HTMLElement) || row.parentElement !== box)
    return
  event.preventDefault()

  // 每一列原本的位置與拖著的那一組
  const rows = rowsIn(box)
  const home = new Map(rows.map((one) => [one, one.getBoundingClientRect()]))
  const moving = blockOf(rows, row)
  const from = event.clientY
  let order = rows
  for (const one of moving) one.setAttribute('data-dragging', '')

  // 移動：經過的那一組的中線照它現在的位置判斷，換了位置時其他的滑過去，拖著的隨著指標移動
  const move = (ev: PointerEvent): void => {
    const tops = topsOf(order, home)
    const after =
      peersOf(order, row).find(
        (one) => ev.clientY < (tops.get(one) ?? 0) + (home.get(one)?.height ?? 0) / 2,
      ) ?? null
    const next = placed(order, row, after)
    if (next.some((one, i) => one !== order[i])) {
      order = next
      glide(order, home, moving)
    }
    for (const one of moving)
      one.style.setProperty('--drag-y', String(Math.round(ev.clientY - from)))
  }

  // 放開：拖著的滑進它的位置，滑完送出
  const up = (): void => {
    document.removeEventListener('pointermove', move)
    document.removeEventListener('pointerup', up)
    for (const one of moving) {
      one.removeAttribute('data-dragging')
      one.style.removeProperty('--drag-y')
    }
    glide(order, home, [])
    settle(box, order)
  }
  document.addEventListener('pointermove', move)
  document.addEventListener('pointerup', up)
  move(event)
}

/**
 * 焦點在把手上按上下鍵：那一組和前一組或後一組換位置，滑完送出，焦點留在把手上。
 * @param event 按鍵
 */
function key(event: KeyboardEvent): void {
  const back = event.key === 'ArrowUp'
  if (!back && event.key !== 'ArrowDown') return
  const box = event.currentTarget
  const grip = event.target instanceof Element ? event.target.closest('[data-ui="handle"]') : null
  const row = grip?.parentElement
  if (!(box instanceof HTMLElement) || !(row instanceof HTMLElement) || row.parentElement !== box)
    return

  // 前一組或後一組：沒有時不動
  const rows = rowsIn(box)
  const peers = peersOf(rows, row)
  const before = peers.filter((one) => rows.indexOf(one) < rows.indexOf(row))
  const after = peers.filter((one) => rows.indexOf(one) > rows.indexOf(row))
  if (back ? !before.length : !after.length) return
  event.preventDefault()

  // 換位置：滑過去，滑完送出
  const home = new Map(rows.map((one) => [one, one.getBoundingClientRect()]))
  const order = placed(rows, row, back ? (before.at(-1) ?? null) : (after[1] ?? null))
  glide(order, home, [])
  settle(box, order, row.dataset.key)
}
</script>

<template>
  <BaseList data-sortable="" @keydown="key" @pointerdown="down">
    <ListRow v-for="row in rows" :key="row.key" :row="row" @send="emit('send', $event)" />
  </BaseList>
</template>
