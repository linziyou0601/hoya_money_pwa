<script setup lang="ts">
/** 縮圖：一樣 3D 的東西拍成一張透明底的圖，邊長是樣式的長度，放在別的東西旁邊時不縮；3D 的徽章拍正面、略為俯看，修掉透明的邊的只留畫到的範圍 */

import { computed, useTemplateRef } from 'vue'

import type { SceneThumbProps } from '@/types/parts'

import { useThumb } from '@/composables/useThumb'

/** 屬性 */
const props = withDefaults(defineProps<SceneThumbProps>(), { size: 'var(--spacing-thumb)' })

/** 畫布 */
const canvas = useTemplateRef('canvas')

/** 放上畫面之後拍，拍好之後畫上畫布 */
const { failed, trimmed } = useThumb(canvas, () => props)

/** 邊長，修掉透明的邊之後另有留下的寬與高是邊長的幾成 */
const style = computed(() => ({
  '--side': props.size,
  ...(trimmed.value && { '--trim-h': trimmed.value.height, '--trim-w': trimmed.value.width }),
}))

/** 寬與高：邊長見方，修掉透明的邊時是邊長乘上留下的比例 */
const sizing = computed(() =>
  trimmed.value
    ? 'h-[calc(var(--side)*var(--trim-h))] w-[calc(var(--side)*var(--trim-w))]'
    : 'size-(--side)',
)
</script>

<template>
  <canvas
    ref="canvas"
    :aria-label="name"
    :class="['block flex-none', sizing]"
    :data-failed="failed ? '' : undefined"
    :data-trim="trimmed ? '' : undefined"
    data-ui="thumb"
    role="img"
    :style="style"
  />
</template>
