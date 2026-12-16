<script setup lang="ts">
/** 一頁的框：頁面的純函式交出的一頁照螢幕放進框裡。最上層的頁面是捲動的面板，標題列右邊是切換與動作，可以關閉時最右邊多一顆關閉；往下一層的頁面與表單在手機上是整頁、在平板與桌機上是視窗，要人確認的那幾頁一律是視窗。整頁的表單標題列只放主要的那一顆，往下一層的頁面的動作都在標題列；視窗裡往下一層的頁面的動作在標題列；其餘的動作寫名稱排在最下面。最外面標上這一頁的鍵，彈出的一層放在框的最後、疊在最上面，對著那一段，錨點的名字只標在正在對著的那一段，點幕或按完成發出它的事件 */

import { computed, ref, useId, useTemplateRef, watchPostEffect } from 'vue'
import { useI18n } from 'vue-i18n'

import type { AppEvent } from '@/types/app'
import type { ActionProps, PageView, ShellOptions } from '@/types/page'

import BaseDialog from '@/components/base/container/BaseDialog.vue'
import BasePage from '@/components/base/container/BasePage.vue'
import BasePanel from '@/components/base/container/BasePanel.vue'
import BasePop from '@/components/base/container/BasePop.vue'
import BaseTitlebar from '@/components/base/navigation/BaseTitlebar.vue'
import ActionButton from '@/components/blocks/ActionButton.vue'
import PageContent from '@/components/blocks/PageContent.vue'
import TheBook from '@/components/blocks/TheBook.vue'
import ChoiceSwitch from '@/components/fields/ChoiceSwitch.vue'
import { frameOf } from '@/utils/blocks/shell'

/** 屬性 */
const props = defineProps<
  {
    /** 這一頁 */
    page: PageView
  } & ShellOptions
>()

/** 事件 */
const emit = defineEmits<{
  /** 送出這一頁的事件 */
  send: [event: AppEvent]
}>()

/** 語系 */
const { t } = useI18n()

/** 這一個框的識別：彈出的一層送進框裡、對著那一段的錨點都用它 */
const id = useId()

/** 框的根：彈出的一層對著的那一段在它裡面找 */
const frame = useTemplateRef('frame')

/** 彈出的一層找到了它對著的那一段 */
const anchored = ref(false)

/** 錨點的名字 */
const anchorName = computed(() => `--pop-${id}`)

/** 放進哪一種框 */
const kind = computed(() => frameOf(props.page, props.desk))

/** 按了開頭的返回或關閉送出的事件 */
const leadEvent = computed((): AppEvent | undefined =>
  props.page.lead ? { type: props.page.lead } : undefined,
)

/** 標題列的動作與最下面一排的動作 */
const split = computed(() => {
  const { actions, lead } = props.page
  const bar =
    kind.value === 'dialog'
      ? lead === 'back'
        ? actions
        : []
      : lead === 'close'
        ? actions.filter((a) => a.kind === 'primary')
        : actions
  return { bar, foot: actions.filter((a) => !bar.includes(a)) }
})

/** 面板最右邊的關閉 */
const closer = computed((): ActionProps => ({
  icon: 'ph:x',
  iconOnly: true,
  key: 'close',
  kind: 'ghost',
  name: t('common.close'),
  on: { press: { type: 'close' } },
  shortcut: 'Esc',
}))

/** 有釘住的段 */
const pinned = computed(() => props.page.body.some((s) => s.pin === true))

/** 彈出的一層：平板與桌機上有數字鍵盤的那一層是由下面出來的視窗，不對著那一段 */
const pop = computed(() => {
  const p = props.page.pop
  if (!p) return undefined
  const desk = Boolean(props.desk || props.page.dialog)
  const dock = desk && p.body.some((s) => s.ui === 'keypad')
  return { ...p, desk, dock }
})

/**
 * 送出一個事件。
 * @param event 事件
 */
function send(event: AppEvent | undefined): void {
  if (event) emit('send', event)
}

// 彈出的一層對著的那一段：那一段標上錨點的名字，換了一段或收起時清掉，框裡只有正在對著的那一段帶著它；找不到時彈出的一層不對著任何一段
watchPostEffect((onCleanup) => {
  const el: unknown = frame.value?.$el
  const key = pop.value && !pop.value.dock ? pop.value.anchor : undefined
  const at =
    el instanceof HTMLElement && key !== undefined
      ? el.querySelector(`[data-key="${CSS.escape(key)}"]`)
      : null
  anchored.value = at instanceof HTMLElement
  if (!(at instanceof HTMLElement)) return
  at.style.setProperty('anchor-name', anchorName.value)
  onCleanup(() => at.style.removeProperty('anchor-name'))
})
</script>

<template>
  <!-- 最上層的頁面：捲動的面板 -->
  <BasePanel
    v-if="kind === 'panel'"
    ref="frame"
    :data-frame="id"
    :data-page="page.key"
    :edge="edge"
    :icon="page.icon"
    :name="page.name"
    scroll
  >
    <!-- 標題列右邊：切換、動作與關閉 -->
    <template #actions>
      <ChoiceSwitch
        v-if="page.pick"
        drop
        :name="page.pick.name"
        :options="page.pick.options"
        @send="send"
      />
      <ActionButton
        v-for="action in split.bar"
        :key="action.key ?? action.name"
        :action="action"
        @send="send"
      />
      <ActionButton v-if="close" :action="closer" @send="send" />
    </template>
    <!-- 釘住的幾段 -->
    <template v-if="pinned" #head>
      <PageContent :content="page" part="pinned" @send="send" />
    </template>
    <!-- 每一段 -->
    <PageContent :content="page" @send="send" />
  </BasePanel>
  <!-- 視窗：標題列的動作與最下面一排 -->
  <BaseDialog
    v-else-if="kind === 'dialog'"
    ref="frame"
    :data-frame="id"
    :data-page="page.key"
    :icon="page.icon"
    :name="page.name"
    @close="send(leadEvent)"
  >
    <!-- 標題列的動作 -->
    <template #tools>
      <ActionButton
        v-for="action in split.bar"
        :key="action.key ?? action.name"
        :action="action"
        ghost
        @send="send"
      />
    </template>
    <!-- 釘住的幾段 -->
    <template v-if="pinned" #head>
      <PageContent :content="page" part="pinned" @send="send" />
    </template>
    <!-- 最下面一排：寫名稱 -->
    <template v-if="split.foot.length" #actions>
      <ActionButton
        v-for="action in split.foot"
        :key="action.key ?? action.name"
        :action="action"
        named
        @send="send"
      />
    </template>
    <!-- 每一段 -->
    <PageContent :content="page" @send="send" />
  </BaseDialog>
  <!-- 書：撐滿畫面，平板與桌機上左邊是目錄、右邊是這一頁 -->
  <TheBook
    v-else-if="kind === 'book' && page.book"
    ref="frame"
    :data-frame="id"
    :data-page="page.key"
    :desk="desk"
    :page="{ ...page, book: page.book }"
    @send="send"
  />
  <!-- 整頁：標題列、最下面一排 -->
  <BasePage v-else ref="frame" :data-frame="id" :data-page="page.key" :name="page.name">
    <!-- 標題列：開頭與動作 -->
    <template #bar>
      <BaseTitlebar :lead="page.lead" :name="page.name" @lead="send(leadEvent)">
        <template #actions>
          <ActionButton
            v-for="action in split.bar"
            :key="action.key ?? action.name"
            :action="action"
            ghost
            @send="send"
          />
        </template>
      </BaseTitlebar>
    </template>
    <!-- 釘住的幾段 -->
    <template v-if="pinned" #head>
      <PageContent :content="page" part="pinned" @send="send" />
    </template>
    <!-- 最下面一排：寫名稱 -->
    <template v-if="split.foot.length" #actions>
      <ActionButton
        v-for="action in split.foot"
        :key="action.key ?? action.name"
        :action="action"
        named
        @send="send"
      />
    </template>
    <!-- 每一段 -->
    <PageContent :content="page" @send="send" />
  </BasePage>
  <!-- 彈出的一層：送進框的最後，疊在最上面 -->
  <Teleport v-if="pop" defer :to="`[data-frame='${id}']`">
    <BasePop
      :anchor="anchored ? anchorName : undefined"
      :bare="pop.bare && !pop.dock"
      :desk="pop.desk"
      :dock="pop.dock"
      :end="pop.align === 'end'"
      :name="pop.name"
      @dismiss="send(pop.dismiss)"
    >
      <PageContent :content="page" part="pop" @send="send" />
    </BasePop>
  </Teleport>
</template>
