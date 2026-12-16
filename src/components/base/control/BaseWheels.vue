<script setup lang="ts">
/** 一排滾輪：預設的 slot 是滾輪 × n，排成一列、置中，滾輪之間是標題字的分隔的字 */

import { Comment, Fragment, isVNode, type VNode } from 'vue'

import type { WheelsProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
withDefaults(defineProps<WheelsProps>(), { joint: '' })

/** 插槽 */
const slots = defineSlots<{
  /** 滾輪 × n */
  default?: () => VNode[]
}>()

/**
 * 每一個滾輪：slot 裡的片段攤平，註解不算。
 * @returns 每一個滾輪的節點
 */
function wheels(): VNode[] {
  const flat = (nodes: VNode[]): VNode[] =>
    nodes.flatMap((node) =>
      node.type === Fragment && Array.isArray(node.children)
        ? flat(node.children.filter(isVNode))
        : node.type === Comment
          ? []
          : [node],
    )
  return flat(slots.default?.() ?? [])
}
</script>

<template>
  <div class="flex min-w-0 items-center justify-center gap-item" data-ui="wheels">
    <template v-for="(wheel, i) in wheels()" :key="i">
      <!-- 分隔的字：第一個滾輪前面沒有 -->
      <span v-if="i > 0 && joint" aria-hidden="true" class="text-title" data-joint>
        <BaseFractions>{{ joint }}</BaseFractions>
      </span>
      <!-- 一個滾輪 -->
      <component :is="wheel" />
    </template>
  </div>
</template>
