<script setup lang="ts">
/** 表格：鏡頭的結果分了組、分了段時畫成的一張表。上面是選填的名稱，寫成小標。第一欄是列的名稱，有色系時前面一個色點，其餘是數字，靠右、等寬，最下面是選填的合計，每一列的高是按鈕與輸入框的高。欄名是一顆按鈕，按了發出 sort，排序依據的那一欄是強調色、後面一個箭頭，按了一列發出 pick，選取的那一列混入強調色。列有上下層時每多一層往右縮一格。比所在的地方寬時在表裡橫向捲動，第一欄停在左邊，捲動過時第一欄有表面的底。每一格的內容是同名的 slot cells */

import { ref } from 'vue'

import type { TableProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseDot from '@/components/base/label/BaseDot.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
withDefaults(defineProps<TableProps>(), { dir: 'descending' })

/** 事件 */
const emit = defineEmits<{
  /** 按了欄名：第幾欄 */
  sort: [column: number]
  /** 按了一列：第幾列 */
  pick: [row: number]
}>()

// 插槽
defineSlots<{
  /** 一格的內容：第幾列、第幾欄與那一格的字，合計的那一列沒有第幾列 */
  cells?: (props: { column: number; row?: number; text: string }) => unknown
}>()

/** 所在的地方：面板與一頁的內容裡往外推一個項目的間距，和清單對齊 */
const PLACES = '[:is([data-ui=panel],[data-body])>&]:-mx-item'

/** 捲動框：比所在的地方寬時橫向捲動，捲軸細、用框線的顏色 */
const SCROLL =
  'max-w-full overflow-x-auto [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]'

/** 每一格都有的樣子：字的高是按鈕與輸入框的高，框線在外面，不換行 */
const CELL = 'box-content h-control whitespace-nowrap'

/** 第一欄：停在左邊、疊在數字上面，最寬四顆按鈕，字靠左，每多一層往右縮一個圖示的寬，名稱太長時省略 */
const FIRST =
  'sticky left-0 z-1 max-w-[calc(var(--spacing-control)*4)] text-start [--indent:var(--spacing-icon)]'

/** 捲動過時的第一欄：表面的底，模糊後面的字，右邊一條框線 */
const SCROLLED =
  'bg-surface shadow-[inset_-1px_0_var(--color-line)] [backdrop-filter:var(--blur-panel)]'

/** 欄名的按鈕：撐滿那一格、按鈕與輸入框的高，名稱與箭頭靠右，第一欄靠左，滑過時是字的顏色，焦點框畫在裡面 */
const SORT =
  'm-0 box-border inline-flex min-h-control w-full cursor-pointer appearance-none items-center gap-line border-0 bg-transparent px-item py-0 hover:text-text focus-visible:focus-ring-inset'

/** 列的底：滑過時每一格疊上滑過的底，選取的那一列疊上選取的列的底，第一欄的底保持不透 */
const BACKS = {
  hover: '[tr:hover>&]:bg-[linear-gradient(var(--color-fill-hover),var(--color-fill-hover))]',
  picked: 'bg-[linear-gradient(var(--color-picked),var(--color-picked))]',
}

/** 捲動過了：第一欄有底 */
const scrolled = ref(false)

/**
 * 欄名那一格的 class：沒有內距，弱化的註記字，排序依據的那一欄是強調色。
 * @param column 第幾欄
 * @param sorted 是排序依據的那一欄
 * @returns 每一個 class
 */
function headClasses(column: number, sorted: boolean): Array<string | false> {
  return [
    CELL,
    'border-t-0 p-0 text-note',
    sorted ? 'text-(color:--tone-sky)' : 'text-dim',
    column === 0 ? FIRST : 'text-end',
    column === 0 && scrolled.value && SCROLLED,
  ]
}

/**
 * 列與合計裡一格的 class：上面一條框線，第一欄是列的名稱、照層往右縮，其餘是數字。
 * @param column 第幾欄
 * @param back 列的底
 * @returns 每一個 class
 */
function bodyClasses(column: number, back: string): Array<string | false> {
  return [
    CELL,
    'border-t border-line',
    column === 0
      ? [FIRST, 'ps-[calc(var(--spacing-item)+var(--depth,0)*var(--indent))] pe-item']
      : 'px-item text-end',
    column === 0 && scrolled.value && SCROLLED,
    back,
  ].flat()
}

/**
 * 捲動時記下捲動過了沒有。
 * @param event 捲動的事件
 */
function scroll(event: Event): void {
  if (event.target instanceof HTMLElement) scrolled.value = event.target.scrollLeft > 0
}
</script>

<template>
  <div
    :aria-label="name"
    :class="['grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item', PLACES]"
    data-ui="table"
  >
    <!-- 名稱：小標，往內縮一格和第一欄的字對齊 -->
    <small v-if="name" class="px-item text-note tracking-caption text-dim">
      <BaseFractions>{{ name }}</BaseFractions>
    </small>
    <!-- 捲動框與表 -->
    <div
      :class="SCROLL"
      data-scroll
      :data-scrolled="scrolled ? '' : undefined"
      @scroll.passive="scroll"
    >
      <table class="min-w-full border-separate border-spacing-0 text-note tabular-nums">
        <thead>
          <tr>
            <th
              v-for="(title, i) in head"
              :key="i"
              :aria-sort="i === sort ? dir : undefined"
              :class="headClasses(i, i === sort)"
              scope="col"
            >
              <span v-if="fixed" :class="['px-item', i === 0 && 'block truncate']">
                <BaseFractions>{{ title }}</BaseFractions>
              </span>
              <button
                v-else
                :class="[SORT, i === 0 ? 'justify-start' : 'justify-end']"
                type="button"
                @click="emit('sort', i)"
              >
                <span class="min-w-0 truncate">
                  <BaseFractions>{{ title }}</BaseFractions>
                </span>
                <BaseIcon
                  v-if="i === sort"
                  :name="dir === 'descending' ? 'ph:caret-down' : 'ph:caret-up'"
                  size="small"
                />
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, i) in rows"
            :key="i"
            :aria-current="i === picked ? 'true' : undefined"
            @click="emit('pick', i)"
          >
            <th
              :class="[
                bodyClasses(0, i === picked ? BACKS.picked : BACKS.hover),
                'text-note-strong text-text',
              ]"
              scope="row"
              :style="row.depth ? { '--depth': row.depth } : undefined"
            >
              <span class="block truncate">
                <BaseDot v-if="row.hue" :hue="row.hue" />
                <BaseFractions>{{ row.name }}</BaseFractions>
              </span>
            </th>
            <td
              v-for="(cell, j) in row.cells"
              :key="j"
              :class="bodyClasses(j + 1, i === picked ? BACKS.picked : BACKS.hover)"
            >
              <slot :column="j" name="cells" :row="i" :text="cell">
                <BaseFractions>{{ cell }}</BaseFractions>
              </slot>
            </td>
          </tr>
        </tbody>
        <tfoot v-if="total">
          <tr>
            <th :class="[bodyClasses(0, ''), 'text-note-strong text-text']" scope="row">
              <span class="block truncate">
                <BaseFractions>{{ total.name }}</BaseFractions>
              </span>
            </th>
            <td
              v-for="(cell, j) in total.cells"
              :key="j"
              :class="[bodyClasses(j + 1, ''), 'text-note-strong text-text']"
            >
              <slot :column="j" name="cells" :text="cell">
                <BaseFractions>{{ cell }}</BaseFractions>
              </slot>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>
