<script setup lang="ts">
/** 滑桿的一段：表單的一欄，名稱、說明與問題寫在欄上，滑桿在下，有預覽時預覽畫在滑桿下面；拉動時只更新畫面上的值，放開、按減或加、打完字時送出修改的事件 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { SliderSection } from '@/types/sections'
import type { SliderSpec } from '@/types/widgets'

import BaseField from '@/components/base/control/BaseField.vue'
import LookArt from '@/components/fields/LookArt.vue'
import SliderRow from '@/components/fields/SliderRow.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: SliderSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出修改的事件 */
  send: [event: AppEvent]
}>()

/** 滑桿的屬性 */
const slider = computed((): SliderSpec => ({ ...props.section, on: props.section.on }))
</script>

<template>
  <BaseField
    :data-key="section.key"
    :name="section.label ?? section.name"
    :note="section.note"
    :problem="section.problem"
  >
    <!-- 滑桿 -->
    <SliderRow :slider="slider" @send="emit('send', $event)" />
    <!-- 照現在的值算出來的預覽 -->
    <LookArt v-if="section.preview" :art="section.preview" />
  </BaseField>
</template>
