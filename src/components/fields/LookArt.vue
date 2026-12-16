<script setup lang="ts">
/** 一個選項的樣子：設定裡選了之後的樣子，照種類用零件畫，用這一本帳真的數字。建築與島主是場景拍的縮圖，島主的穿戴拍全身；表面是那一種表面的一塊面板，名稱在數字上面；增減、買賣與收支照那一種顏色畫；一排標籤、進度環與長條各帶一句弱化的說明。色與表面的樣子標著那一種選擇，不管畫面現在選的是哪一種都畫得出來 */

import type { Group } from 'three'

import { computed } from 'vue'

import type { AssetKits, ThumbMaker } from '@/types/scene'
import type { StyleKey } from '@/types/screen'
import type { LookArt } from '@/types/widgets'

import BaseProgress from '@/components/base/chart/BaseProgress.vue'
import BasePanel from '@/components/base/container/BasePanel.vue'
import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseMeter from '@/components/base/label/BaseMeter.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import SceneKeeper from '@/components/scene/SceneKeeper.vue'
import SceneThumb from '@/components/scene/SceneThumb.vue'

/** 屬性 */
const props = defineProps<{
  /** 樣子 */
  art: LookArt
  /** 放大的 */
  large?: boolean
}>()

/** 一塊：裡面的幾樣排成一列、置中、放不下時換行 */
const BOX = 'flex min-w-0 flex-wrap items-center justify-center gap-x-item gap-y-line'

/** 長條的一塊：一欄、撐滿 */
const STACK = 'grid min-w-0 grid-cols-[minmax(0,1fr)] justify-items-stretch gap-x-item gap-y-line'

/** 表面的那一塊面板：上下一個項目、左右一段的內距，名稱在數字上面、靠左 */
const SURFACE =
  '[[data-art]>&]:justify-items-start [[data-art]>&]:gap-hair [[data-art]>&]:px-section [[data-art]>&]:py-item'

/** 縮圖的邊長：放大的是放大的成就卡的徽章那麼大 */
const size = computed(() =>
  props.large ? 'var(--spacing-prize-large)' : 'calc(var(--spacing) * 14)',
)

/**
 * 一種風格的建築：第一座島的銀行，最小的規模。
 * @param style 風格
 * @returns 做出 3D 物件的函式
 */
function buildingOf(style: StyleKey): ThumbMaker {
  return (k: AssetKits): Group =>
    k.buildings.building({
      accent: k.palette.LANDS[0] ?? k.palette.PAPER,
      family: 'bank',
      style,
      tier: 1,
    })
}
</script>

<template>
  <!-- 島主：場景拍的頭像，穿戴拍全身 -->
  <SceneKeeper
    v-if="art.kind === 'keeper'"
    :look="art.value"
    :name="art.name"
    :size="size"
    :whole="art.whole"
  />
  <!-- 建築：那一種風格的縮圖 -->
  <SceneThumb
    v-else-if="art.kind === 'building'"
    :make="buildingOf(art.value)"
    :name="art.value"
    :size="size"
  />
  <!-- 表面：那一種表面的一塊面板 -->
  <div v-else-if="art.kind === 'surface'" :class="BOX" data-art="surface" :data-surface="art.value">
    <!-- 一塊面板：名稱與數字 -->
    <BasePanel :class="SURFACE">
      <!-- 名稱 -->
      <BaseText size="note" tone="dim">{{ art.name }}</BaseText>
      <!-- 數字 -->
      <BaseAmount v-bind="{ ...art.amount, size: large ? 'large' : art.amount.size }" />
    </BasePanel>
  </div>
  <!-- 增減與收支：照那一種顏色畫的數字 -->
  <div
    v-else-if="art.kind === 'rise' || art.kind === 'flow'"
    :class="BOX"
    :data-art="art.kind"
    :data-flow="art.kind === 'flow' ? art.value : undefined"
    :data-rise="art.kind === 'rise' ? art.value : undefined"
  >
    <!-- 一個數字 -->
    <BaseAmount v-for="(amount, i) in art.amounts" :key="i" v-bind="amount" />
  </div>
  <!-- 買賣：照那一種顏色畫的買進與賣出 -->
  <div v-else-if="art.kind === 'trade'" :class="BOX" data-art="trade" :data-trade="art.value">
    <!-- 買進 -->
    <BaseChip :name="$t('widgets.look.buy')" trade="buy" />
    <!-- 賣出 -->
    <BaseChip :name="$t('widgets.look.sell')" trade="sell" />
  </div>
  <!-- 一排標籤與說明：第一個以外是中性的顏色 -->
  <div v-else-if="art.kind === 'chips'" :class="BOX" data-art="chips">
    <!-- 一個標籤 -->
    <BaseChip
      v-for="(name, i) in art.names"
      :key="i"
      :hue="art.first && i > 0 ? 'ink' : undefined"
      :name="name"
    />
    <!-- 說明 -->
    <BaseText v-if="art.note" size="note" tone="dim">{{ art.note }}</BaseText>
  </div>
  <!-- 一個大的數字 -->
  <div v-else-if="art.kind === 'amount'" :class="BOX" data-art="amount">
    <!-- 數字 -->
    <BaseAmount v-bind="{ ...art.amount, size: 'large' }" />
  </div>
  <!-- 進度環與說明 -->
  <div v-else-if="art.kind === 'progress'" :class="BOX" data-art="progress">
    <!-- 進度環 -->
    <BaseProgress name="" :value="art.value" />
    <!-- 說明 -->
    <BaseText size="note" tone="dim">{{ art.name }}</BaseText>
  </div>
  <!-- 長條與說明 -->
  <div v-else :class="STACK" data-art="meter">
    <!-- 長條 -->
    <BaseMeter :title="art.note" :value="art.value" />
    <!-- 說明 -->
    <BaseText size="note" tone="dim">{{ art.note }}</BaseText>
  </div>
</template>
