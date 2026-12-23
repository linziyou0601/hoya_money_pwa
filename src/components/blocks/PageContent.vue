<script setup lang="ts">
/** 一頁的內容：每一段照種類畫，排在一起的表單的欄放進同一張設定的卡，緊接在前面的小標當卡的標題。part 決定畫哪一部分：沒有釘住的每一段、釘住的每一段、彈出的一層，或設定的卡裡的每一列；放進面板、整頁或視窗由放它的地方決定。段很多時分批畫：先畫一批，畫好的最後一段捲進看得到的範圍時在後面接著畫下一批 */

import { type Component, computed, onBeforeUnmount, ref } from 'vue'

import type { AppEvent } from '@/types/app'
import type { PageContentProps } from '@/types/page'
import type { LooksSection, Section, SectionBlock, SectionUi } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import BaseSettings from '@/components/base/list/BaseSettings.vue'
import LookPicker from '@/components/fields/LookPicker.vue'
import SectionBadge from '@/components/sections/SectionBadge.vue'
import SectionBoard from '@/components/sections/SectionBoard.vue'
import SectionButtons from '@/components/sections/SectionButtons.vue'
import SectionCalendar from '@/components/sections/SectionCalendar.vue'
import SectionCallout from '@/components/sections/SectionCallout.vue'
import SectionCard from '@/components/sections/SectionCard.vue'
import SectionCards from '@/components/sections/SectionCards.vue'
import SectionChart from '@/components/sections/SectionChart.vue'
import SectionChips from '@/components/sections/SectionChips.vue'
import SectionChoice from '@/components/sections/SectionChoice.vue'
import SectionCompare from '@/components/sections/SectionCompare.vue'
import SectionCycle from '@/components/sections/SectionCycle.vue'
import SectionDetail from '@/components/sections/SectionDetail.vue'
import SectionEmpty from '@/components/sections/SectionEmpty.vue'
import SectionEndRows from '@/components/sections/SectionEndRows.vue'
import SectionEntryHead from '@/components/sections/SectionEntryHead.vue'
import SectionFigure from '@/components/sections/SectionFigure.vue'
import SectionFigures from '@/components/sections/SectionFigures.vue'
import SectionFind from '@/components/sections/SectionFind.vue'
import SectionFlow from '@/components/sections/SectionFlow.vue'
import SectionGroup from '@/components/sections/SectionGroup.vue'
import SectionHeading from '@/components/sections/SectionHeading.vue'
import SectionIcons from '@/components/sections/SectionIcons.vue'
import SectionInput from '@/components/sections/SectionInput.vue'
import SectionKeypad from '@/components/sections/SectionKeypad.vue'
import SectionList from '@/components/sections/SectionList.vue'
import SectionMenu from '@/components/sections/SectionMenu.vue'
import SectionPeriod from '@/components/sections/SectionPeriod.vue'
import SectionPlot from '@/components/sections/SectionPlot.vue'
import SectionPress from '@/components/sections/SectionPress.vue'
import SectionPrize from '@/components/sections/SectionPrize.vue'
import SectionProblems from '@/components/sections/SectionProblems.vue'
import SectionProgressHead from '@/components/sections/SectionProgressHead.vue'
import SectionProse from '@/components/sections/SectionProse.vue'
import SectionSay from '@/components/sections/SectionSay.vue'
import SectionSearch from '@/components/sections/SectionSearch.vue'
import SectionSlider from '@/components/sections/SectionSlider.vue'
import SectionSlip from '@/components/sections/SectionSlip.vue'
import SectionSpan from '@/components/sections/SectionSpan.vue'
import SectionStepper from '@/components/sections/SectionStepper.vue'
import SectionSwitch from '@/components/sections/SectionSwitch.vue'
import SectionTable from '@/components/sections/SectionTable.vue'
import SectionTags from '@/components/sections/SectionTags.vue'
import SectionTimeline from '@/components/sections/SectionTimeline.vue'
import SectionToggle from '@/components/sections/SectionToggle.vue'
import SectionTotal from '@/components/sections/SectionTotal.vue'
import SectionWheels from '@/components/sections/SectionWheels.vue'
import { arrange, settingRows } from '@/utils/blocks/sections'

/** 屬性 */
const props = withDefaults(
  defineProps<{
    /** 這一頁的內容：每一段與彈出的一層 */
    content: PageContentProps
    /** 畫哪一部分：沒有釘住的每一段、釘住的、彈出的一層，或設定的卡裡的每一列，預設 body */
    part?: 'body' | 'pinned' | 'pop' | 'rows'
  }>(),
  { part: 'body' },
)

/** 事件 */
const emit = defineEmits<{
  /** 送出每一段的事件 */
  send: [event: AppEvent]
}>()

/** 每一種段的畫法：有預覽的選項只在設定的卡裡，由卡畫 */
const PIECES: Record<Exclude<SectionUi, 'looks'>, Component> = {
  badge: SectionBadge,
  board: SectionBoard,
  buttons: SectionButtons,
  calendar: SectionCalendar,
  callout: SectionCallout,
  card: SectionCard,
  cards: SectionCards,
  chart: SectionChart,
  chips: SectionChips,
  choice: SectionChoice,
  compare: SectionCompare,
  cycle: SectionCycle,
  detail: SectionDetail,
  empty: SectionEmpty,
  'end-rows': SectionEndRows,
  'entry-head': SectionEntryHead,
  figure: SectionFigure,
  figures: SectionFigures,
  find: SectionFind,
  flow: SectionFlow,
  group: SectionGroup,
  heading: SectionHeading,
  icons: SectionIcons,
  input: SectionInput,
  keypad: SectionKeypad,
  list: SectionList,
  menu: SectionMenu,
  period: SectionPeriod,
  plot: SectionPlot,
  press: SectionPress,
  prize: SectionPrize,
  problems: SectionProblems,
  'progress-head': SectionProgressHead,
  prose: SectionProse,
  say: SectionSay,
  search: SectionSearch,
  slider: SectionSlider,
  slip: SectionSlip,
  span: SectionSpan,
  stepper: SectionStepper,
  switch: SectionSwitch,
  table: SectionTable,
  tags: SectionTags,
  timeline: SectionTimeline,
  toggle: SectionToggle,
  total: SectionTotal,
  wheels: SectionWheels,
}

/** 一批畫幾段 */
const BATCH = 24

/** 卡的標題與卡：之間一行的間距 */
const FIELDSET = 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-line'

/** 看最後一段捲進看得到的範圍 */
let watcher: IntersectionObserver | undefined

/** 畫到第幾段 */
const shown = ref(BATCH)

/** 這一部分的每一段 */
const sections = computed((): Section[] => {
  const { body, pop } = props.content
  if (props.part === 'pop') return pop?.body ?? []
  if (props.part === 'pinned') return body.filter((x) => x.pin)
  if (props.part === 'rows') return body.flatMap(settingRows)
  return body.filter((x) => !x.pin)
})

/** 分批畫：只有沒有釘住的每一段分批，其餘一次畫完 */
const batched = computed(() => props.part === 'body' && sections.value.length > BATCH)

/** 第一批排好的每一塊：釘住的與設定的卡裡的每一列不排 */
const blocks = computed((): SectionBlock[] => {
  const now = batched.value ? sections.value.slice(0, BATCH) : sections.value
  return props.part === 'pinned' || props.part === 'rows'
    ? now.map((one) => ({ key: one.key, one }))
    : arrange(now)
})

/** 第一批之後接著畫的每一段 */
const later = computed(() => (batched.value ? sections.value.slice(BATCH, shown.value) : []))

/** 還有沒畫的時候，畫好的最後一段的鍵 */
const tail = computed(() => {
  if (!batched.value || shown.value >= sections.value.length) return undefined
  return later.value.at(-1)?.key ?? blocks.value.at(-1)?.key
})

/**
 * 一段的畫法。
 * @param x 一段
 * @returns 元件，有預覽的選項不在設定的卡裡時沒有
 */
function pieceOf(x: Section): Component | undefined {
  return x.ui === 'looks' ? undefined : PIECES[x.ui]
}

/**
 * 有預覽的選項：一欄的說明。
 * @param x 有預覽的選項
 * @returns 說明，沒有時是沒有
 */
function noteOf(x: LooksSection): string | undefined {
  return x.note ?? undefined
}

/**
 * 轉送一段的事件。
 * @param event 事件
 */
function send(event: AppEvent): void {
  emit('send', event)
}

/**
 * 看畫好的最後一段：它捲進看得到的範圍時畫下一批。
 * @param el 最後一段的元素或元件，收掉時是沒有
 */
function watchTail(el: unknown): void {
  const node =
    el instanceof Element ? el : el && typeof el === 'object' && '$el' in el ? el.$el : null
  if (!(node instanceof Element) || typeof IntersectionObserver !== 'function') return
  watcher?.disconnect()
  watcher = new IntersectionObserver((seen) => {
    if (!seen.some((x) => x.isIntersecting)) return
    watcher?.disconnect()
    shown.value += BATCH
  })
  watcher.observe(node)
}

// 離開畫面：不再看最後一段
onBeforeUnmount(() => watcher?.disconnect())
</script>

<template>
  <!-- 第一批排好的每一塊 -->
  <template v-for="block in blocks" :key="block.key">
    <!-- 設定的卡裡有預覽的選項：名稱在上、挑選在下的一欄 -->
    <BaseField
      v-if="part === 'rows' && block.one?.ui === 'looks'"
      :data-key="block.one.key"
      :name="block.one.name"
      :note="noteOf(block.one)"
    >
      <LookPicker :look="block.one" @send="send" />
    </BaseField>
    <!-- 一段 -->
    <component
      :is="pieceOf(block.one)"
      v-else-if="block.one"
      :ref="block.key === tail ? watchTail : undefined"
      :section="block.one"
      @send="send"
    />
    <!-- 有小標的卡：小標與它下面的欄 -->
    <section v-else-if="block.title" :class="FIELDSET" data-ui="fieldset">
      <SectionHeading :section="block.title" @send="send" />
      <BaseSettings :ref="block.key === tail ? watchTail : undefined">
        <component
          :is="pieceOf(row)"
          v-for="row in block.rows"
          :key="row.key"
          :section="row"
          @send="send"
        />
      </BaseSettings>
    </section>
    <!-- 排在一起的欄 -->
    <BaseSettings v-else :ref="block.key === tail ? watchTail : undefined">
      <component
        :is="pieceOf(row)"
        v-for="row in block.rows"
        :key="row.key"
        :section="row"
        @send="send"
      />
    </BaseSettings>
  </template>
  <!-- 第一批之後接著畫的每一段 -->
  <component
    :is="pieceOf(one)"
    v-for="one in later"
    :key="one.key"
    :ref="one.key === tail ? watchTail : undefined"
    :section="one"
    @send="send"
  />
</template>
