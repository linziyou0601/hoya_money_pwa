<script setup lang="ts">
/** 彈出的一層：疊在一塊上面、撐滿那一塊，後面是幕，前面彈出來的那一塊上面一列是名稱與完成，下面是預設的 slot 裡的內容。手機上由下面升起來，後面一層暗幕。桌機上浮在錨點的那一格下面，放不下時翻到上面，幕是透明的。平板與桌機上的視窗在螢幕下面置中。畫在所在的地方的那一層，打開時幕淡入、那一塊升上來或淡入。點幕或按完成發出 dismiss */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { PopProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = defineProps<PopProps>()

/** 事件 */
const emit = defineEmits<{
  /** 點了幕或按了完成 */
  dismiss: []
}>()

/** 彈出來的那一塊都有的樣子：面板實心的底與陰影，內容放不下時捲動 */
const SHEET =
  'box-border grid min-w-0 grid-cols-[minmax(0,1fr)] gap-y-item border-line bg-surface-solid px-panel pb-panel text-text shadow-panel'

/** 手機上的那一塊：撐滿寬、上面兩角是面板的圓角、下緣貼齊，框畫在上緣與左右，最高是那一塊的九成，鍵盤遮住多高就往上抬多高，打開時由下面升上來 */
const PHONE =
  'relative mb-[calc(var(--keyboard,0)*1px)] max-h-[90%] w-auto animate-rise-in rounded-t-panel border-x border-t'

/** 桌機上的那一塊：四角面板的圓角，最寬十一顆按鈕，最高是容器的六成，上下一行的間距，打開時淡入。不支援錨點定位的瀏覽器放在那一塊的正中間 */
const DESK =
  'fixed my-line max-h-[60cqh] max-w-[calc(var(--spacing-control)*11)] animate-fade-in rounded-panel border not-supports-[anchor-name:--a]:absolute not-supports-[anchor-name:--a]:top-1/2 not-supports-[anchor-name:--a]:left-1/2 not-supports-[anchor-name:--a]:-translate-1/2'

/** 桌機上對著錨點的那一塊：在那一格下面，至少和那一格一樣寬、至少九顆按鈕寬，放不下時翻到另一邊 */
const ANCHORED =
  'top-[anchor(bottom)] w-[max(anchor-size(width),calc(var(--spacing-control)*9))] [position-anchor:var(--anchor)] [position-try-fallbacks:flip-block,flip-inline]'

/** 平板與桌機上的視窗：九顆按鈕寬，在螢幕下面水平置中，讓出導覽的高 */
const DOCK =
  'top-auto right-0 bottom-[calc(var(--spacing-control)*2+var(--spacing-panel)*2)] left-0 mx-auto w-[calc(var(--spacing-control)*9)] [position-try-fallbacks:none]'

/** 語系 */
const { t } = useI18n()

/** 那一塊的位置：手機由下面升起，桌機的視窗在螢幕下面，其餘對著錨點，和那一格的左緣或右緣對齊 */
const place = computed(() => {
  const { desk, dock, end } = props
  if (!desk) return PHONE
  if (dock) return [DESK, DOCK]
  return [DESK, ANCHORED, end ? 'left-auto right-[anchor(right)]' : 'left-[anchor(left)]']
})
</script>

<template>
  <div
    :class="['fixed inset-0 z-2', desk ? 'block' : 'grid grid-rows-[minmax(0,1fr)] items-end']"
    :data-desk="desk ? '' : undefined"
    :data-dock="dock ? '' : undefined"
    :data-end="end ? '' : undefined"
    data-ui="pop"
  >
    <!-- 幕：手機上是暗幕，桌機上透明，打開時淡入 -->
    <div
      :class="['absolute inset-0 animate-fade-in', desk ? 'bg-transparent' : 'bg-scrim']"
      data-scrim
      @click="emit('dismiss')"
    />
    <!-- 彈出來的那一塊：名稱與完成、內容 -->
    <dialog
      :aria-label="name"
      :class="[
        SHEET,
        place,
        bare ? 'grid-rows-[minmax(0,1fr)] pt-panel' : 'grid-rows-[auto_minmax(0,1fr)] pt-item',
      ]"
      data-sheet
      open
      :style="{ '--anchor': anchor }"
    >
      <header v-if="!bare" class="flex min-h-control items-center justify-between gap-item">
        <h2 class="m-0 text-title">
          <BaseFractions>{{ name ?? '' }}</BaseFractions>
        </h2>
        <BaseButton
          data-done
          icon="ph:check"
          icon-only
          kind="primary"
          :name="t('parts.done')"
          @press="emit('dismiss')"
        />
      </header>
      <div
        class="-mx-item grid min-h-0 auto-rows-max grid-cols-[minmax(0,1fr)] content-start gap-section overflow-y-auto px-item"
        data-body
      >
        <slot />
      </div>
    </dialog>
  </div>
</template>
