<script setup lang="ts">
/** 字裡的小數與個人的金額：預設的 slot 裡的每一段字，帶小數的數字的小數縮小，個人的金額在隱藏金額時換成點；字以外的照原樣 */

import { Fragment, isVNode, Text, useSlots, type VNode } from 'vue'

import type { FractionPiece } from '@/types/parts'

import { MASK_DOTS } from '@/constants/screen'
import { fractionsOf } from '@/utils/parts/format'

/** 小數的字：和單位同大；大的數字與標題字的數字裡是加粗的註記字，數字照比例寬 */
const FRACTION =
  'text-[length:calc(var(--spacing)*3)] in-[[data-ui=amount][data-size=large]]:text-note-strong in-[[data-ui=amount][data-size=large]]:normal-nums in-[[data-ui=amount][data-size=title]]:text-note-strong in-[[data-ui=amount][data-size=title]]:normal-nums in-[[data-ui=text][data-size=figure]]:text-note-strong in-[[data-ui=text][data-size=figure]]:normal-nums'

/** 預設的 slot */
const slots = useSlots()

/**
 * slot 裡的每一段：片段攤平，字分成小數與金額，其餘的節點照原樣。
 * @returns 每一段
 */
function piecesOf(): Array<FractionPiece | { kind: 'node'; node: VNode }> {
  const flat = (nodes: VNode[]): VNode[] =>
    nodes.flatMap((node) =>
      node.type === Fragment && Array.isArray(node.children)
        ? flat(node.children.filter(isVNode))
        : [node],
    )
  return flat(slots.default?.() ?? []).flatMap(
    (node): Array<FractionPiece | { kind: 'node'; node: VNode }> =>
      node.type === Text && typeof node.children === 'string'
        ? fractionsOf(node.children)
        : [{ kind: 'node', node }],
  )
}
</script>

<template>
  <template v-for="(piece, i) in piecesOf()" :key="i">
    <!-- 字以外的節點 -->
    <component :is="piece.node" v-if="piece.kind === 'node'" />
    <!-- 一般的字 -->
    <template v-else-if="piece.kind === 'text'">{{ piece.text }}</template>
    <!-- 小數 -->
    <span v-else-if="piece.kind === 'fraction'" :class="FRACTION" data-fraction>{{
      piece.text
    }}</span>
    <!-- 個人的金額 -->
    <span v-else-if="piece.kind === 'money'" data-money>
      <span class="in-data-masked:hidden" data-shown>
        <template v-for="(part, j) in piece.pieces" :key="j">
          <span v-if="part.kind === 'fraction'" :class="FRACTION" data-fraction>{{
            part.text
          }}</span>
          <template v-else>{{ part.text }}</template>
        </template>
      </span>
      <span class="hidden tracking-caption in-data-masked:inline" data-dots>{{ MASK_DOTS }}</span>
    </span>
  </template>
</template>
