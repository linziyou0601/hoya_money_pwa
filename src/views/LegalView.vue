<script setup lang="ts">
/** 隱私權政策與服務條款：路由帶入是哪一份。內文是一個面板，標題列是那一份的圖示與名稱，下面是修改的日期與開頭，每一段上面一條細分的框線、段的標題是加粗的本文字，內文的每一行是一段字；目錄是另一個面板，每一段一列、名稱換行，按了捲到那一段。並排時目錄在左邊、黏在頂端，放不下時目錄在內文上面；修改的日期與聯絡的信箱代進字裡 */

import { useI18n } from 'vue-i18n'

import BasePanel from '@/components/base/container/BasePanel.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseList from '@/components/base/list/BaseList.vue'
import BaseRow from '@/components/base/list/BaseRow.vue'
import SiteFrame from '@/components/pages/SiteFrame.vue'
import { ISSUES_URL, LEGAL_DOCS, LEGAL_UPDATED } from '@/constants/site'
import { legalDay } from '@/utils/parts/format'
import { fullDay } from '@/utils/widgets/shared'

/** 屬性 */
const props = defineProps<{
  /** 哪一份：隱私權政策或服務條款 */
  doc: keyof typeof LEGAL_DOCS
}>()

/** 代進每一段的值：修改的日期照原文的寫法，中文用年月日、英文用長日期，與聯絡的地方 */
const PARAMS = { ...legalDay(LEGAL_UPDATED), issues: ISSUES_URL }

/** 目錄與內文：一段寬過文件的寬時並排，左欄是提示最寬的寬 */
const COLUMNS = 'grid items-start gap-panel @doc:grid-cols-[var(--container-tip)_minmax(0,1fr)]'

/** 一段：上面一條細分的框線，標題與每一行的字，捲到時上緣停在頁首下面 */
const SECTION = 'grid scroll-mt-header gap-item border-t border-line-soft pt-section'

/** 語系 */
const { t } = useI18n()

/**
 * 一段的內文的每一行。
 * @param key 段的鍵
 * @returns 每一行
 */
function linesOf(key: string): string[] {
  return t(`legal.${props.doc}.sections.${key}.text`, PARAMS).split('\n')
}
</script>

<template>
  <SiteFrame>
    <!-- 目錄與內文：放不下時目錄在上面 -->
    <div class="@container site-width py-gutter">
      <div :class="COLUMNS">
        <!-- 內文：一個面板，標題列是圖示與名稱 -->
        <BasePanel
          class="@doc:col-start-2 @doc:row-start-1"
          :icon="LEGAL_DOCS[doc].icon"
          :name="t(`legal.${doc}.title`)"
          name-as="h1"
        >
          <!-- 修改的日期與開頭 -->
          <div class="grid gap-item">
            <BaseText size="note" tone="faint">
              {{ t('site.updated', { date: fullDay(LEGAL_UPDATED) }) }}
            </BaseText>
            <BaseText as="p" tone="dim">{{ t(`legal.${doc}.intro`) }}</BaseText>
          </div>
          <!-- 每一段：細分的框線、標題與每一行的字 -->
          <section
            v-for="key in LEGAL_DOCS[doc].sections"
            :id="key"
            :key="key"
            :class="SECTION"
            :data-key="key"
          >
            <BaseText as="h2" strong>{{ t(`legal.${doc}.sections.${key}.title`) }}</BaseText>
            <BaseText v-for="(line, i) in linesOf(key)" :key="i" as="p" tone="dim">
              {{ line }}
            </BaseText>
          </section>
        </BasePanel>
        <!-- 目錄：每一段一列，按了捲到那一段，並排時在左邊、黏在頂端 -->
        <BasePanel
          class="row-start-1 @doc:sticky @doc:top-header @doc:col-start-1"
          icon="ph:list"
          :name="t('site.toc')"
          role="navigation"
        >
          <BaseList>
            <BaseRow
              v-for="key in LEGAL_DOCS[doc].sections"
              :key="key"
              :href="`#${key}`"
              :name="t(`legal.${doc}.sections.${key}.title`)"
              wrap
            />
          </BaseList>
        </BasePanel>
      </div>
    </div>
  </SiteFrame>
</template>
