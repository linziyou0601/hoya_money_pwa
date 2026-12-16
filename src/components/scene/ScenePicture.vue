<script setup lang="ts">
/** 場景的圖：一個世界拍成一張不會動的圖，比例照寬與高，圓角和面板相同，島上的名稱疊在圖上；還沒畫好與畫不出來時中間寫一句話，撐滿的圖沒有比例與圓角，填滿所在的地方 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { ScenePictureProps } from '@/types/parts'

import { labelClassOf, usePicture } from '@/composables/useThumb'

/** 屬性 */
const props = withDefaults(defineProps<ScenePictureProps>(), { height: 240, width: 320 })

/** 語系 */
const { t } = useI18n()

/** 場景的一塊 */
const figure = useTemplateRef('figure')

/** 圖 */
const image = useTemplateRef('image')

/** 輪到這一張時拍，拍好之後換上圖與島上的名稱 */
const { picture, state } = usePicture(figure, image, () => props)

/** 外框：撐滿時填滿所在的地方，其餘比例照寬與高、圓角和面板相同 */
const frame = computed(() =>
  props.fill
    ? { class: 'h-full rounded-none', style: {} }
    : {
        class: 'aspect-(--ratio) rounded-panel',
        style: { '--ratio': `${props.width} / ${props.height}` },
      },
)
</script>

<template>
  <figure
    ref="figure"
    :aria-label="name ?? t('parts.stage.island')"
    :class="['relative grid w-full overflow-hidden bg-fill', frame.class]"
    :data-fill="fill ? '' : undefined"
    :data-state="state"
    data-ui="stage"
    role="img"
    :style="frame.style"
  >
    <!-- 拍好的圖 -->
    <img
      ref="image"
      alt=""
      :class="['block size-full [grid-area:1/1]', state !== 'ready' && 'invisible']"
      :height="fill ? undefined : height"
      :src="picture?.url"
      :width="fill ? undefined : width"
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
    <!-- 島上的名稱：疊在畫面上，手勢穿過它 -->
    <svg
      v-if="picture"
      aria-hidden="true"
      :class="[
        'pointer-events-none size-full overflow-visible [grid-area:1/1]',
        state !== 'ready' && 'invisible',
      ]"
      data-over
      :viewBox="`0 0 ${picture.width} ${picture.height}`"
    >
      <text
        v-for="(label, i) in picture.labels"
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
