<script setup lang="ts">
/** 網站的名稱：圖示與標題字級的名稱，連回主頁；只有圖示時名稱寫在提示。頁首與頁尾共用 */

import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import BaseText from '@/components/base/label/BaseText.vue'
import { SITE_PATHS } from '@/constants/site'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
defineProps<{
  /** 只有圖示 */
  iconOnly?: boolean
}>()

/** 連結：圖示與名稱並排、不縮、不換行，字沒有底線，焦點框畫在外面 */
const LINK =
  'flex shrink-0 items-center gap-line rounded-control whitespace-nowrap text-text no-underline focus-visible:focus-ring'

/** 語系 */
const { t } = useI18n()
</script>

<template>
  <RouterLink
    :aria-label="iconOnly ? t('site.name') : undefined"
    :class="LINK"
    :data-tip="iconOnly ? tipOf([t('site.name')]) : undefined"
    :to="SITE_PATHS.home"
  >
    <!-- 圖示 -->
    <img alt="" class="size-control" src="/icons/icon.svg" />
    <!-- 名稱 -->
    <BaseText v-if="!iconOnly" size="title">{{ t('site.name') }}</BaseText>
  </RouterLink>
</template>
