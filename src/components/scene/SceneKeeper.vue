<script setup lang="ts">
/** 島主：物種、穿戴與表情照屬性，沒有物種與穿戴時照畫面的選擇的預設；拍法照引擎的頭像，拍全身時照引擎的全身，邊長由樣式決定 */

import type { SceneThumbProps } from '@/types/parts'
import type { Expression } from '@/types/scene'
import type { ThumbMaker } from '@/types/scene'
import type { KeeperLook } from '@/types/screen'

import { SCREEN } from '@/constants/screen'
import { keeperInput } from '@/scene/assets/characters'
import { THUMB } from '@/scene/settings'

import SceneThumb from './SceneThumb.vue'

/** 屬性 */
const props = withDefaults(
  defineProps<{
    /** 名稱 */
    name: string
    /** 物種與穿戴 */
    look?: KeeperLook
    /** 表情 */
    expression?: Expression
    /** 拍全身，沒有時拍頭像 */
    whole?: boolean
    /** 邊長：樣式的長度 */
    size?: string
  }>(),
  {
    expression: 'smile',
    look: () => ({
      headwear: SCREEN.headwear,
      keeper: SCREEN.keeper,
      outfit: SCREEN.outfit,
      prop: SCREEN.prop,
    }),
    size: 'var(--spacing-portrait)',
    whole: false,
  },
)

/** 引擎的頭像拍法 */
const AVATAR = THUMB.shots.avatar

/** 頭像的拍法：對準的點、視野的半邊長、正對相機與俯仰照引擎的 */
const SHOT: Pick<SceneThumbProps, 'focus' | 'frontal' | 'half' | 'pitch'> = {
  focus: [AVATAR.focus[0], AVATAR.focus[1], AVATAR.focus[2]],
  frontal: AVATAR.frontal,
  half: AVATAR.half,
  pitch: AVATAR.pitch,
}

/** 全身的拍法：外框佔畫面的幾成、正對相機與俯仰照引擎的 */
const WHOLE: Pick<SceneThumbProps, 'fill' | 'frontal' | 'pitch'> = {
  fill: THUMB.shots.figure.fill,
  frontal: THUMB.shots.figure.frontal,
  pitch: THUMB.shots.figure.pitch,
}

/**
 * 做出島主。
 * @param kits 素材
 * @returns 3D 物件
 */
const make: ThumbMaker = (kits) =>
  kits.characters.character(keeperInput(props.look, props.expression))
</script>

<template>
  <SceneThumb
    :key="`${look.keeper}-${look.outfit}-${look.headwear}-${look.prop}-${expression}-${whole}`"
    v-bind="whole ? WHOLE : SHOT"
    :make="make"
    :name="name"
    :size="size"
  />
</template>
