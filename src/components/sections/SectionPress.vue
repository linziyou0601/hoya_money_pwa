<script setup lang="ts">
/** 按了開挑選的一段：整列是一顆按鈕，名稱在左，現在的值與往右的箭頭在右，有樣子時值的前面先畫樣子；可以清掉時列尾一顆清除；說明或問題寫在列的下面 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { PressSection } from '@/types/sections'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseSetting from '@/components/base/list/BaseSetting.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: PressSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出打開挑選或清除的事件 */
  send: [event: AppEvent]
}>()

/** 帶著清除、說明或問題的：列與下面一行放在一起 */
const WRAP = 'grid min-w-0'

/** 設定的卡裡：和前一列之間一條框線，第一列與最後一列照卡的圓角 */
const IN_SETTINGS =
  '[[data-ui=settings]>*+&]:border-t [[data-ui=settings]>*+&]:border-t-line [[data-ui=settings]>&:first-child]:rounded-t-[inherit] [[data-ui=settings]>&:last-child]:rounded-b-[inherit]'

/** 列與下面一行放在一起 */
const wrapped = computed(() =>
  Boolean(props.section.on.clear || props.section.problem || props.section.note),
)

/** 設定的一列的屬性：名稱、值與淡的值 */
const setting = computed(() => ({
  faint: props.section.faint,
  name: props.section.name,
  value: props.section.value ?? '',
}))

/**
 * 按了清除：送出清除的事件。
 */
function clear(): void {
  if (props.section.on.clear) emit('send', props.section.on.clear)
}
</script>

<template>
  <!-- 帶著清除、說明或問題的一列 -->
  <div
    v-if="wrapped"
    :class="[WRAP, IN_SETTINGS]"
    :data-key="section.key"
    :data-problem="section.problem ? '' : undefined"
    data-ui="pick-row"
  >
    <!-- 列與列尾的清除 -->
    <div class="flex min-w-0 items-center" data-row>
      <BaseSetting class="flex-[1_1_0]" v-bind="setting" @press="emit('send', section.on.press)">
        <template v-if="section.face" #face>
          <BaseBadge
            v-bind="section.face.badge"
            :hue="section.face.hue"
            :name="section.face.name"
            size="small"
          />
        </template>
      </BaseSetting>
      <BaseButton
        v-if="section.on.clear"
        class="me-line flex-none"
        icon="ph:x"
        icon-only
        kind="ghost"
        :name="$t('parts.clear')"
        @press="clear"
      />
    </div>
    <!-- 問題或說明：問題取代說明 -->
    <BaseText
      v-if="section.problem"
      as="p"
      class="px-section pb-item"
      size="micro"
      tone="critical"
      >{{ section.problem }}</BaseText
    >
    <BaseText v-else-if="section.note" as="p" class="px-section pb-item" size="micro" tone="dim">{{
      section.note
    }}</BaseText>
  </div>
  <!-- 只有一列 -->
  <BaseSetting
    v-else
    :data-key="section.key"
    v-bind="setting"
    @press="emit('send', section.on.press)"
  >
    <template v-if="section.face" #face>
      <BaseBadge
        v-bind="section.face.badge"
        :hue="section.face.hue"
        :name="section.face.name"
        size="small"
      />
    </template>
  </BaseSetting>
</template>
