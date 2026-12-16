<script setup lang="ts">
/** 頂列：左上一塊是島主的頭像、時代與四格資源，一樣高；手機上四格資源按下緣的把手才出現，排在頭像與時代下面，平板與桌機上排成一排、放不下時橫向捲動。右上角一塊是只有圖示的按鈕兩顆一列：搜尋、同步的狀態、隱藏金額的眼睛與任務追蹤的開關，名稱與快捷鍵寫在提示；同步的狀態照等級換圖示與顏色 */

import type { AppEvent } from '@/types/app'
import type { TopBarProps } from '@/types/page'

import BasePanel from '@/components/base/container/BasePanel.vue'
import KeeperPortrait from '@/components/cards/KeeperPortrait.vue'
import ResourceTiles from '@/components/cards/ResourceTiles.vue'
import GaugeRow from '@/components/rows/GaugeRow.vue'

import ActionButton from './ActionButton.vue'

/** 屬性 */
defineProps<{
  /** 這一列 */
  top: TopBarProps
  /** 平板與桌機 */
  desk?: boolean
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出按了的那一樣的事件 */
  send: [event: AppEvent]
}>()

/** 兩塊面板排成一列、上緣對齊；螢幕裡在最上面一列、橫跨整排 */
const BAR =
  'flex min-w-0 items-start justify-between gap-item [[data-ui=screen]>[data-hud]>&]:pointer-events-auto [[data-ui=screen]>[data-hud]>&]:relative [[data-ui=screen]>[data-hud]>&]:z-1 [[data-ui=screen]>[data-hud]>&]:col-[1/-1] [[data-ui=screen]>[data-hud]>&]:row-start-1 [[data-ui=screen]>[data-hud]>&]:min-h-0'

/** 左上一塊：頭像與時代一樣高，四格資源與把手佔整排；平板與桌機上最寬三十顆按鈕寬，排成一排、一樣高 */
const LEFT =
  '[[data-ui=topbar]>&]:min-w-0 [[data-ui=topbar]>&]:flex-[1_1_0] [[data-ui=topbar]>&]:grid-cols-[auto_minmax(0,1fr)] [[data-ui=topbar]>&]:items-stretch [[data-ui=topbar]>&]:gap-line [[data-ui=topbar]>&]:p-line [&>[data-grab]]:col-[1/-1] [[data-ui=topbar][data-desk]>&]:flex [[data-ui=topbar][data-desk]>&]:flex-[0_1_calc(var(--spacing-control)*30)] [[data-ui=topbar][data-desk]>&]:gap-item [[data-ui=topbar][data-desk]>&]:p-item'

/** 右上角一塊：只有圖示的按鈕兩顆一列 */
const RIGHT =
  '[[data-ui=topbar]>&]:flex-none [[data-ui=topbar]>&]:grid-cols-[repeat(2,var(--spacing-control))] [[data-ui=topbar]>&]:gap-line [[data-ui=topbar]>&]:p-line'

/** 時代：平板與桌機上固定四顆半按鈕寬 */
const GAUGE =
  '[[data-ui=topbar][data-desk]>[data-ui=panel]>&]:min-w-0 [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:flex-[0_0_calc(var(--spacing-control)*4.5)]'

/** 四格資源：手機上佔整排；平板與桌機上在右邊撐滿，每一格最窄五顆按鈕寬，放不下時在自己那一段橫向捲動 */
const RESOURCES =
  '[[data-ui=topbar]>[data-ui=panel]>&]:col-[1/-1] [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:flex [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:min-w-0 [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:flex-[1_1_0] [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:snap-x [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:snap-proximity [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:gap-item [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:overflow-x-auto [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:overscroll-x-contain [[data-ui=topbar][data-desk]>[data-ui=panel]>&]:[scrollbar-width:none] [[data-ui=topbar][data-desk]>[data-ui=panel]>&>[data-ui=resource]]:flex-[1_0_calc(var(--spacing-control)*5)] [[data-ui=topbar][data-desk]>[data-ui=panel]>&>[data-ui=resource]]:snap-start'

/**
 * 轉送按了的那一樣的事件。
 * @param event 事件
 */
function send(event: AppEvent): void {
  emit('send', event)
}
</script>

<template>
  <header :class="BAR" :data-desk="desk ? '' : undefined" data-ui="topbar">
    <!-- 左上：頭像、時代與四格資源；手機上下緣一個把手展開或收起四格資源 -->
    <BasePanel
      :class="LEFT"
      :pull="
        desk
          ? undefined
          : {
              name: $t(top.open ? 'blocks.resources.close' : 'blocks.resources.open'),
              open: top.open,
            }
      "
      @pull="send(top.on.fold)"
    >
      <KeeperPortrait :keeper="top.keeper" @send="send" />
      <GaugeRow :class="GAUGE" :gauge="top.gauge" @send="send" />
      <ResourceTiles
        v-if="desk || top.open"
        :class="RESOURCES"
        :tiles="top.resources"
        @send="send"
      />
    </BasePanel>
    <!-- 右上角：搜尋、同步的狀態、眼睛與任務追蹤的開關 -->
    <BasePanel :class="RIGHT">
      <ActionButton :action="top.search" ghost @send="send" />
      <ActionButton :action="top.sync" ghost @send="send" />
      <ActionButton :action="top.mask" ghost @send="send" />
      <ActionButton :action="top.tracker" ghost @send="send" />
    </BasePanel>
  </header>
</template>
