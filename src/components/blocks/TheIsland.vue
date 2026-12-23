<script setup lang="ts">
/** 島：撐滿螢幕的場景，放在頂列、目前的頁面、任務追蹤與導覽讓出的範圍裡置中。可以操作的是舞台，拖曳、旋轉、縮放，點到島上的東西送出選取的事件；其餘是一張圖，同一個風格、同樣的大小與讓出的範圍只拍一次 */

import { computed } from 'vue'

import type { AppEvent, IslandPick } from '@/types/app'
import type { IslandProps, IslandScene } from '@/types/page'
import type { PickKind, StageInset } from '@/types/scene'

import ScenePicture from '@/components/scene/ScenePicture.vue'
import SceneStage from '@/components/scene/SceneStage.vue'
import { NO_INSET } from '@/constants/world'

/** 屬性 */
const props = defineProps<{
  /** 這一座島 */
  island: IslandProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出點到島上的東西的事件 */
  send: [event: AppEvent]
}>()

/** 島上點得到、送得出去的東西 */
const PICKS: PickKind[] = ['holding', 'loan', 'flag', 'flow']

/** 撐滿的場景：放在螢幕的那一層裡，填滿它 */
const FILL = '[[data-island]>&]:h-full'

/** 現在畫什麼：世界與排一批的選項；世界、風格、島主與選取的一片地都沒有換時沿用上一份，場景不重畫。世界沒有換時科目的名稱也相同 */
const scene = computed((before?: IslandScene): IslandScene => {
  const { nameOf, world, ...rest } = props.island.source()
  const key = JSON.stringify(rest)
  if (before?.world === world && before.key === key) return before
  return { key, options: { nameOf, ...rest }, reuse: `island|${rest.style}`, world }
})

/**
 * 島讓出的四邊：手機上面讓出頂列、下面讓出由下面升起的那一張，沒有時讓出導覽；平板與桌機上面讓出頂列、下面讓出導覽、左邊讓出目前的頁面、右邊讓出任務追蹤。
 * @param el 場景的一塊
 * @returns 四邊的像素，不在螢幕裡時四邊都是 0
 */
function insetOf(el: HTMLElement): StageInset {
  const root = el.closest<HTMLElement>('[data-ui="screen"]')
  if (!root) return NO_INSET
  const outer = root.getBoundingClientRect()

  // 螢幕裡的一塊：看得到、有大小的才算
  const at = (selector: string): DOMRect | undefined => {
    const box = root.querySelector(`:scope > [data-hud] > ${selector}`)?.getBoundingClientRect()
    return box && box.width && box.height ? box : undefined
  }
  const top = at('[data-ui="topbar"]')
  const main = at('main')
  const side = at('aside')
  const nav = at('[data-ui="navbar"]')
  const phone = root.dataset.size === 'phone'
  return {
    bottom: phone && main ? outer.bottom - main.top : nav ? outer.bottom - nav.top : 0,
    left: !phone && main ? main.right - outer.left : 0,
    right: !phone && side ? outer.right - side.left : 0,
    top: top ? top.bottom - outer.top : 0,
  }
}

/**
 * 點到島上的東西：送出選取的事件。
 * @param kind 種類
 * @param id 識別
 */
function pick(kind: PickKind, id: string | number): void {
  const what = PICKS.find((one): one is IslandPick => one === kind)
  if (what) emit('send', { id, type: 'pick', what })
}
</script>

<template>
  <!-- 可以操作的舞台 -->
  <SceneStage
    v-if="island.live"
    :class="FILL"
    data-backdrop
    fill
    :inset="insetOf"
    :options="scene.options"
    :sky="island.sky ?? 'noon'"
    :world="scene.world"
    @pick="pick"
  />
  <!-- 一張圖 -->
  <ScenePicture
    v-else
    :class="FILL"
    data-backdrop
    fill
    :inset="insetOf"
    :options="scene.options"
    :reuse="scene.reuse"
    :sky="island.sky ?? 'noon'"
    :world="scene.world"
  />
</template>
