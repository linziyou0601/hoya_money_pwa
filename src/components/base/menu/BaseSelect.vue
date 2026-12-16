<script setup lang="ts">
/** 下拉的選單：一顆撐滿的按鈕，寫現在選的與往下的箭頭，按了在它正下方開一張選單，放在瀏覽器的頂層，選了一項或點外面時收起；開著時按 Esc 只收起選單，焦點回到按鈕，這一次的 Esc 停在選單。給了圖示時只畫那一個圖示與箭頭、照內容的寬，名稱與現在的值寫在提示。透明的沒有底，和透明按鈕同一種。選了一項發出 pick */

import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { SelectProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { tipOf } from '@/utils/parts/format'

import BaseMenu from './BaseMenu.vue'

/** 屬性 */
const props = defineProps<SelectProps>()

/** 事件 */
const emit = defineEmits<{
  /** 選了一項：在項目裡的第幾個，分隔線也算 */
  pick: [index: number]
}>()

/** 按鈕：按鈕與輸入框的高，現在選的靠左、箭頭靠右，焦點框畫在外面 */
const OPEN =
  'm-0 box-border flex min-h-control min-w-0 pressable appearance-none items-center justify-between gap-line rounded-control border-0 py-0 text-start text-body'

/** 每一種按鈕的底：平常是按鈕的底、滑過換底；透明的和透明按鈕同一種，滑過與按下換底 */
const BACKS = {
  ghost: 'ghost-fill',
  plain: 'bg-fill hover:bg-fill-hover',
}

/** 所在的地方：面板的標題列的動作裡照內容的寬、可以縮，最寬四顆按鈕，和右邊的動作隔一行 */
const PLACES =
  '[[data-ui=panel]>header>[data-actions]>&]:me-line [[data-ui=panel]>header>[data-actions]>&]:max-w-[calc(var(--spacing-control)*4)] [[data-ui=panel]>header>[data-actions]>&]:flex-[0_1_auto]'

/** 開著的選單：固定在按鈕的正下方隔一條細縫，照項目的寬、至少和按鈕一樣寬；右邊放不下時改成和按鈕的右緣對齊，下面放不下時翻到按鈕的上方，上下都放不下時貼著畫面的上緣；最高到畫面的高、超過時在選單裡捲動 */
const LIST =
  'open:fixed open:top-[anchor(bottom)] open:right-auto open:bottom-auto open:left-[anchor(left)] open:mx-0 open:mt-hair open:mb-0 open:w-max open:min-w-[anchor-size(width)] open:max-h-[calc(100dvh-var(--spacing-panel)*2)] open:overflow-y-auto open:[position-anchor:var(--anchor)] open:[position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline,--menu-pinned,--menu-pinned_flip-inline]'

/** 這一個下拉的選單的識別：按鈕與選單用它相連 */
const id = useId()

/** 語系 */
const { t } = useI18n()

/** 這一個下拉的選單，選了一項之後收起選單用 */
const box = useTemplateRef<HTMLElement>('box')

/** 只有圖示：照內容的寬，左右各一行的內距 */
const compact = computed(() => Boolean(props.icon))

/** 只有圖示時的名稱與提示：名稱與現在的值 */
const label = computed(() =>
  compact.value ? t('parts.choice', { name: props.name, value: props.value ?? '' }) : undefined,
)

/**
 * 收起選單：開著時收起。
 * @returns 收起了開著的選單時是真
 */
function hide(): boolean {
  const list = box.value?.querySelector<HTMLElement>(':scope > [data-ui="menu"]')
  if (!list?.matches(':popover-open')) return false
  list.hidePopover()
  return true
}

/**
 * 選了一項：發出第幾個，收起選單。
 * @param index 在項目裡的第幾個
 */
function choose(index: number): void {
  emit('pick', index)
  hide()
}

/**
 * 按了 Esc：選單開著時只收起選單，焦點回到按鈕，這一次的 Esc 停在這裡；選單收著時照常往外傳。
 * @param event 鍵盤的事件
 */
function escaped(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !hide()) return
  event.preventDefault()
  event.stopPropagation()
  box.value?.querySelector<HTMLElement>(':scope > [data-ui="select"]')?.focus()
}

// 放上畫面時在捕獲的階段聽 Esc，比整頁的快捷鍵先收到，離開時收掉
onMounted(() => window.addEventListener('keydown', escaped, true))
onBeforeUnmount(() => window.removeEventListener('keydown', escaped, true))
</script>

<template>
  <div
    ref="box"
    :class="['grid min-w-0', compact && 'justify-self-start', PLACES]"
    :data-compact="compact ? '' : undefined"
    data-ui="select-box"
    :style="{ '--anchor': `--${id}` }"
  >
    <!-- 按鈕：現在選的或圖示，與往下的箭頭 -->
    <button
      aria-haspopup="menu"
      :aria-label="label"
      :class="[
        OPEN,
        BACKS[kind ?? 'plain'],
        compact ? 'px-line' : 'px-item',
        '[anchor-name:var(--anchor)]',
      ]"
      data-ui="select"
      :data-tip="compact ? tipOf([name, value]) : undefined"
      :popovertarget="`${id}-menu`"
      type="button"
    >
      <BaseIcon v-if="icon" class="text-dim" :name="icon" />
      <span v-else class="min-w-0 truncate">
        <BaseFractions>{{ value ?? '' }}</BaseFractions>
      </span>
      <BaseIcon class="text-dim" name="ph:caret-down" />
    </button>
    <!-- 選單：放在頂層，現在選的那一項是選取的底 -->
    <BaseMenu
      :id="`${id}-menu`"
      :class="LIST"
      data-select
      :items="items"
      :name="name"
      popover="auto"
      @pick="choose"
    />
  </div>
</template>
