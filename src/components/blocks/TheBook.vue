<script setup lang="ts">
/** 百科這本書：用應用程式的面板材質、整頁、標題列、分段、列與翻頁的一排；打開時和打開視窗一樣，平板與桌機淡入、手機由下面升上來。平板與桌機上是一塊面板，左邊是目錄，隔一條線，右邊是這一頁：最上面是小字淡色的章名與主題與關閉，接著是標題字的小標與限制了寬的說明，下面兩欄頂端對齊，左欄約三分之一寬是編號的說明的列與提示，右欄是整張縮到放得進的插圖，最下面是翻頁的一排。手機上是一次一頁的整頁，標題列寫章名與主題，下面一條細的進度，小標、說明與縮放到放進剩下的高、最多佔整本六成高的插圖由上到下排，最下面固定正在走的那一步的說明、走完時的提示與翻頁的一排；左右滑動時頁隨著手，放開時往前或往後一步，點畫面的兩邊也走一步；目錄由按鈕叫出來，換成目錄的整頁。圖上的編號一步一步出現：進到一頁只有第一步，往下一步多一個編號、那一列亮起，走完再往下才翻到下一頁；往回時先退一步，第一步再往回翻回上一頁的最後一步。翻頁的一排左右對稱，左邊是上一步或上一頁、右邊是下一步或下一頁，走到整本的頭或尾時停用，中間是頁碼與步驟點，鍵盤的左右鍵也一樣。滑過說明的列或圖上的記號時兩邊一起亮起。翻頁往前往後各由一邊滑進來，換頁時捲回最上面；系統要求減少動態時直接換 */

import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import type { AppEvent } from '@/types/app'
import type { BookPage } from '@/types/page'
import type { FigureSection } from '@/types/sections'

import BasePage from '@/components/base/container/BasePage.vue'
import BaseMeter from '@/components/base/label/BaseMeter.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BasePager from '@/components/base/navigation/BasePager.vue'
import BaseTitlebar from '@/components/base/navigation/BaseTitlebar.vue'
import ActionButton from '@/components/blocks/ActionButton.vue'
import PageContent from '@/components/blocks/PageContent.vue'
import SectionFigure from '@/components/sections/SectionFigure.vue'
import { useMeasure } from '@/composables/useMeasure'
import { firstStep, landStep, pagerOf, splitPage, stepBack, stepOn } from '@/utils/blocks/book'

/** 屬性 */
const props = defineProps<{
  /** 這一頁，帶著書 */
  page: BookPage
  /** 平板與桌機 */
  desk?: boolean
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出翻頁、目錄與關閉的事件 */
  send: [event: AppEvent]
}>()

/** 書的框：撐滿放它的地方；打開時和打開視窗一樣，平板與桌機淡入、手機由下面升上來 */
const FRAME = {
  desk: 'grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] animate-fade-in',
  phone: 'grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] animate-rise-in',
}

/** 平板與桌機的一本書：一塊面板的材質，左邊是一個視窗寬的目錄，右邊是這一頁 */
const BOOK =
  'panel-material grid-cols-[minmax(0,var(--container-pane))_minmax(0,1fr)] rounded-panel border'

/** 目錄：和右邊隔一條線，放不下時在自己裡面捲動，捲軸和整頁的一樣 */
const TOC =
  'grid min-h-0 grid-cols-[minmax(0,1fr)] content-start gap-section overflow-y-auto overscroll-contain border-e border-line p-panel [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]'

/** 這一頁：最上面是章名、主題與關閉，中間是這一頁，最下面是翻頁的一排 */
const PAGE =
  'grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-item px-panel pt-item pb-item'

/** 一欄的幾段：由上往下直排，段與段之間一段的間距 */
const COLUMN = 'grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-section'

/** 平板與桌機的這一頁：上面是小標與說明，下面兩欄撐滿剩下的高 */
const SHEET = 'grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-section'

/** 兩欄：左欄約三分之一寬，是說明的列與提示，右欄是插圖，頂端對齊 */
const SPREAD =
  'grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,2fr)] grid-rows-[minmax(0,1fr)] items-start gap-panel'

/** 說明的寬：一行不拉到整頁寬，讀起來不吃力 */
const READ = 'max-w-[40rem]'

/** 手機上插圖最多佔整本書的高的比例 */
const SHARE = 0.6

/** 翻頁的轉場：往後的頁由右邊滑進來、舊的往左滑出去，往前的相反，移一段的間距 */
const TURNS = {
  back: { enter: '-translate-x-section opacity-0', leave: 'translate-x-section opacity-0' },
  on: { enter: 'translate-x-section opacity-0', leave: '-translate-x-section opacity-0' },
} as const

/** 翻頁與彈回來的轉場跑的時候 */
const TURNING = 'transition-[translate,opacity]'

/** 手機上隨著手的位移：橫向照 --drag-x，沒有單位的數 */
const DRAGGED = '[translate:calc(var(--drag-x)*1px)_0]'

/** 插圖最矮的高：照 --fit，沒有單位的數 */
const FIGURE_MIN = '[min-block-size:calc(var(--fit)*1px)]'

/** 滑動超過這個距離才算翻頁 */
const SWIPE = 56

/** 點在畫面兩邊的這個比例以內算翻頁 */
const EDGE = 0.2

/** 按下的那一點：滑動與點兩邊用 */
let down: { x: number; y: number } | undefined

/** 翻頁之後從哪一步開始：往回一步翻回上一頁時是那一頁的最後一步，其餘是第一步 */
let landing: 'back' | 'on' = 'on'

/** 手機上的整頁：它的內容在自己裡面捲動 */
const sheet = useTemplateRef('sheet')

/** 平板與桌機上放插圖的那一欄 */
const room = useTemplateRef('room')

/** 手機上的這一頁 */
const article = useTemplateRef('article')

/** 平板與桌機上插圖最高多高：放插圖的那一欄的高 */
const deskFit = useMeasure(room, (el) => el.clientHeight)

/** 手機上插圖最高多高：捲動區放完小標與說明之後剩下的高，最多是整本書的高的一部分 */
const phoneFit = useMeasure(article, (el) => {
  const body = el.parentElement
  const figure = el.querySelector(':scope > [data-figure]')
  if (!body || !(figure instanceof HTMLElement)) return 0
  const pad = getComputedStyle(body)
  const room =
    body.clientHeight -
    (parseFloat(pad.paddingTop) || 0) -
    (parseFloat(pad.paddingBottom) || 0) -
    (el.offsetHeight - figure.offsetHeight)
  const most = (el.closest('[data-ui=book]')?.clientHeight ?? 0) * SHARE
  return Math.max(0, Math.round(Math.min(room, most)))
})

/** 翻的方向 */
const dir = ref<'back' | 'on'>('on')

/** 手機上隨著手的橫向位移，沒有在滑時沒有 */
const dragX = ref<number>()

/** 滑過而亮起的記號對著的鍵 */
const lit = ref<string>()

/** 這一頁走到第幾步：進到一頁時是第一步 */
const step = ref(
  firstStep(props.page.body.flatMap((s) => (s.ui === 'figure' ? (s.marks ?? []) : [])).length),
)

/** 書 */
const book = computed(() => props.page.book)

/** 這一頁的插圖 */
const figure = computed((): FigureSection | undefined => {
  const found = props.page.body.find((s) => s.ui === 'figure')
  return found?.ui === 'figure' ? found : undefined
})

/** 插圖上每一個記號對著的鍵，照編號；一個記號是一步 */
const keys = computed(() => (figure.value?.marks ?? []).map((m) => m.key))

/** 整本的進度：照走完的頁算 */
const progress = computed(() => (book.value.at - 1) / Math.max(1, book.value.total))

/** 這一次翻頁的轉場 */
const turnClass = computed(() => TURNS[dir.value])

/** 翻頁的一排：步驟點照這一頁的編號 */
const pager = computed(() => pagerOf(book.value, step.value, keys.value.length))

/** 插圖前後的幾段：前面是小標與說明，後面是編號的說明的列與提示，手機最下面固定正在走的那一列 */
const parts = computed(() => splitPage(props.page.body, keys.value, step.value, lit.value))

/**
 * 這一頁的面板或整頁裡捲動的那一塊。
 * @returns 捲動的那一塊，還沒畫出來時沒有
 */
function bodyOf(): HTMLElement | undefined {
  const el: unknown = sheet.value?.$el
  const body = el instanceof HTMLElement ? el.querySelector(':scope > [data-body]') : null
  return body instanceof HTMLElement ? body : undefined
}

/**
 * 送出一個事件。
 * @param event 事件，沒有時不送
 */
function send(event: AppEvent | undefined): void {
  if (event) emit('send', event)
}

/**
 * 走一步：同一頁的另一步只換第幾步，走完或退到第一步之前翻頁；往回翻時那一頁從最後一步開始。
 * @param to 往前或往後
 */
function go(to: 'back' | 'on'): void {
  const move = to === 'back' ? stepBack(step.value) : stepOn(step.value, keys.value.length)
  if (move.kind === 'step') {
    step.value = move.step
    return
  }
  const turn = move.to === 'back' ? book.value.prev : book.value.next
  if (turn) landing = move.to
  send(turn?.on.press)
}

/**
 * 滑過說明的列：那一列對著圖上已經畫出來的記號時亮起它，其餘的地方沒有亮起的。
 * @param e 滑過
 */
function hover(e: PointerEvent): void {
  const row = e.target instanceof Element ? e.target.closest('[data-ui=row]') : null
  const key = row?.getAttribute('data-key') ?? undefined
  lit.value = key !== undefined && keys.value.slice(0, step.value).includes(key) ? key : undefined
}

/**
 * 鍵盤的左右鍵翻頁：打字與按著修飾鍵時不算。
 * @param e 按鍵
 */
function onKey(e: KeyboardEvent): void {
  const typing = e.target instanceof Element && e.target.closest('input, textarea, select')
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  go(e.key === 'ArrowLeft' ? 'back' : 'on')
}

/**
 * 手機上按下這一頁：記下那一點。
 * @param e 按下
 */
function press(e: PointerEvent): void {
  down = { x: e.clientX, y: e.clientY }
}

/**
 * 手機上移動：橫著移動比直的多時，頁隨著手。
 * @param e 移動
 */
function follow(e: PointerEvent): void {
  if (!down) return
  const dx = e.clientX - down.x
  if (dragX.value !== undefined || Math.abs(dx) > Math.abs(e.clientY - down.y) + 8) dragX.value = dx
}

/**
 * 手機上放開：橫著滑夠遠翻頁，不夠時彈回來；沒有移動時點在兩邊翻頁，點在按鈕上不算。
 * @param e 放開
 */
function release(e: PointerEvent): void {
  const from = down
  down = undefined
  dragX.value = undefined
  if (!from || !(e.currentTarget instanceof HTMLElement)) return
  const dx = e.clientX - from.x
  const dy = e.clientY - from.y
  if (Math.abs(dx) >= SWIPE && Math.abs(dx) > Math.abs(dy)) {
    go(dx < 0 ? 'on' : 'back')
    return
  }
  const onButton = e.target instanceof Element && e.target.closest('button, a')
  if (onButton || Math.hypot(dx, dy) > SWIPE / 4) return
  const box = e.currentTarget.getBoundingClientRect()
  const at = (e.clientX - box.left) / Math.max(1, box.width)
  if (at < EDGE) go('back')
  else if (at > 1 - EDGE) go('on')
}

// 換頁：記下往前或往後，從第一步或往回翻時的最後一步開始，捲回最上面，沒有滑過而亮起的記號
watch(
  () => book.value.at,
  (now, before) => {
    dir.value = now < before ? 'back' : 'on'
    step.value = landStep(keys.value.length, landing)
    landing = 'on'
    lit.value = undefined
    const body = bodyOf()
    if (body) body.scrollTop = 0
  },
)

// 放上畫面時開始聽鍵盤，離開時收掉
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <!-- 平板與桌機：一塊面板，左邊是目錄，右邊是這一頁；標上走到第幾步 -->
  <section
    v-if="desk"
    :aria-label="page.name"
    :class="[FRAME.desk, BOOK]"
    data-desk
    :data-step="step"
    data-ui="book"
  >
    <!-- 目錄：整本的進度與每一章的分段 -->
    <nav :aria-label="book.tocName" :class="TOC" data-body data-toc>
      <PageContent :content="{ body: book.toc }" @send="send" />
    </nav>
    <!-- 這一頁 -->
    <div :class="PAGE">
      <!-- 最上面：章名與主題、關閉 -->
      <div class="flex min-h-control min-w-0 items-center gap-item">
        <BaseText class="flex-[1_1_0]" clip size="note" tone="dim">{{ book.head }}</BaseText>
        <ActionButton :action="book.close" @send="send" />
      </div>
      <!-- 翻頁時由一邊滑進來 -->
      <Transition
        :enter-active-class="TURNING"
        :enter-from-class="turnClass.enter"
        :leave-active-class="TURNING"
        :leave-to-class="turnClass.leave"
        mode="out-in"
      >
        <article :key="book.at" :class="SHEET" data-sheet>
          <!-- 小標與說明 -->
          <header class="grid min-w-0 gap-line">
            <BaseText as="h2" size="title" strong>{{ book.title }}</BaseText>
            <div :class="[COLUMN, READ]" data-body>
              <PageContent :content="{ body: parts.before }" @send="send" />
            </div>
          </header>
          <!-- 兩欄 -->
          <div :class="SPREAD">
            <!-- 左欄：編號的說明的列與提示，滑過一列時亮起圖上同一個編號 -->
            <div :class="COLUMN" data-body @pointerleave="lit = undefined" @pointerover="hover">
              <PageContent :content="{ body: parts.after }" @send="send" />
            </div>
            <!-- 右欄：整張插圖縮到放得進這一欄，滑過一個記號時亮起同一個編號的列 -->
            <div ref="room" class="h-full min-h-0 min-w-0 self-stretch">
              <SectionFigure
                v-if="figure"
                :fit="deskFit ?? 0"
                :lit="lit"
                :section="figure"
                :step="step"
                @lit="lit = $event"
              />
            </div>
          </div>
        </article>
      </Transition>
      <!-- 翻頁的一排：上一步或上一頁、這一頁在主題裡的位置與步驟點、下一步或下一頁 -->
      <BasePager :at="book.where" v-bind="pager" @next="go('on')" @prev="go('back')" />
    </div>
  </section>
  <!-- 手機：一次一頁的整頁，目錄是換成另一個整頁；標上走到第幾步，換步驟時重量插圖放得下的高 -->
  <section v-else :aria-label="page.name" :class="FRAME.phone" :data-step="step" data-ui="book">
    <!-- 目錄：整本的進度與每一章的分段，選了跳到那一個主題 -->
    <BasePage v-if="book.index" data-toc :name="book.tocName">
      <!-- 標題列：回到這一頁與目錄的名稱 -->
      <template #bar>
        <BaseTitlebar :name="book.tocName" @lead="send(book.toggle.on.press)" />
      </template>
      <!-- 每一段 -->
      <PageContent :content="{ body: book.toc }" @send="send" />
    </BasePage>
    <!-- 這一頁：左右滑動時頁隨著手，點兩邊走一步 -->
    <BasePage
      v-else
      ref="sheet"
      class="touch-pan-y"
      :name="page.name"
      @pointercancel="release"
      @pointerdown="press"
      @pointermove="follow"
      @pointerup="release"
    >
      <!-- 標題列：關閉、章名與主題、目錄 -->
      <template #bar>
        <BaseTitlebar lead="close" :name="book.head" @lead="send(book.close.on.press)">
          <template #actions>
            <ActionButton :action="book.toggle" ghost @send="send" />
          </template>
        </BaseTitlebar>
      </template>
      <!-- 細的進度 -->
      <template #head>
        <BaseMeter :title="book.page" :value="progress" />
      </template>
      <!-- 由上到下：小標、說明與整張縮到放得進的插圖 -->
      <Transition
        :enter-active-class="TURNING"
        :enter-from-class="turnClass.enter"
        :leave-active-class="TURNING"
        :leave-to-class="turnClass.leave"
        mode="out-in"
      >
        <article
          :key="book.at"
          ref="article"
          :class="[COLUMN, dragX === undefined ? TURNING : DRAGGED]"
          data-sheet
          :style="dragX === undefined ? undefined : { '--drag-x': dragX }"
        >
          <!-- 小標 -->
          <BaseText as="h2" size="title" strong>{{ book.title }}</BaseText>
          <!-- 說明 -->
          <div :class="COLUMN" data-body>
            <PageContent :content="{ body: parts.before }" @send="send" />
          </div>
          <!-- 插圖：佔滿說明下面剩下的高，矮的插圖在裡面上下置中 -->
          <SectionFigure
            v-if="figure"
            :class="['content-center', FIGURE_MIN]"
            :fit="phoneFit ?? 0"
            :lit="lit"
            :section="figure"
            :step="step"
            :style="{ '--fit': phoneFit ?? 0 }"
            @lit="lit = $event"
          />
        </article>
      </Transition>
      <!-- 最下面固定：正在走的那一步的說明、走完時的提示，與翻頁的一排 -->
      <template #foot>
        <div v-if="parts.foot.length" :class="COLUMN" data-body>
          <PageContent :content="{ body: parts.foot }" @send="send" />
        </div>
        <BasePager :at="book.page" v-bind="pager" @next="go('on')" @prev="go('back')" />
      </template>
    </BasePage>
  </section>
</template>
