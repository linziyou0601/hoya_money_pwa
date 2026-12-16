<script setup lang="ts">
/** 有預覽的選項：上面是選了的那一個放大的樣子、名稱與說明，下面一排每一個選項一格，選了的那一格右上角一個勾，第一次量得到寬時捲到那一排的正中間，只有字的選項是一排建議的籤。選項少而且每一個都畫得出樣子時並排成幾張大格子，不另外放大選了的那一個。還沒解鎖的樣子畫成灰的、右下角一個鎖。按了一個送出它的事件 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { LookOption, LookPickProps, SuggestItem } from '@/types/widgets'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseTile from '@/components/base/list/BaseTile.vue'
import { useCenter } from '@/composables/useCenter'

import LookArt from './LookArt.vue'
import SuggestChips from './SuggestChips.vue'

/** 屬性 */
const props = defineProps<{
  /** 有預覽的選項 */
  look: LookPickProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一個選項的事件 */
  send: [event: AppEvent]
}>()

/** 看得出差別、可以畫小的樣子的種類 */
const SMALL_ART = new Set(['building', 'keeper', 'surface', 'rise', 'trade', 'flow'])

/** 並排成大格子的選項最多幾個 */
const PAIR = 3

/** 並排的大格子：放不下時換行，每一格至少四顆按鈕寬 */
const PAIRED =
  'grid grid-cols-[repeat(auto-fit,minmax(min(100%,calc(var(--spacing-control)*4)),1fr))] gap-item'

/** 還沒解鎖的樣子的外框：鎖疊在樣子的右下角 */
const LOCK_BOX = 'relative grid'

/** 還沒解鎖的樣子：淡掉、變灰 */
const LOCKED_ART = 'opacity-(--opacity-away) grayscale'

/** 樣子右下角的鎖 */
const LOCK = 'absolute right-0 bottom-0 text-text'

/** 一排第一次量得到寬時，選了的那一格捲到正中間 */
const center = useCenter()

/** 選了的那一個：放大的那一個，沒有時是選取的或第一個 */
const picked = computed(
  () =>
    props.look.hero ??
    props.look.options.find((option) => option.selected) ??
    props.look.options[0],
)

/** 選了的那一個還沒解鎖 */
const pickedLocked = computed(
  () => !!picked.value && 'locked' in picked.value && !!picked.value.locked,
)

/** 並排成大格子：沒有放大的那一個、選項少、每一個都畫得出樣子 */
const paired = computed(
  () =>
    !props.look.hero &&
    props.look.options.length <= PAIR &&
    props.look.options.every((option) => SMALL_ART.has(option.art.kind)),
)

/** 畫得出小的樣子的一格一格：有一個畫得出樣子時是格子，其餘是一排建議的籤 */
const drawn = computed(() => props.look.options.some((option) => SMALL_ART.has(option.art.kind)))

/** 只有字的選項：一排建議的籤 */
const chips = computed<SuggestItem[]>(() =>
  props.look.options.map(({ name, on, selected }) => ({ name, on, selected })),
)

/**
 * 按了一個選項：送出它的事件。
 * @param option 選項
 */
function press(option: LookOption): void {
  emit('send', option.on.press)
}
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item" data-ui="look-pick">
    <!-- 選項少：並排的大格子 -->
    <div v-if="paired" :class="PAIRED" data-pair>
      <!-- 一格：放大的樣子與名稱，選了的打勾 -->
      <BaseTile
        v-for="option in look.options"
        :key="option.key"
        check
        :name="option.name"
        :selected="option.selected"
        @press="press(option)"
      >
        <template #art>
          <!-- 放大的樣子，還沒解鎖的疊一個鎖 -->
          <span :class="option.locked ? LOCK_BOX : 'contents'">
            <!-- 樣子 -->
            <LookArt :art="option.art" :class="option.locked && LOCKED_ART" large />
            <!-- 鎖 -->
            <BaseIcon v-if="option.locked" :class="LOCK" name="ph:lock-simple" variant="fill" />
          </span>
        </template>
      </BaseTile>
    </div>
    <!-- 選了的那一個：放大的樣子、名稱與說明 -->
    <div v-if="!paired && picked" class="grid justify-items-center gap-line text-center" data-hero>
      <!-- 放大的樣子，還沒解鎖的疊一個鎖 -->
      <span :class="pickedLocked ? LOCK_BOX : 'contents'">
        <!-- 樣子 -->
        <LookArt :art="picked.art" :class="pickedLocked && LOCKED_ART" large />
        <!-- 鎖 -->
        <BaseIcon v-if="pickedLocked" :class="LOCK" name="ph:lock-simple" variant="fill" />
      </span>
      <!-- 名稱 -->
      <BaseText size="title">{{ picked.name }}</BaseText>
      <!-- 說明 -->
      <BaseText v-if="picked.note" size="note" tone="dim">{{ picked.note }}</BaseText>
    </div>
    <!-- 畫得出樣子的選項：一格一格，橫向捲動 -->
    <div
      v-if="!paired && drawn"
      :ref="center"
      class="flex min-w-0 gap-item overflow-x-auto"
      data-strip
    >
      <!-- 一格：小的樣子與名稱，選了的打勾 -->
      <BaseTile
        v-for="option in look.options"
        :key="option.key"
        check
        :name="option.name"
        :selected="option.selected"
        @press="press(option)"
      >
        <template #art>
          <!-- 小的樣子，還沒解鎖的疊一個鎖 -->
          <span :class="option.locked ? LOCK_BOX : 'contents'">
            <!-- 樣子 -->
            <LookArt :art="option.art" :class="option.locked && LOCKED_ART" />
            <!-- 鎖 -->
            <BaseIcon v-if="option.locked" :class="LOCK" name="ph:lock-simple" variant="fill" />
          </span>
        </template>
      </BaseTile>
    </div>
    <!-- 只有字的選項：一排建議的籤 -->
    <SuggestChips
      v-if="!paired && !drawn && look.options.length"
      :items="chips"
      @send="emit('send', $event)"
    />
  </div>
</template>
