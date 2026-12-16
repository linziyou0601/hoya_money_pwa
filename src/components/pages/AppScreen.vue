<script setup lang="ts">
/** 撐滿螢幕的應用程式：畫面的每一塊放進一頁的幾層，島在最下面，頂列、導覽、任務追蹤與目前的頁面在中間，打開的一頁在最上面；表面與漲跌的顏色照畫面的選擇。每一塊的事件連同它從哪一塊來送出去，提示訊息出現之後過一段時間自己收起，月份的回放播放時過一拍往後一個月；任務追蹤與搜尋打開、收起時由那一塊和頂列右上角那一顆之間變形。帶提示的元素在滑過、長按與鍵盤的焦點停在上面時出現提示，圖按住 Ctrl 滾動或捏合時縮放、按住拖曳時平移，都在根上統一聽。快捷鍵：游標在應用程式上、焦點不在輸入框裡時，頁首的動作、導覽與頂列照各自的快捷鍵；Esc 一次關掉最上面的一層，焦點在輸入框裡也一樣：彈出的一層、打開的一頁，再來是平板與桌機上目前的頁面；⌘K 打開搜尋 */

import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'

import type { AppEvent, AppProps, From, ScreenView } from '@/types/app'
import type { ActionProps, Detent, ScreenLayers, SpotValue } from '@/types/page'

import BaseTip from '@/components/base/menu/BaseTip.vue'
import TheIsland from '@/components/blocks/TheIsland.vue'
import TheNavBar from '@/components/blocks/TheNavBar.vue'
import TheScreen from '@/components/blocks/TheScreen.vue'
import TheToast from '@/components/blocks/TheToast.vue'
import TheTopBar from '@/components/blocks/TheTopBar.vue'
import TheTracker from '@/components/blocks/TheTracker.vue'
import PageFrame from '@/components/pages/PageFrame.vue'
import { useKeyboard } from '@/composables/useKeyboard'
import { useMorph } from '@/composables/useMorph'
import { useTips } from '@/composables/useTips'
import { useZoom } from '@/composables/useZoom'
import { islandOf, layerOf } from '@/utils/blocks/shell'

/** 屬性 */
const props = withDefaults(defineProps<AppProps>(), { live: false, size: 'phone' })

/** 事件 */
const emit = defineEmits<{
  /** 送出一個事件與它從哪一塊來 */
  send: [event: AppEvent, where: From]
}>()

/** 提示訊息停多久，毫秒 */
const TOAST_MS = 3200

/** 月份的回放播放時一個月停多久，毫秒 */
const REPLAY_MS = 1200

/** 打開與收起時由頂列右上角分出來的：畫面上有沒有它、打開時的選擇器與右上角那一顆的選擇器 */
const MORPHS: Array<[(view: ScreenView) => boolean, string, string]> = [
  [
    (view) => Boolean(view.tracker),
    'aside > [data-key="tracker"]',
    '[data-ui="topbar"] [data-key="tracker"]',
  ],
  [
    (view) => view.open?.key === 'search',
    '[data-open] > [data-page="search"]',
    '[data-ui="topbar"] [data-key="search"]',
  ],
]

/** 快捷鍵不作用的地方：輸入框與可以編輯的地方 */
const TYPING = 'input, textarea, select, [contenteditable]'

/** 拖過的視窗與面板的位置與寬，照頁面的鍵 */
const spots = new Map<string, SpotValue>()

/** 提示訊息與回放的計時 */
const timers: { replay?: ReturnType<typeof setTimeout>; toast?: ReturnType<typeof setTimeout> } = {}

/** 整個應用程式的那一層 */
const box = useTemplateRef<HTMLElement>('box')

/** 變形 */
const morph = useMorph(box)

/** 提示框要寫的每一行：整個應用程式共用一個 */
const tips = useTips(box)

// 圖的縮放與平移：整個應用程式在根上聽
useZoom(box)

// 手機鍵盤遮住的高：寫在根的 --keyboard，彈出的一層照它往上抬
useKeyboard()

/** 畫出來的畫面：變形時等之前的那一個標好才換 */
const shown = shallowRef(props.view)

/** 底部面板停在哪一段 */
const detent = ref<Detent>('normal')

/** 平板與桌機 */
const desk = computed(() => props.size !== 'phone')

/** 這一頁的幾層：打開的一頁在手機上是整頁、在平板與桌機上是視窗，要人確認的那幾頁一律是視窗；書在平板與桌機上撐滿畫面、手機上是整頁 */
const screen = computed((): ScreenLayers => ({
  masked: shown.value.masked,
  open: shown.value.open ? layerOf(shown.value.open, desk.value) : undefined,
  sheet: {
    at: () => detent.value,
    set: (at) => {
      detent.value = at
    },
  },
  size: props.size,
  spots,
}))

/** 島：世界、科目的名稱、建築風格、島主的樣子與照時刻的晝夜 */
const island = computed(() => islandOf(shown.value, props.live))

/**
 * 送出一個事件的函式。
 * @param where 從哪一塊來
 * @returns 收一個事件的函式
 */
function sendFrom(where: From): (event: AppEvent) => void {
  return (event) => emit('send', event, where)
}

/**
 * 前後的畫面之間要不要變形。
 * @param before 之前的畫面
 * @param after 之後的畫面
 * @returns 之前的選擇器與之後的選擇器，不用變形時是沒有
 */
function turnOf(before: ScreenView, after: ScreenView): [string, string] | undefined {
  for (const [on, opened, corner] of MORPHS)
    if (on(before) !== on(after)) return on(before) ? [opened, corner] : [corner, opened]
  return undefined
}

/**
 * 按了一個鍵：照快捷鍵送出那一顆的事件。
 * @param e 鍵盤的事件
 */
function onKey(e: KeyboardEvent): void {
  const root = box.value
  if (!root) return
  const view = shown.value
  const here = root.matches(':hover') || root.contains(document.activeElement)

  // 搜尋：⌘K，其餘的 Ctrl+K，打字的時候也接
  if (here && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    emit('send', view.top.search.on.press, 'hud')
    return
  }
  if (!here || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return

  // Esc：打字的時候也接，關掉最上面的一層；最上面的那一頁有彈出的一層時送出它的事件，沒有時關掉打開的一頁，再沒有時關掉平板與桌機上目前的頁面
  if (e.key === 'Escape') {
    const pop = (view.open ?? view.main)?.pop
    if (pop) emit('send', pop.dismiss, view.open ? 'open' : 'main')
    else if (view.open) emit('send', { type: view.open.lead ?? 'close' }, 'open')
    else if (desk.value && view.main) emit('send', { type: 'close' }, 'main')
    return
  }

  // 打字的時候與打開的一頁開著時，其餘的鍵留給輸入框與那一頁；頁首的動作先找，其餘是導覽與頂列
  if ((e.target instanceof Element && e.target.closest(TYPING)) || view.open) return
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key
  const page = view.main?.actions.find((a) => a.shortcut === key)
  if (page) {
    e.preventDefault()
    if (!page.disabled) emit('send', page.on.press, 'main')
    return
  }
  const { nav, top } = view
  const hits: Array<[Pick<ActionProps, 'disabled' | 'on' | 'shortcut'>, From]> = [
    ...[...nav.main, ...nav.rest].map((x): [typeof x, From] => [x, 'hud']),
    [nav.add, 'nav'],
    [top.mask, 'hud'],
    [top.sync, 'hud'],
    [top.tracker, 'hud'],
  ]
  const hit = hits.find(([x]) => x.shortcut === key && !x.disabled)
  if (hit) {
    e.preventDefault()
    emit('send', hit[0].on.press, hit[1])
  }
}

// 畫面換了：任務追蹤或搜尋打開、收起時先變形再換，其餘直接換
watch(
  () => props.view,
  (after, before) => {
    const turn = turnOf(before, after)
    if (turn)
      void morph(turn[0], turn[1], () => {
        shown.value = after
      })
    else shown.value = after
  },
)

// 提示訊息：出現之後過一段時間自己收起，同一則重畫時不重新計時
watch(
  () => shown.value.toast?.n,
  (n) => {
    clearTimeout(timers.toast)
    if (n !== undefined)
      timers.toast = setTimeout(() => emit('send', { type: 'toast' }, 'hud'), TOAST_MS)
  },
  { immediate: true },
)

// 月份的回放播放中：過一拍往後一個月
watch(
  shown,
  (view) => {
    clearTimeout(timers.replay)
    if (view.replay?.playing)
      timers.replay = setTimeout(() => emit('send', { type: 'tick' }, 'nav'), REPLAY_MS)
  },
  { immediate: true },
)

// 快捷鍵接在整個視窗上，離開時收掉
onMounted(() => window.addEventListener('keydown', onKey))

// 收掉快捷鍵與計時
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  clearTimeout(timers.toast)
  clearTimeout(timers.replay)
})
</script>

<template>
  <div
    ref="box"
    class="h-full"
    data-app
    :data-flow="shown.look.flow"
    :data-rise="shown.look.rise"
    :data-surface="shown.look.surface"
    :data-trade="shown.look.trade"
  >
    <!-- 畫面的每一層：島、頂列、導覽、任務追蹤、目前的頁面、打開的一頁與提示訊息 -->
    <TheScreen :screen="screen">
      <!-- 島 -->
      <template #island>
        <TheIsland :island="island" @send="sendFrom('island')($event)" />
      </template>
      <!-- 頂列 -->
      <template #top>
        <TheTopBar :desk="desk" :top="shown.top" @send="sendFrom('hud')($event)" />
      </template>
      <!-- 導覽與月份的回放 -->
      <template #nav>
        <TheNavBar
          :desk="desk"
          :nav="shown.nav"
          :replay="shown.replay ?? undefined"
          @send="sendFrom('nav')($event)"
        />
      </template>
      <!-- 任務追蹤 -->
      <template v-if="shown.tracker" #tracker>
        <TheTracker :tracker="shown.tracker" @send="sendFrom('tracker')($event)" />
      </template>
      <!-- 目前的頁面：手機上貼底，平板與桌機上可以關閉 -->
      <template v-if="shown.main" #main>
        <PageFrame
          :close="desk"
          :desk="desk"
          :edge="desk ? undefined : 'bottom'"
          :page="shown.main"
          @send="sendFrom('main')($event)"
        />
      </template>
      <!-- 打開的一頁 -->
      <template v-if="shown.open" #open>
        <PageFrame :desk="desk" :page="shown.open" @send="sendFrom('open')($event)" />
      </template>
      <!-- 提示訊息 -->
      <template v-if="shown.toast" #toast>
        <TheToast :toast="shown.toast" @send="sendFrom('hud')($event)" />
      </template>
    </TheScreen>
    <!-- 提示框：滑過、長按與鍵盤的焦點停在帶提示的元素上時出現 -->
    <BaseTip float :lines="tips" />
  </div>
</template>
