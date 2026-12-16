<script setup lang="ts">
/** 面板：一塊內容，預設的 slot 裡一段一段直排。有名稱或 actions 的 slot 時最上面是標題列：圖示與名稱，名稱太長時省略、預設是 h3，最右邊是動作。捲動的面板標題列與 head 的 slot 固定，內容在面板裡捲動。貼底的最上面是換高度的把手，往下拉出更多的最下面是展開或收起的把手 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { PanelProps } from '@/types/parts'

import BaseGrab from '@/components/base/container/BaseGrab.vue'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = defineProps<PanelProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了貼底的把手 */
  grab: []
  /** 按了往下拉出更多的把手 */
  pull: []
}>()

/** 插槽 */
const slots = defineSlots<{
  /** 內容 × n */
  default?: () => unknown
  /** 標題列最右邊的動作 × n */
  actions?: () => unknown
  /** 捲動的面板釘住的幾段 */
  head?: () => unknown
}>()

/** 標題列：名稱與動作兩欄，至少一顆按鈕高，捲動時固定 */
const HEADER = 'grid min-h-control flex-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-item'

/** 捲動的面板的內容：佔剩下的高，捲動的範圍延伸到面板的左右緣與下緣，內距和面板的內容相同 */
const BODY =
  '-mx-panel grid min-h-0 min-w-0 flex-[1_1_auto] auto-rows-max grid-cols-[minmax(0,1fr)] content-start gap-section overflow-y-auto overscroll-contain px-panel pt-section pb-panel [scrollbar-width:thin]'

/** 所在的地方：螢幕裡的目前的頁面與任務追蹤靠上；手機上的目前的頁面貼底、撐滿那一層的高，點得到，內容下面留出導覽的高 */
const PLACES =
  '[[data-ui=screen]>[data-hud]>:is(main,aside)>&]:self-start [[data-ui=screen][data-size=phone]>[data-hud]>main>&]:pointer-events-auto [[data-ui=screen][data-size=phone]>[data-hud]>main>&]:h-full [[data-ui=screen][data-size=phone]>[data-hud]>main>&]:self-end'

/** 手機上的目前的頁面的內容：下面讓出浮在上面的導覽 */
const BODY_PLACES =
  '[[data-ui=screen][data-size=phone]>[data-hud]>main>[data-ui=panel]>&]:pb-[calc(var(--spacing-control)*1.25+var(--spacing-panel)*2)]'

/** 語系 */
const { t } = useI18n()

/** 框與圓角：貼底的框畫在上緣與左右，圓角在上面兩角 */
const edgeOf = computed(() =>
  props.edge === 'bottom' ? 'border-x border-t rounded-t-panel' : 'border rounded-panel',
)

/**
 * 有標題列：有名稱或動作。
 * @returns 有標題列時是 true
 */
function headed(): boolean {
  return Boolean(props.name || slots.actions)
}

/**
 * 排法與內距：一段一段直排，段和段之間一段的間距，下緣是面板的內距。捲動的最高是所在的地方的高，內容的捲動範圍延伸到下緣。有標題列時上緣是一個項目的間距。
 * @returns 每一個 class
 */
function layout(): string[] {
  return [
    props.scroll
      ? 'flex max-h-full flex-col'
      : 'grid grid-cols-[minmax(0,1fr)] gap-section pb-panel',
    headed() ? 'pt-item' : 'pt-panel',
  ]
}
</script>

<template>
  <section
    :aria-label="name"
    :class="['panel-material', 'content-start px-panel', layout(), edgeOf, PLACES]"
    :data-edge="edge"
    :data-scroll="scroll ? '' : undefined"
    data-ui="panel"
  >
    <!-- 貼底的把手：上下拖換高度，按一下換下一段 -->
    <BaseGrab
      v-if="edge === 'bottom'"
      class="-mt-item -mb-line mx-0"
      :name="t('parts.resize')"
      @click="emit('grab')"
    />
    <!-- 標題列：圖示與名稱，名稱的元素照屬性，最右邊是動作 -->
    <header v-if="headed()" :class="HEADER">
      <component
        :is="nameAs ?? 'h3'"
        class="m-0 flex min-w-0 items-center gap-line text-body-strong"
      >
        <BaseIcon v-if="icon" class="flex-none text-dim" :name="icon" />
        <span class="min-w-0 truncate">
          <BaseFractions>{{ name ?? '' }}</BaseFractions>
        </span>
      </component>
      <span v-if="slots.actions" class="flex min-w-0 gap-line" data-actions>
        <slot name="actions" />
      </span>
    </header>
    <!-- 捲動的面板：釘住的幾段與在面板裡捲動的內容 -->
    <template v-if="scroll">
      <div
        v-if="slots.head"
        class="grid min-w-0 flex-none grid-cols-[minmax(0,1fr)] gap-section pt-section"
        data-head
      >
        <slot name="head" />
      </div>
      <div :class="[BODY, BODY_PLACES]" data-body>
        <slot />
      </div>
    </template>
    <!-- 內容：一段一段直排 -->
    <slot v-else />
    <!-- 往下拉出更多的把手：按一下展開或收起 -->
    <BaseGrab
      v-if="pull"
      class="-my-line mx-0 justify-self-center"
      :name="pull.name"
      :open="pull.open"
      @click="emit('pull')"
    />
  </section>
</template>
