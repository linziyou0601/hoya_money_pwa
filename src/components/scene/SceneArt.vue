<script setup lang="ts">
/** 島上一樣東西的樣子：建築、吊車、船、旗、燈塔或奇蹟，照它在島上的那一種；建築的類型照島的順序輪流，和島上的相同；奇蹟拍正面、略為俯看 */

import { computed } from 'vue'

import type { Badge } from '@/types/ledger'
import type { Badge3dInput, ThumbMaker } from '@/types/scene'
import type { DetailArt } from '@/types/widgets'

import { lighthouse3d, wonder3d } from '@/scene/assets/extras'
import { BUILDING_FAMILIES, FLAG_TONES } from '@/scene/batch'
import { lookOf } from '@/utils/widgets/shared'

import SceneThumb from './SceneThumb.vue'

/** 屬性 */
const props = defineProps<{
  /** 那一樣東西 */
  art: DetailArt
  /** 名稱 */
  name: string
  /** 邊長：樣式的長度 */
  size?: string
  /** 修掉透明的邊 */
  trim?: boolean
}>()

/** 建築風格 */
const STYLE = 'neoclassical'

/** 做出它在島上的樣子 */
const make = computed((): ThumbMaker => {
  const { art } = props
  switch (art.kind) {
    case 'building':
      return (k) =>
        k.buildings.building({
          accent: k.palette.LANDS[art.island % k.palette.LANDS.length] ?? k.palette.PAPER,
          family: BUILDING_FAMILIES[art.island % BUILDING_FAMILIES.length] ?? BUILDING_FAMILIES[0],
          style: STYLE,
          tier: art.tier,
        })
    case 'crane':
      return (k) =>
        k.harbor.crane({ cargo: k.palette.tone('--color-loan-1'), cleared: art.cleared })
    case 'boat':
      return (k) => {
        const boat = k.harbor.boat({
          hull: k.palette.tone(art.flow === 'inflow' ? '--color-inbound' : '--color-outbound'),
          style: STYLE,
          tier: art.tier,
          tones: k.buildings.otherTonesOf(STYLE),
        })
        return boat.children[0] ?? boat
      }
    case 'flag':
      return (k) => k.harbor.flag({ cloth: k.palette.tone(FLAG_TONES[art.state]) })
    case 'lighthouse':
      return (k) =>
        lighthouse3d(k, { floors: art.floors, light: art.light, room: art.room, style: STYLE })
    default:
      return (k, iconOf) =>
        wonder3d(k, { badge: art.badge ? badgeOf(art.badge) : undefined, name: art.name }, iconOf)
  }
})

/** 奇蹟拍正面、略為俯看，其餘照舞台 */
const shot = computed(() => (props.art.kind === 'wonder' ? { frontal: true, pitch: 0.2 } : {}))

/**
 * 存下來的徽章換成 3D 的徽章收的資料。
 * @param badge 存下來的徽章
 * @returns 徽章的屬性與主色
 */
function badgeOf(badge: Badge): Badge3dInput {
  const { badge: look, hue } = lookOf(badge)
  return { ...look, hue }
}
</script>

<template>
  <SceneThumb
    :key="JSON.stringify(art)"
    v-bind="shot"
    :make="make"
    :name="name"
    :size="size"
    :trim="trim"
  />
</template>
