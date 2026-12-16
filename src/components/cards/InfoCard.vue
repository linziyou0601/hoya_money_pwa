<script setup lang="ts">
/** 資訊卡：一張卡撐滿放它的那一格的高，標題列是徽章、名稱與怎麼算，下面是視角的幾段，佔剩下的高、上下置中。名稱是一顆透明的按鈕，按了打開那個鏡頭的檢視器，最多兩行；編輯中左上角一顆移除，怎麼算換成樣子的下拉，選單上面一段是視角、隔一條線是大小。視角的幾段由放它的地方畫在預設的 slot */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { InfoCardProps } from '@/types/widgets'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseSelect from '@/components/base/menu/BaseSelect.vue'
import { lookOf } from '@/utils/widgets/shared'
import { looksOf } from '@/utils/widgets/views'

/** 屬性 */
const props = defineProps<{
  /** 這一張 */
  card: InfoCardProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出這一張的事件 */
  send: [event: AppEvent]
}>()

// 插槽
defineSlots<{
  /** 畫好的視角的幾段 */
  default?: () => unknown
}>()

/** 卡：上下一個項目的內距、左右不留，標題列在上，視角佔剩下的高；滿版以外的卡高固定，放不下的切掉 */
const CARD =
  'relative grid min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-item py-item not-data-[size=full]:box-border not-data-[size=full]:min-h-0'

/** 名稱的按鈕：撐滿、字靠左而且貼齊內容的左緣，最多兩行 */
const NAME =
  'h-auto min-h-control min-w-0 justify-start ps-0 [&>span]:line-clamp-2 [&>span]:text-start [&>span]:whitespace-normal'

/** 移除：圓心在卡的左上角 */
const REMOVE =
  'absolute top-[calc(var(--spacing-control)/-2+var(--spacing-line))] left-[calc(var(--spacing-control)/-2+var(--spacing-line))] z-1'

/** 視角：佔剩下的高、上下置中，表與排行以外的左右留一個項目的間距；滿版以外的在卡裡切掉 */
const VIEW =
  'row-start-2 grid min-w-0 grid-cols-[minmax(0,1fr)] content-center gap-item [&>:not([data-ui=table],[data-ui=chart][data-kind=ranking])]:mx-item [[data-info]:not([data-size=full])>&]:min-h-0 [[data-info]:not([data-size=full])>&]:overflow-hidden [[data-info]:not([data-size=full])>&]:[container-type:size] [[data-info]:is([data-size=s],[data-size=w])>&]:content-start'

/** 滿版以外的卡的視角：有橫軸的圖與期間條撐滿剩下的高；表在卡裡直向捲動、靠上 */
const VIEW_FILL =
  '[[data-info]:not([data-size=full])>&:has(>[data-ui=chart]:is([data-kind=bars],[data-kind=line],[data-kind=area],[data-kind=waterfall],[data-kind=periods]))]:grid-rows-[minmax(0,1fr)] [[data-info]:not([data-size=full])>&:has(>[data-ui=chart]:is([data-kind=bars],[data-kind=line],[data-kind=area],[data-kind=waterfall],[data-kind=periods]))]:content-stretch [[data-info]:not([data-size=full])>&:has(>[data-ui=table])]:overflow-y-auto [[data-info]:not([data-size=full])>&:has(>[data-ui=table])]:content-start'

/** 徽章：存下來的徽章換成零件的樣子 */
const badge = computed(() => {
  if (!props.card.badge) return undefined
  const { badge: look, hue } = lookOf(props.card.badge)
  return { ...look, hue }
})

/** 樣子的下拉：每一項與選了它要送的事件 */
const looks = computed(() => looksOf(props.card.edit))

/** 下拉的項目：視角、分隔線、大小 */
const items = computed(() => looks.value.items)

/** 現在的視角 */
const view = computed(() => props.card.edit?.views.find((v) => v.selected))

/** 下拉寫的現在的值：視角與大小的名稱 */
const value = computed(() =>
  [view.value?.name, props.card.edit?.sizes.find((x) => x.selected)?.name].filter(Boolean),
)

/**
 * 按了一顆：送出它的事件。
 * @param event 事件
 */
function send(event: AppEvent): void {
  emit('send', event)
}

/**
 * 選了下拉的一項：送出那一項的事件。
 * @param index 在項目裡的第幾個，分隔線也算
 */
function pick(index: number): void {
  const event = looks.value.events[index]
  if (event) emit('send', event)
}
</script>

<template>
  <BaseCard :class="CARD" data-info :data-key="card.key" :data-size="card.size">
    <!-- 移除：編輯中才有 -->
    <BaseButton
      v-if="card.edit"
      :class="REMOVE"
      data-remove
      float
      :icon="card.edit.remove.icon"
      icon-only
      inner
      :kind="card.edit.remove.kind"
      :name="card.edit.remove.name"
      @press="send(card.edit.remove.on.press)"
    />
    <!-- 標題列：徽章、名稱、怎麼算或樣子 -->
    <header class="mx-item flex min-w-0 items-center gap-line">
      <BaseBadge v-if="badge" v-bind="badge" size="small" />
      <BaseButton
        v-if="card.on"
        :class="[NAME, items.length ? 'flex-[0_1_auto]' : 'flex-[1_1_0]']"
        kind="ghost"
        :name="card.name"
        @press="card.on && send(card.on.press)"
      />
      <BaseText
        v-else
        :class="['min-w-0', items.length ? 'flex-[0_1_auto]' : 'flex-[1_1_0]']"
        clip
        strong
        >{{ card.name }}</BaseText
      >
      <BaseButton
        v-if="card.on && !card.edit"
        icon="ph:function"
        icon-only
        kind="ghost"
        :name="$t('widgets.card.how')"
        @press="card.on && send(card.on.how)"
      />
      <BaseSelect
        v-if="items.length"
        :icon="view?.icon ?? 'ph:squares-four'"
        :items="items"
        :name="$t('widgets.card.look')"
        :value="value.join($t('widgets.dot'))"
        @pick="pick"
      />
    </header>
    <!-- 視角的幾段 -->
    <div :class="[VIEW, VIEW_FILL]" data-view>
      <slot />
    </div>
  </BaseCard>
</template>
