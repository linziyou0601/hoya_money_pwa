<script setup lang="ts">
/** 等級的圖示：每一個等級一個實心的圖示與那個等級的顏色，提示訊息與提醒框都照它；圖示可以換，顏色照等級 */

import type { Level } from '@/types/lens'
import type { IconId, LevelIconProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'

/** 屬性 */
defineProps<LevelIconProps>()

/** 每一個等級的圖示 */
const ICONS: Record<Level, IconId> = {
  critical: 'ph:x-circle',
  good: 'ph:check-circle',
  neutral: 'ph:info',
  serious: 'ph:warning-octagon',
  warning: 'ph:warning',
}

/** 每一個等級的顏色 */
const TONES: Record<Level, string> = {
  critical: 'text-critical',
  good: 'text-good',
  neutral: 'text-neutral',
  serious: 'text-serious',
  warning: 'text-warning',
}
</script>

<template>
  <BaseIcon :class="TONES[level]" :name="icon ?? ICONS[level]" variant="fill" />
</template>
