<script setup lang="ts">
/** 推導圖：由左到右一欄一欄，欄的底色深淺相間，最左與最右一欄的上面可以寫欄名。節點是圓點，名稱在點的上方、最多兩行，值與說明在點的下方。連線離開上游往右一小段，斜著走到下游的那一列，再水平接進下游，轉角修圓；一個上游只要有一條上下差得比一欄寬還遠，它往上下走的每一條都由同一條主幹分出去。亮了的節點實心；選取的節點實心、外面一圈字的顏色，它一路的上游外面一圈強調色；兩端都亮或都在那一條路上的連線是強調色，其餘空心、名稱淡掉。可以按的節點是一顆按鈕，按了發出 press；有提示的節點滑過或聚焦時寫出提示 */

import { computed, useTemplateRef } from 'vue'

import type { AppEvent } from '@/types/app'
import type { FlowNode, FlowProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { useMeasure } from '@/composables/useMeasure'
import { flowOf, wiresOf } from '@/utils/parts/diagram'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = withDefaults(defineProps<FlowProps>(), { links: () => [] })

/** 事件 */
const emit = defineEmits<{
  /** 按了一個節點：那一個節點帶的事件 */
  press: [event: AppEvent]
}>()

/** 繪圖區：一列的高是上面兩行字、字與點之間一行的間距、圓點、下面幾行字與列和列之間一段的間距；圓點的中心離一列的頂 --top，--node 是這張圖裡最大的圓點 */
const PLOT =
  'relative h-[calc(var(--rows)*var(--pitch))] @container text-note [--pitch:calc(var(--top)+var(--node)/2+min(var(--below),1)*var(--spacing-line)+var(--below)*1lh+var(--spacing-section))] [--top:calc(2lh+var(--spacing-line)+var(--node)/2)]'

/** 圓點的邊長：小的圖示的邊長；有圖示的圓點大一點，圖示在圓裡 */
const SIZES = {
  icon: '[--dot:calc(var(--spacing)*7.5)]',
  plain: '[--dot:var(--spacing-icon-small)]',
}

/** 圓點：--dot 的邊長、線的粗細的外圈，圖示在正中間，聚焦時外面一圈聚焦環 */
const DOT =
  'box-border grid size-(--dot) place-items-center rounded-pill border-(length:--stroke-line) [:is(:focus-visible,[data-focus])>&]:focus-ring'

/** 圓點的位置：直接在節點裡的以中心對齊節點；按鈕裡的由按鈕置中，滑過按鈕時外圈是字的顏色 */
const DOT_PLACES = {
  bare: 'absolute top-[calc(var(--dot)/-2)] left-[calc(var(--dot)/-2)]',
  hit: '[[data-hit]:is(:hover,[data-hover])>&]:border-text',
}

/** 可以按的節點：圓點外面一顆透明的按鈕，大小是按鈕與輸入框的高 */
const HIT =
  'absolute top-[calc(var(--spacing-control)/-2)] left-[calc(var(--spacing-control)/-2)] m-0 grid size-control cursor-pointer appearance-none place-items-center rounded-pill border-0 bg-transparent p-0 outline-none'

/** 點上下的字：寬是一欄，置中 */
const TEXT =
  'absolute left-0 w-[calc(100cqw/var(--columns)-var(--spacing-line))] -translate-x-1/2 text-center'

/** 圖的大小、一欄的寬、轉角的圓角與每一個節點的圓點的中心 */
const box = useMeasure(useTemplateRef<HTMLElement>('plot'), (el) => {
  const rect = el.getBoundingClientRect()
  const band = el.querySelector(':scope > i')
  const centers: Record<string, [number, number]> = {}
  for (const node of el.querySelectorAll<HTMLElement>('[data-node]')) {
    const r = node.getBoundingClientRect()
    centers[node.dataset.key ?? ''] = [r.left - rect.left, r.top - rect.top]
  }
  return {
    centers,
    corner: band ? parseFloat(getComputedStyle(band).borderTopLeftRadius) : 0,
    height: rect.height,
    width: rect.width,
  }
})

/** 這張圖裡最大的圓點：有一個節點有圖示時是有圖示的大小 */
const nodeSize = computed(() =>
  props.nodes.some((node) => node.icon)
    ? '[--node:calc(var(--spacing)*7.5)]'
    : '[--node:var(--spacing-icon-small)]',
)

/** 欄數、列數、下面的行數、那一條路與每一條連線 */
const flow = computed(() => flowOf(props.nodes, props.links, props.picked))

/** 每一條連線的路徑：量到圖的大小之後才有 */
const paths = computed(() => {
  const b = box.value
  if (!b?.width) return []
  return wiresOf(flow.value.wires, b.centers, b.width / flow.value.columns, b.corner)
})

/**
 * 一個節點的圓點的 class：外圈與底照亮了、在那一條路上與選取。
 * @param node 節點
 * @param hit 在按鈕裡
 * @returns 每一個 class
 */
function dotClass(node: FlowNode, hit: boolean): string[] {
  const path = flow.value.path.includes(node.key)
  const picked = node.key === props.picked
  const edge = picked
    ? 'border-text'
    : path
      ? 'border-accent'
      : node.lit
        ? 'border-[color:var(--color-hue,var(--color-accent))]'
        : 'border-faint'
  const fill = picked
    ? 'bg-accent'
    : node.lit
      ? 'bg-(--color-hue,var(--color-accent))'
      : 'bg-surface-solid'
  return [DOT, DOT_PLACES[hit ? 'hit' : 'bare'], edge, fill]
}

/**
 * 圓點裡的圖示的顏色：實心的圓點上是面板的顏色，空心的圓點上是淡色。
 * @param node 節點
 * @returns 字的顏色
 */
function glyphTone(node: FlowNode): string {
  return node.key === props.picked || node.lit ? 'text-surface-solid' : 'text-faint'
}

/**
 * 一個節點的名稱的顏色：亮了與在那一條路上的是字的顏色，其餘弱化。
 * @param node 節點
 * @returns 字的顏色
 */
function nameTone(node: FlowNode): string {
  return node.lit || flow.value.path.includes(node.key) ? 'text-text' : 'text-dim'
}
</script>

<template>
  <figure
    :aria-label="name"
    class="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-line text-micro text-dim"
    data-ui="flow"
    role="group"
    :style="{ '--columns': flow.columns }"
  >
    <!-- 欄名：最左與最右一欄 -->
    <div v-if="heads" class="relative h-[1lh] text-faint" data-heads>
      <span
        v-for="(head, i) in heads"
        :key="i"
        class="absolute left-(--x) -translate-x-1/2 whitespace-nowrap"
        :style="{ '--x': `${(((i ? flow.columns - 1 : 0) + 0.5) / flow.columns) * 100}%` }"
      >
        <BaseFractions>{{ head }}</BaseFractions>
      </span>
    </div>
    <!-- 欄的底、連線與節點 -->
    <div
      ref="plot"
      :class="[PLOT, nodeSize]"
      data-plot
      :style="{ '--below': flow.below, '--rows': flow.rows }"
    >
      <template v-for="column in flow.columns" :key="column">
        <i
          v-if="column % 2 === 0"
          class="absolute inset-y-0 left-(--at) w-[calc(100%/var(--columns))] rounded-control bg-fill"
          :style="{ '--at': `${((column - 1) / flow.columns) * 100}%` }"
        />
      </template>
      <svg
        aria-hidden="true"
        class="absolute inset-0 size-full overflow-visible"
        :viewBox="box ? `0 0 ${box.width} ${box.height}` : undefined"
      >
        <path
          v-for="(wire, i) in flow.wires"
          :key="i"
          :class="[
            'fill-none [stroke-linecap:round]',
            wire.lit
              ? 'stroke-accent stroke-(length:--stroke-line)'
              : 'stroke-(color:--color-line) stroke-(length:--stroke-thin)',
          ]"
          :d="paths[i] || undefined"
          :data-from="wire.from"
          :data-lit="wire.lit ? '' : undefined"
          :data-to="wire.to"
        />
      </svg>
      <span
        v-for="node in nodes"
        :key="node.key"
        :class="[
          'absolute top-[calc(var(--row)*var(--pitch)+var(--top))] left-(--x) size-0 outline-none',
          SIZES[node.icon ? 'icon' : 'plain'],
        ]"
        :data-hue="node.hue"
        :data-key="node.key"
        :data-lit="node.lit ? '' : undefined"
        data-node
        :data-path="flow.path.includes(node.key) ? '' : undefined"
        :data-selected="node.key === picked ? '' : undefined"
        :data-tip="node.tip && !node.on ? tipOf(node.tip) : undefined"
        :style="{ '--row': node.row, '--x': `${((node.column + 0.5) / flow.columns) * 100}%` }"
        :tabindex="node.tip && !node.on ? 0 : undefined"
      >
        <b
          :class="[
            TEXT,
            'bottom-[calc(var(--node)/2+var(--spacing-line))] line-clamp-2 text-note text-ellipsis text-balance wrap-anywhere',
            nameTone(node),
          ]"
        >
          <BaseFractions>{{ node.name }}</BaseFractions>
        </b>
        <button
          v-if="node.on"
          :aria-label="node.name"
          :aria-pressed="node.key === picked ? 'true' : undefined"
          :class="HIT"
          data-hit
          :data-tip="node.tip ? tipOf(node.tip) : undefined"
          type="button"
          @click="node.on && emit('press', node.on.press)"
        >
          <i :class="dotClass(node, true)">
            <BaseIcon
              v-if="node.icon"
              :class="['block', glyphTone(node)]"
              :name="node.icon"
              variant="fill"
            />
          </i>
        </button>
        <i v-else :class="dotClass(node, false)">
          <BaseIcon
            v-if="node.icon"
            :class="['block', glyphTone(node)]"
            :name="node.icon"
            variant="fill"
          />
        </i>
        <span
          v-if="node.value !== undefined || node.note"
          :class="[
            TEXT,
            'top-[calc(var(--node)/2+var(--spacing-line))] grid grid-cols-[minmax(0,1fr)] overflow-hidden',
          ]"
          data-under
        >
          <span
            v-if="node.value !== undefined"
            class="truncate text-note-strong text-text tabular-nums"
            data-value
          >
            <BaseFractions>{{ node.value }}</BaseFractions>
          </span>
          <small v-if="node.note" class="truncate text-micro text-dim">
            <BaseFractions>{{ node.note }}</BaseFractions>
          </small>
        </span>
      </span>
    </div>
  </figure>
</template>
