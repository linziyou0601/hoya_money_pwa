<script setup lang="ts">
/** 徽章的挑選：最上面是現在的樣子，下面置中一排只有圖示的按鈕：換圖示、不用圖示與沿用上層。接著每一組一行小標與一片格子，每一格畫的是選了它之後的樣子，沒有事件的格不能按。按了送出那一顆或那一格的事件 */

import type { AppEvent } from '@/types/app'
import type { BadgePickerProps, PickButton } from '@/types/widgets'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import BaseActions from '@/components/base/control/BaseActions.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseTile from '@/components/base/list/BaseTile.vue'
import BaseTiles from '@/components/base/list/BaseTiles.vue'

/** 屬性 */
const props = defineProps<{
  /** 徽章的挑選 */
  picker: BadgePickerProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出換掉那一部分的事件 */
  send: [event: AppEvent]
}>()

/**
 * 上面的每一顆按鈕：換圖示、不用圖示，有上層時多沿用上層。
 * @returns 每一顆
 */
function buttons(): PickButton[] {
  const { clear, inherit, main } = props.picker
  return inherit ? [main, clear, inherit] : [main, clear]
}
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-section" data-ui="badge-picker">
    <!-- 現在的樣子與上面的按鈕，置中 -->
    <div class="grid min-w-0 justify-items-center gap-item" data-head>
      <!-- 現在的樣子：大的徽章 -->
      <BaseBadge
        v-bind="{
          hue: picker.face.hue,
          name: picker.face.name,
          ...picker.face.badge,
          size: 'large',
        }"
      />
      <!-- 換圖示、不用圖示與沿用上層 -->
      <BaseActions>
        <!-- 一顆只有圖示的按鈕 -->
        <BaseButton
          v-for="button in buttons()"
          :key="button.icon"
          :disabled="button.disabled"
          :icon="button.icon"
          icon-only
          :name="button.name"
          @press="emit('send', button.on.press)"
        />
      </BaseActions>
    </div>
    <!-- 每一組：小標與一片格子 -->
    <section
      v-for="group in picker.groups"
      :key="group.key"
      class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item"
    >
      <!-- 小標 -->
      <BaseText caption size="note" tone="dim">{{ group.name }}</BaseText>
      <!-- 一片格子：每一列最多六格 -->
      <BaseTiles :columns="6" fit>
        <!-- 一格：選了它之後的樣子，沒有事件的不能按 -->
        <BaseTile
          v-for="tile in group.tiles"
          :key="tile.key"
          :away="tile.away"
          :badge="tile.badge"
          :disabled="!tile.on"
          :hue="tile.hue"
          :name="tile.name"
          :selected="tile.selected"
          @press="tile.on && emit('send', tile.on.press)"
        />
      </BaseTiles>
    </section>
  </div>
</template>
