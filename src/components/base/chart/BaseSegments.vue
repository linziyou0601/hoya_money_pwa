<script setup lang="ts">
/** 分段條：一條橫條照比例切成幾段，段和段之間一道縫。寫得下的段上方寫名稱、下方寫值，寫不下的依序列在下面的圖例：色塊、名稱、值。寫不寫得下照畫出來的寬，寬改變時重新判斷；負的值與零不畫 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { LegendItem, SegmentsProps } from '@/types/parts'

import BaseLegend from '@/components/base/chart/BaseLegend.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { useMeasure } from '@/composables/useMeasure'
import { segmentsOf } from '@/utils/parts/diagram'
import { amountText, shareText, shortText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<SegmentsProps>()

/** 一段：照比例佔寬，最窄是線的粗細；由上到下是名稱、直條與值 */
const SEGMENT = 'grid min-w-(--stroke-line) basis-0 grid-cols-[minmax(0,1fr)] gap-line'

/** 語系 */
const { locale } = useI18n()

/** 每一段寫不寫得下：名稱與值都不比這一段寬 */
const fits = useMeasure(useTemplateRef<HTMLElement>('track'), (el) =>
  [...el.children].map((seg) =>
    [seg.children[0], seg.children[2]].every((x) => (x?.scrollWidth ?? 0) <= seg.clientWidth),
  ),
)

/** 畫的每一段與它佔的比例 */
const parts = computed(() => segmentsOf(props.parts))

/** 圖例：寫不下的那幾段，全部寫得下時沒有 */
const legend = computed((): LegendItem[] => {
  return parts.value.flatMap(({ hue, name, value }, i) =>
    fits.value?.[i] ? [] : [{ hue, name, value: shortText(value, locale.value) }],
  )
})

/**
 * 寫不下時看不見的 class。
 * @param index 第幾段
 * @returns 寫不下時是 invisible
 */
function hidden(index: number): string | false {
  return !fits.value?.[index] && 'invisible'
}
</script>

<template>
  <figure :aria-label="title" class="chart-figure" data-kind="segments" data-ui="chart" role="img">
    <!-- 橫條 -->
    <div ref="track" class="flex gap-hair" data-track>
      <div
        v-for="(part, i) in parts"
        :key="i"
        :class="SEGMENT"
        :data-fits="fits?.[i] ? '' : undefined"
        :data-hue="part.hue"
        data-seg
        :data-tip="tipOf([part.name, amountText(part.value, locale), shareText(part.share)])"
        :style="{ flexGrow: part.share }"
      >
        <span :class="['overflow-hidden text-body-strong whitespace-nowrap text-text', hidden(i)]">
          <BaseFractions>{{ part.name }}</BaseFractions>
        </span>
        <i class="h-6 rounded-key bg-(--color-hue,var(--color-dim))" />
        <small :class="['overflow-hidden text-micro whitespace-nowrap tabular-nums', hidden(i)]">
          <BaseFractions>{{ shortText(part.value, locale) }}</BaseFractions>
        </small>
      </div>
    </div>
    <!-- 寫不下的那幾段 -->
    <BaseLegend v-if="legend.length" :items="legend" />
  </figure>
</template>
