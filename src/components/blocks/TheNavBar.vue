<script setup lang="ts">
/** 導覽：手機上是浮起來的一條，前面幾頁與更多，旁邊是浮起來的圓按鈕記一筆，更多開著時上面多一張選單、靠右；平板與桌機上是下面中間的一條，每一頁一顆只有圖示的按鈕，名稱寫在提示，最後是寫名稱的記一筆。島嶼那一頁上面多一塊月份的回放。按了一項送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { NavBarProps, NavEntry } from '@/types/page'
import type { ReplayProps } from '@/types/widgets'

import BasePanel from '@/components/base/container/BasePanel.vue'
import BaseMenu from '@/components/base/menu/BaseMenu.vue'
import BaseNav from '@/components/base/navigation/BaseNav.vue'
import ReplayBar from '@/components/pickers/ReplayBar.vue'

import ActionButton from './ActionButton.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一條 */
  nav: NavBarProps
  /** 平板與桌機 */
  desk?: boolean
  /** 島嶼那一頁的月份的回放 */
  replay?: ReplayProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出換頁、開關更多、記一筆與回放的事件 */
  send: [event: AppEvent]
}>()

/** 整條：一欄，手機上靠右、平板與桌機上置中；螢幕裡在最下面一列、浮在目前的頁面上面，平板與桌機上橫跨整排、置中 */
const BAR =
  'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item [[data-ui=screen]>[data-hud]>&]:pointer-events-auto [[data-ui=screen]>[data-hud]>&]:relative [[data-ui=screen]>[data-hud]>&]:z-3 [[data-ui=screen]>[data-hud]>&]:row-start-3 [[data-ui=screen]>[data-hud]>&]:min-h-0 [[data-ui=screen]:not([data-size=phone])>[data-hud]>&]:col-[1/-1] [[data-ui=screen]:not([data-size=phone])>[data-hud]>&]:justify-self-center'

/** 月份的回放：手機上撐滿寬，平板與桌機上置中、最寬十八顆按鈕 */
const REPLAY =
  '[[data-ui=navbar]>&]:p-item [[data-ui=navbar]:not([data-desk])>&]:justify-self-stretch [[data-ui=navbar][data-desk]>&]:w-[min(100%,calc(var(--spacing-control)*18))] [[data-ui=navbar][data-desk]>&]:justify-self-center'

/**
 * 那一排畫哪幾項：平板與桌機是每一頁，手機是前幾頁與更多。
 * @returns 每一項
 */
function shown(): NavEntry[] {
  return props.desk ? props.nav.items : [...props.nav.main, props.nav.more]
}

/**
 * 按了一項：送出它的事件。
 * @param items 那一排的每一項
 * @param index 第幾項
 */
function pick(items: NavEntry[], index: number): void {
  const item = items[index]
  if (item) emit('send', item.on.press)
}
</script>

<template>
  <div
    :class="[BAR, desk ? 'justify-items-center' : 'justify-items-end']"
    :data-desk="desk ? '' : undefined"
    data-ui="navbar"
  >
    <!-- 更多開著：收在更多裡的每一頁 -->
    <BaseMenu
      v-if="!desk && nav.open"
      :items="nav.rest"
      :name="$t('blocks.more')"
      @pick="pick(nav.rest, $event)"
    />
    <!-- 月份的回放 -->
    <BasePanel v-if="replay" :class="REPLAY">
      <ReplayBar :replay="replay" @send="emit('send', $event)" />
    </BasePanel>
    <!-- 導覽的那一排與記一筆 -->
    <div
      :class="
        desk
          ? 'flex w-auto max-w-full min-w-0 flex-wrap items-center justify-center gap-item'
          : 'flex w-full min-w-0 items-center gap-item'
      "
      data-row
    >
      <BaseNav
        :bare="desk"
        :items="shown()"
        :name="$t('blocks.nav')"
        @pick="pick(shown(), $event)"
      />
      <ActionButton
        :action="{ ...nav.add, float: true, iconOnly: !desk, kind: 'primary' }"
        :class="
          desk
            ? 'h-[calc(var(--spacing-control)+var(--spacing-line)*2)] w-auto flex-none'
            : 'size-[calc(var(--spacing-control)*1.25)] flex-none'
        "
        @send="emit('send', $event)"
      />
    </div>
  </div>
</template>
