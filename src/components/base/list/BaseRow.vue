<script setup lang="ts">
/** 清單的列：清單裡的一筆，整列是一顆按鈕，按了發出 press。左邊一格是徽章、圖示或色點，右邊第一行是名稱與靠右的數字，有長條時第二行是長條，最後一行是說明與數字下面的小字或標籤。名稱、數字、數字下面的字與下面一行的每一格各是同名的 slot。有下層的、有動作的、有下面一行的與能拖曳的列裡一顆撐滿整列的透明按鈕，收合的箭頭、動作與把手疊在上面各按各的。名稱可以換行，換行時左邊那一格對著第一行；整列可以是一個連結，站內的路徑與錨點由路由換頁 */

import { computed, useSlots } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import type { MeterProps, RowProps, RowTwist } from '@/types/parts'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseHandle from '@/components/base/control/BaseHandle.vue'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseDot from '@/components/base/label/BaseDot.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import BaseMeter from '@/components/base/label/BaseMeter.vue'
import { inSite, keptCharsOf, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<RowProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了這一列 */
  press: []
  /** 按了收合的箭頭：收合或展開之後的樣子 */
  'update:twist': [twist: RowTwist]
  /** 按了右邊的第幾顆動作 */
  act: [index: number]
  /** 按住把手，開始拖曳 */
  drag: [event: PointerEvent]
  /** 把手上按上下鍵：往上是 -1，往下是 1 */
  move: [step: -1 | 1]
}>()

/** 每一列都有的樣子：一格縮排是圖示的寬加一行，樹裡每多一層往右縮一格，連結的字沒有底線 */
const BASE =
  'relative m-0 box-border grid min-h-control w-full appearance-none gap-x-item rounded-control border-0 ps-[calc(var(--spacing-item)+var(--depth,0)*var(--indent))] pe-item text-start text-body text-text no-underline [--indent:calc(var(--spacing-icon)+var(--spacing-line))]'

/** 名稱換行、只有名稱的列的上下內距：只有一行時和一般的列同高 */
const WRAP_PADDING = 'py-[calc((var(--spacing-control)-var(--text-body--line-height))/2)]'

/** 左右的欄：有左邊那一格時多一欄，右邊的動作、把手或往右的箭頭一欄，動作與往右的箭頭都有時各一欄 */
const COLUMNS = {
  bare: {
    both: 'grid-cols-[minmax(0,1fr)_auto]',
    end: 'grid-cols-[minmax(0,1fr)_auto]',
    none: 'grid-cols-[minmax(0,1fr)]',
  },
  lead: {
    both: 'grid-cols-[auto_minmax(0,1fr)_auto_auto]',
    end: 'grid-cols-[auto_minmax(0,1fr)_auto]',
    none: 'grid-cols-[auto_minmax(0,1fr)]',
  },
}

/** 選取的底：混入它自己的色系，沒有色系時是強調色 */
const PICKED = 'bg-[var(--color-hue-picked,var(--color-picked))]'

/** 整列是一顆按鈕：滑過、按下換底，焦點框畫在列的裡面，上下相鄰的列切不到它 */
const PRESS =
  'cursor-pointer hover:bg-fill-hover active:bg-fill-press focus-visible:focus-ring-inset'

/** 裡面一顆撐滿整列的透明按鈕：滑過、按下、焦點畫在整列上 */
const HIT =
  'cursor-default has-[>[data-hit]:active]:bg-fill-press has-[>[data-hit]:focus-visible]:focus-ring-inset has-[>[data-hit]:hover]:bg-fill-hover'

/** 分開的清單裡是一張卡：按鈕的底、面板的圓角、一段的左右內距與欄距 */
const CARD =
  '[[data-ui=list][data-cards]>&]:gap-x-section [[data-ui=list][data-cards]>&]:rounded-panel [[data-ui=list][data-cards]>&]:px-section [[data-ui=list][data-cards]>&]:py-item'

/** 分開的清單裡的底：平常是按鈕的底，選取的混入色系，還沒成立的透明、一圈虛線的外框 */
const CARD_BACKS = {
  ghost:
    '[[data-ui=list][data-cards]>&]:bg-transparent [[data-ui=list][data-cards]>&]:-outline-offset-1 [[data-ui=list][data-cards]>&]:outline-1 [[data-ui=list][data-cards]>&]:outline-faint [[data-ui=list][data-cards]>&]:outline-dashed',
  picked: '[[data-ui=list][data-cards]>&]:bg-[var(--color-hue-picked,var(--color-picked))]',
  plain: '[[data-ui=list][data-cards]>&]:bg-fill',
}

/** 分開的清單裡整列是一顆按鈕：滑過、按下換底，還沒成立的滑過時是按鈕的底 */
const CARD_PRESS = {
  ghost:
    '[[data-ui=list][data-cards]>&]:hover:bg-fill [[data-ui=list][data-cards]>&]:active:bg-fill',
  plain:
    '[[data-ui=list][data-cards]>&]:hover:bg-fill-hover [[data-ui=list][data-cards]>&]:active:bg-fill-press',
}

/** 設定的卡裡：左右是一段的內距、沒有自己的圓角，第一列與最後一列照卡的圓角，列和列之間一條框線 */
const IN_SETTINGS =
  '[[data-ui=settings]>&]:px-section [[data-ui=settings]>&]:[--row-start:var(--spacing-section)] [[data-ui=settings]>&:first-child]:rounded-t-[inherit] [[data-ui=settings]>&:last-child]:rounded-b-[inherit] [[data-ui=settings]>&:not(:first-child)]:rounded-t-none [[data-ui=settings]>&:not(:last-child)]:rounded-b-none [[data-ui=settings]>*+&]:border-t [[data-ui=settings]>*+&]:border-t-line'

/** 可以拖放排序的清單裡：換位置時由舊位置滑到新位置，拖著的那一列隨著手移動、浮起來 */
const SORTABLE =
  '[[data-sortable]>&]:transition-transform [[data-sortable]>&]:[transform:translate(calc(var(--glide-x,0)*1px),calc(var(--glide-y,0)*1px))] [[data-sortable]>&[data-dragging]]:[transform:translate(calc(var(--drag-x,0)*1px),calc(var(--drag-y,0)*1px))] [[data-sortable]>&[data-dragging]]:transition-none [[data-sortable]>&[data-gliding]]:transition-none data-dragging:z-2 data-dragging:bg-fill-hover data-dragging:shadow-panel'

/** 所在的地方給的排法：面板與一頁的內容裡往外推一個項目的間距，小的資訊卡的排行裡上下沒有內距 */
const PLACES =
  '[:is([data-ui=panel],[data-body])>&]:-mx-item [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=ranking]_&]:py-0'

/** 撐滿整列的透明按鈕 */
const HIT_BUTTON =
  'absolute inset-0 m-0 cursor-pointer appearance-none rounded-[inherit] border-0 bg-transparent p-0 focus-visible:outline-none'

/** 收合的箭頭：在這一列自己那一格縮排的正中間，上下撐滿、一顆按鈕寬，滑過時是字的顏色，焦點框畫在裡面 */
const TWIST =
  'absolute top-0 bottom-0 left-[calc(var(--spacing-item)+(var(--depth,1)-1)*var(--indent)+(var(--indent)-var(--spacing-control))/2)] z-1 m-0 grid w-control cursor-pointer appearance-none place-items-center border-0 bg-transparent p-0 text-dim hover:text-text focus-visible:focus-ring-inset focus-visible:rounded-control'

/** 左邊那一格：徽章的寬，記號在正中間，顏色是那個色系；有下面一行時在第一列 */
const LEAD =
  'flex w-control justify-center text-[color:var(--color-hue,var(--color-dim))] [[data-ui=row]:has(>[data-foot])>&]:col-start-1 [[data-ui=row]:has(>[data-foot])>&]:row-start-1'

/** 右邊的幾行：每一行自己排；有下面一行時在第一列 */
const LINES =
  'grid min-w-0 grid-cols-[minmax(0,1fr)] [[data-ui=row]:has(>[data-foot])>&]:col-start-2 [[data-ui=row]:has(>[data-foot])>&]:row-start-1'

/** 往右的箭頭：弱化；有下面一行時在第一列的最右邊 */
const GO =
  'flex text-dim [[data-ui=row]:has(>[data-foot])>&]:col-start-3 [[data-ui=row]:has(>[data-foot])>&]:row-start-1'

/** 數字下面的標籤：靠右，放不下時縮短，最少留每一個標籤的字數 */
const CHIPS =
  'ms-auto flex min-w-[calc(var(--chars,2)*var(--spacing)*3+var(--chips,1)*2*var(--spacing-item)+(var(--chips,1)-1)*var(--spacing-line))] flex-[0_1_auto] justify-end gap-line overflow-hidden whitespace-nowrap text-note text-dim'

/** 數字下面的字：靠右，說明縮到沒有了才縮，太長時省略 */
const MINOR = 'ms-auto block min-w-0 flex-[0_1_auto] truncate text-note text-dim'

/** 下面一行：左緣和名稱對齊、右緣到列的右緣，上面一條細分的框線。一格一格由左到右，第一格撐滿、字靠左，格和格之間一條細分的直線，每一格疊在透明按鈕上面 */
const FOOT =
  'col-[2/-1] row-start-2 me-[calc(var(--row-start,var(--spacing-item))*-1)] grid min-w-0 auto-cols-auto grid-flow-col grid-cols-[minmax(0,1fr)] border-t border-line-soft [&>*]:relative [&>*]:z-1 [&>*]:min-h-control [&>*]:rounded-none [&>*+*]:border-l [&>*+*]:border-line-soft [&>:first-child]:justify-start [&>:first-child]:ps-0'

/** 放進去的零件 */
const slots = useSlots()

/** 語系 */
const { t } = useI18n()

/** 有左邊那一格：徽章、圖示或色點 */
const lead = computed(() => Boolean(props.badge || props.icon || props.level))

/** 淡掉時左邊那一格與右邊的幾行淡掉 */
const dimmed = computed(() => props.away && 'opacity-(--opacity-away)')

/** 名稱：太長時省略，換行的列換行；還沒選擇時是最淡的字 */
const nameClass = computed(() => [
  'min-w-0 flex-[1_1_0]',
  !props.wrap && 'truncate',
  props.empty && 'text-faint',
])

/** 左邊那一格：換行的列裡是一行的高，記號在那一行的正中間 */
const leadClass = computed(() => [LEAD, props.wrap && 'h-lh items-center'])

/** 收合的箭頭的名稱：展開時是收起，收起時是展開 */
const twistName = computed(() => t(props.twist?.open ? 'parts.collapse' : 'parts.expand'))

/** 收合的箭頭裡的圖示：收起時轉向右邊 */
const twistIcon = computed(() => [
  'relative transition-[rotate]',
  !props.twist?.open && '-rotate-90',
])

/** 長條的屬性：名稱與色系，量可以帶等級與自己的色系，沒有長條時是沒有 */
const meterProps = computed((): MeterProps | undefined => {
  const { hue, meter, name } = props
  if (meter === undefined) return undefined
  return typeof meter === 'number'
    ? { hue, title: name, value: meter }
    : { hue, title: name, ...meter }
})

/** 數字下面的每一個標籤：屬性與最少留的字數 */
const chips = computed(() => {
  const list = props.tailChips ?? []
  const kept = keptCharsOf(list.map(({ icon, name }) => ({ icon: Boolean(icon), name })))
  return list.map((chip, i) => ({ chip, style: { '--chars': kept[i] ?? 0 } }))
})

/** 數字下面的標籤加起來：標籤的多寡與留的字數 */
const chipsStyle = computed(() => {
  const total = chips.value.reduce((sum, { style }) => sum + style['--chars'], 0)
  return { '--chars': Math.ceil(total * 10) / 10, '--chips': chips.value.length }
})

/** 右邊的每一顆動作 */
const acts = computed(() => [props.act ?? []].flat())

/** 動作的按鈕：有透明按鈕時疊在它上面 */
const actClass = computed(() => !props.still && 'relative z-1')

/**
 * 這一列怎麼按：整列一顆按鈕、裡面一顆撐滿整列的透明按鈕，或不能按。
 * @returns 那一種
 */
function pressOf(): 'hit' | 'row' | 'still' {
  if (props.still) return 'still'
  return props.twist || props.act || props.drag || slots.foot ? 'hit' : 'row'
}

/**
 * 整列的元素與它的屬性：整列是一顆按鈕時，連到站內的是路由的連結，連到站外的是一般的連結，其餘是按鈕；其他的列是一塊。
 * @returns 元素與屬性
 */
function elementOf(): {
  attrs: Record<string, string>
  tag: 'a' | 'button' | 'div' | typeof RouterLink
} {
  if (pressOf() !== 'row') return { attrs: {}, tag: 'div' }
  const { href } = props
  if (!href) return { attrs: { type: 'button' }, tag: 'button' }
  return inSite(href) ? { attrs: { to: href }, tag: RouterLink } : { attrs: { href }, tag: 'a' }
}

/**
 * 第一行有靠右的數字或字。
 * @returns 有的時候是 true
 */
function hasTail(): boolean {
  return Boolean(props.tail || slots.tail)
}

/**
 * 展開的有下層的列，沒有數字下面的字時數字下面寫合計。
 * @returns 要寫合計時是 true
 */
function showsSum(): boolean {
  const { tailChips, tailNote, twist } = props
  return Boolean(twist?.open && hasTail() && !tailNote && !tailChips && !slots.tailNote)
}

/**
 * 有說明與數字下面的那一行。
 * @returns 有的時候是 true
 */
function hasNoteLine(): boolean {
  return Boolean(props.note || props.tailNote || props.tailChips || slots.tailNote || showsSum())
}

/**
 * 整列的 class：左右的欄、對齊、上下的內距、每一種狀態的底與所在的地方給的，每一個屬性只有一個 class。換行的列每一格靠上，只有名稱時上下的內距讓一行的列和一般的列同高。
 * @returns 每一個 class
 */
function rootClasses(): Array<string | false> {
  const { act, drag, ghost, go, over, problem, selected, wrap } = props
  const press = pressOf()
  const end =
    act && go && lead.value ? 'both' : go || ((act || drag) && !slots.foot) ? 'end' : 'none'
  const padding = slots.foot
    ? 'gap-y-line pt-item pb-0'
    : hasNoteLine() || over || problem
      ? 'py-item'
      : wrap
        ? WRAP_PADDING
        : 'py-line'
  return [
    BASE,
    COLUMNS[lead.value ? 'lead' : 'bare'][end],
    wrap ? 'items-start' : 'items-center',
    padding,
    selected ? PICKED : 'bg-transparent',
    press === 'still' ? 'cursor-default' : press === 'hit' ? HIT : PRESS,
    CARD,
    CARD_BACKS[ghost ? 'ghost' : selected ? 'picked' : 'plain'],
    press === 'row' && CARD_PRESS[ghost ? 'ghost' : 'plain'],
    IN_SETTINGS,
    SORTABLE,
    PLACES,
  ]
}

/**
 * 有下面一行、接到下一列時，徽章下面一個往下的箭頭。
 * @returns 要畫箭頭時是 true
 */
function showsDown(): boolean {
  return Boolean(slots.foot && props.down)
}

/** 整列是一顆按鈕時，按了發出 press */
function pressRow(): void {
  if (pressOf() === 'row') emit('press')
}

/** 按了收合的箭頭，發出收合或展開之後的樣子 */
function toggle(): void {
  emit('update:twist', { open: !props.twist?.open })
}
</script>

<template>
  <component
    :is="elementOf().tag"
    v-bind="elementOf().attrs"
    :aria-current="selected ? 'true' : undefined"
    :class="rootClasses()"
    :data-away="away ? '' : undefined"
    :data-branch="twist ? '' : undefined"
    :data-ghost="ghost ? '' : undefined"
    :data-hue="hue"
    data-ui="row"
    :style="depth ? { '--depth': depth } : undefined"
    @click="pressRow"
  >
    <!-- 撐滿整列的透明按鈕：按了打開這一列 -->
    <button
      v-if="pressOf() === 'hit'"
      :aria-label="name"
      :class="HIT_BUTTON"
      data-hit
      type="button"
      @click="emit('press')"
    />
    <!-- 收合的箭頭：收起時轉向右邊 -->
    <button
      v-if="twist"
      :aria-expanded="twist.open"
      :aria-label="twistName"
      :class="TWIST"
      :data-tip="tipOf([twistName])"
      data-twist
      type="button"
      @click="toggle"
    >
      <BaseIcon :class="twistIcon" name="ph:caret-down" size="small" />
    </button>
    <!-- 左邊那一格：徽章、圖示或色點 -->
    <span v-if="lead" :class="[leadClass, dimmed]" data-lead>
      <BaseBadge v-if="badge" v-bind="{ hue, name, ...badge }" />
      <BaseIcon v-else-if="icon" :name="icon" variant="fill" />
      <BaseDot v-else :level="level" />
    </span>
    <!-- 右邊的幾行：上面一行、名稱與數字、長條、說明與數字下面的、問題 -->
    <span :class="[LINES, dimmed]" data-lines>
      <small v-if="over" class="truncate text-note text-dim" data-over>
        <BaseFractions>{{ over }}</BaseFractions>
      </small>
      <span class="flex min-w-0 items-center gap-item" data-line>
        <span :class="nameClass" data-name :data-empty="empty ? '' : undefined">
          <slot name="name">
            <BaseFractions>{{ name }}</BaseFractions>
          </slot>
        </span>
        <span
          v-if="hasTail()"
          class="ms-auto flex-none text-body-strong whitespace-nowrap"
          data-value
        >
          <slot name="tail">
            <BaseFractions>{{ tail }}</BaseFractions>
          </slot>
        </span>
      </span>
      <BaseMeter v-if="meterProps" v-bind="meterProps" />
      <span v-if="hasNoteLine()" class="flex min-w-0 items-center gap-item" data-line>
        <small v-if="note" class="min-w-0 flex-[0_1000_auto] truncate text-note text-dim" data-note>
          <BaseFractions>{{ note }}</BaseFractions>
        </small>
        <small v-if="tailChips" :class="CHIPS" data-minor :style="chipsStyle">
          <BaseChip v-for="({ chip, style }, i) in chips" :key="i" v-bind="chip" :style="style" />
        </small>
        <small v-else-if="$slots.tailNote" :class="CHIPS" data-minor>
          <slot name="tailNote" />
        </small>
        <small v-else-if="tailNote" :class="MINOR" data-minor>
          <BaseFractions>{{ tailNote }}</BaseFractions>
        </small>
        <small v-else-if="showsSum()" :class="MINOR" data-minor data-sum>
          {{ t('parts.sum') }}
        </small>
      </span>
      <small v-if="problem" class="truncate text-note text-critical" data-problem>
        <BaseFractions>{{ problem }}</BaseFractions>
      </small>
    </span>
    <!-- 右邊的動作：放在同一格，照給的順序由左到右 -->
    <span v-if="acts.length" :class="[actClass, 'flex items-center gap-line']" data-acts>
      <BaseButton v-for="(button, i) in acts" :key="i" v-bind="button" @press="emit('act', i)" />
    </span>
    <!-- 拖曳的把手 -->
    <BaseHandle
      v-if="drag"
      :name="drag"
      @drag="emit('drag', $event)"
      @move="emit('move', $event)"
    />
    <!-- 往右的箭頭 -->
    <span v-if="go" :class="GO" data-go>
      <BaseIcon name="ph:caret-right" />
    </span>
    <!-- 下面一行：一格一格的按鈕與輸入框 -->
    <span v-if="$slots.foot" :class="FOOT" data-foot>
      <slot name="foot" />
    </span>
    <!-- 徽章下面往下的箭頭：接到下一列 -->
    <span
      v-if="showsDown()"
      aria-hidden="true"
      class="col-start-1 row-start-2 flex justify-center text-dim"
      data-down
    >
      <BaseIcon name="ph:arrow-down" />
    </span>
  </component>
</template>
