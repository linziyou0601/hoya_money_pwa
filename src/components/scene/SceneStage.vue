<script setup lang="ts">
/** 可以操作的舞台：場景在畫面上的一塊，拖曳平移、按住 Shift 拖曳旋轉、滾輪縮放，觸控時兩指張開與捏合縮放、繞著轉旋轉、一起上下拖曳換俯仰，點兩下回到原來的視角，選取的一片地照選項，每一次移動之後重拍一張；比例是四比三，圓角和面板相同，島上的名稱疊在畫面上；還沒畫好與畫不出來時中間寫一句話，撐滿的舞台沒有比例與圓角 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { SceneStageProps } from '@/types/parts'
import type { PickKind } from '@/types/scene'
import type { SkyName } from '@/types/screen'

import { useStage } from '@/composables/useStage'
import { labelClassOf } from '@/composables/useThumb'

/** 屬性 */
const props = defineProps<SceneStageProps>()

/** 事件：視角改變、點到一個物件的種類與識別、主要的時刻換了 */
const emit = defineEmits<{
  view: []
  pick: [kind: PickKind, id: string | number]
  phase: [phase: SkyName]
}>()

/** 語系 */
const { t } = useI18n()

/** 場景的一塊 */
const figure = useTemplateRef('figure')

/** 畫布 */
const canvas = useTemplateRef('canvas')

/** 舞台：有了世界時建好、畫一批，舞台的事件交出去 */
const { labels, size, state } = useStage(
  figure,
  canvas,
  () => props,
  (...event) => {
    if (event[0] === 'view') emit('view')
    else if (event[0] === 'pick') emit('pick', event[1], event[2])
    else emit('phase', event[1])
  },
)

/** 外框：撐滿時填滿所在的地方，其餘四比三、圓角和面板相同 */
const frame = computed(() => (props.fill ? 'h-full rounded-none' : 'aspect-4/3 rounded-panel'))
</script>

<template>
  <figure
    ref="figure"
    :aria-label="name ?? t('parts.stage.island')"
    :class="['relative grid w-full overflow-hidden bg-fill', frame]"
    :data-fill="fill ? '' : undefined"
    :data-state="state"
    data-ui="stage"
    role="img"
  >
    <!-- 舞台的畫布 -->
    <canvas
      ref="canvas"
      :class="[
        'block size-full cursor-grab touch-none [grid-area:1/1] active:cursor-grabbing',
        state !== 'ready' && 'invisible',
      ]"
    />
    <!-- 還沒畫好與畫不出來時中間的一句話 -->
    <p
      :class="[
        'place-self-center p-panel text-center text-note text-dim [grid-area:1/1]',
        state === 'ready' && 'hidden',
      ]"
    >
      {{ state === 'failed' ? t('parts.stage.failed') : t('parts.stage.loading') }}
    </p>
    <!-- 島上的名稱：疊在畫面上，手勢穿過它到畫布 -->
    <svg
      v-if="size.width"
      aria-hidden="true"
      :class="[
        'pointer-events-none size-full overflow-visible [grid-area:1/1]',
        state !== 'ready' && 'invisible',
      ]"
      data-over
      :viewBox="`0 0 ${size.width} ${size.height}`"
    >
      <text
        v-for="(label, i) in labels"
        :key="i"
        :class="labelClassOf(label.kind)"
        :data-label="label.kind"
        :x="label.x"
        :y="label.y"
      >
        <tspan v-text="label.text" />
        <tspan
          v-if="label.sub"
          :class="labelClassOf('sub')"
          :dy="label.gap"
          :x="label.x"
          v-text="label.sub"
        />
      </text>
    </svg>
  </figure>
</template>
