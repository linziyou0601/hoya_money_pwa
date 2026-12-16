<script setup lang="ts">
/** 網站的框：主頁、隱私權政策與服務條款共用，整個網站浮在同一片海上，海面的光慢慢移動。最上面是黏在頂端的毛玻璃膠囊，和應用程式的導覽同一種，後面一整條由上往下淡出的底，捲上去的內容在它下面淡掉：左邊是網站的名稱，右邊依序是功能、隱私權政策與服務條款的連結與語言的下拉選單，都是應用程式標題列的透明按鈕，最後是開始使用；手機上頁首每一樣只畫圖示，平板上這幾個連結只畫圖示，名稱寫在提示。中間是這一頁的內容，每一段自己撐滿與置中；最下面是浮在海上的面板，名稱與一句話，產品與條款各是一段清單，與版權和開源的一行。頁首與頁尾的內容最寬是網站的寬；只有圖示的按鈕在滑過、長按與鍵盤的焦點停在上面時出現提示，圖按住 Ctrl 滾動或捏合時縮放、按住拖曳時平移 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import type { IconId } from '@/types/parts'

import BasePanel from '@/components/base/container/BasePanel.vue'
import BaseShade from '@/components/base/container/BaseShade.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseGroup from '@/components/base/list/BaseGroup.vue'
import BaseHeading from '@/components/base/list/BaseHeading.vue'
import BaseList from '@/components/base/list/BaseList.vue'
import BaseRow from '@/components/base/list/BaseRow.vue'
import BaseSelect from '@/components/base/menu/BaseSelect.vue'
import BaseTip from '@/components/base/menu/BaseTip.vue'
import { useScreenSize } from '@/composables/useScreenSize'
import { useTips } from '@/composables/useTips'
import { useZoom } from '@/composables/useZoom'
import { COPYRIGHT_YEAR, LEGAL_DOCS, SITE_PATHS, SITE_START } from '@/constants/site'
import { LANGUAGE_NAMES, LOCALES, pickLocale } from '@/locales'
import { namesOf } from '@/services/appConfig'
import { saveLocale } from '@/services/localeChoice'
import { useAppStore } from '@/stores/app'

import SiteBrand from './SiteBrand.vue'

// 插槽
defineSlots<{
  /** 這一頁的內容 */
  default?: () => unknown
}>()

/** 網站的每一個連結：圖示與連到的地方，名稱是語系的 site 底下同名的鍵；條款的圖示照每一份條款，開始使用照開始使用的按鈕 */
const LINKS = {
  features: { href: SITE_PATHS.features, icon: 'ph:sparkle' },
  privacy: { href: SITE_PATHS.privacy, icon: LEGAL_DOCS.privacy.icon },
  start: { href: SITE_START.href, icon: SITE_START.icon },
  terms: { href: SITE_PATHS.terms, icon: LEGAL_DOCS.terms.icon },
} as const satisfies Record<string, { href: string; icon: IconId }>

/** 頁首中間的連結 */
const NAV = ['features', 'privacy', 'terms'] as const

/** 頁尾的連結的每一欄：小標的鍵與每一個連結 */
const COLUMNS = [
  { key: 'product', links: ['start', 'features'] },
  { key: 'legalTitle', links: ['privacy', 'terms'] },
] as const

/** 整頁：上中下三列，後面一片海 */
const FRAME =
  'relative isolate box-border grid min-h-dvh grid-rows-[auto_minmax(0,1fr)_auto] text-body text-text'

/** 海：固定在畫面後面，海面的光慢慢移動 */
const SEA = 'fixed inset-0 -z-1 site-sea animate-tide'

/** 頁首的膠囊：面板的材質與框線、兩端全圓，和應用程式的導覽同一種，高是按鈕的高加上下各一行，左右的內距相同；名稱在左、其餘靠右 */
const PILL = 'flex items-center gap-item rounded-pill border panel-material px-section py-line'

/** 頁尾的連結的每一欄：往外推一個項目的間距，小標的字對齊這一欄的左緣，和面板裡的一段相同 */
const COLUMN = 'content-start -mx-item'

/** 語系 */
const { locale, t } = useI18n()

/** 應用程式的狀態：讀好之後畫面的選擇由它存 */
const app = useAppStore()

/** 目前的路徑：標出目前的那一頁 */
const route = useRoute()

/** 螢幕的種類：手機上頁首只畫圖示，平板上中間的連結只畫圖示 */
const size = useScreenSize()

/** 整頁的那一層 */
const frame = useTemplateRef<HTMLElement>('frame')

/** 提示框要寫的每一行：整頁的只有圖示的按鈕共用一個 */
const tips = useTips(frame)

// 圖的縮放與平移：整頁在根上聽
useZoom(frame)

/** 現在的語言 */
const current = computed(() => pickLocale([locale.value]))

/** 語言的每一個選項：名稱，現在的那一個標出來 */
const languages = computed(() =>
  LOCALES.map((l) => ({ current: l === current.value, name: t(LANGUAGE_NAMES[l]) })),
)

/**
 * 換一種語言：應用程式的狀態讀好時送應用程式的畫面的選擇，設定裡照語系寫的名稱一起換，之後打開都用它；還沒讀好時本裝置存過帳本才寫進那一筆的畫面的選擇，沒有存過時只換這一次。
 * @param index 選了第幾個
 */
function pickLanguage(index: number): void {
  const next = LOCALES[index]
  if (!next) return
  locale.value = next
  if (!app.state) {
    void saveLocale(next).catch(() => undefined)
    return
  }
  void app.send({ key: 'locale', type: 'screen', value: next }, 'main')
  app.localize(namesOf())
}
</script>

<template>
  <div ref="frame" :class="FRAME" data-surface="glass" data-ui="site">
    <!-- 海 -->
    <div aria-hidden="true" :class="SEA" />
    <!-- 最上面：黏在頂端，後面一層漸淡的底，裡面是毛玻璃的膠囊 -->
    <header class="sticky top-0 z-1 pt-item">
      <!-- 頁首後面的底：撐滿畫面的寬，由畫面頂端撐滿到膠囊的下緣，再往下淡出一個面板的內距，捲上去的內容在它下面淡掉 -->
      <BaseShade
        class="absolute inset-x-0 top-0 -z-1 h-[calc(100%+var(--spacing-panel))]"
        edge="top"
      />
      <!-- 毛玻璃的膠囊：最寬是網站的寬 -->
      <div class="site-width">
        <div :class="PILL">
          <!-- 網站的名稱：連回主頁 -->
          <SiteBrand class="me-auto" :icon-only="size === 'phone'" />
          <!-- 功能、隱私權政策與服務條款：應用程式標題列的透明按鈕 -->
          <nav :aria-label="t('site.nav')" class="flex shrink-0 items-center gap-line">
            <BaseButton
              v-for="key in NAV"
              :key="key"
              :href="LINKS[key].href"
              :icon="LINKS[key].icon"
              :icon-only="size !== 'desk'"
              kind="ghost"
              :name="t(`site.${key}`)"
              :pressed="LINKS[key].href === route.path"
            />
          </nav>
          <!-- 語言：只有圖示的透明下拉選單，和旁邊的連結同一種 -->
          <BaseSelect
            class="shrink-0"
            icon="ph:translate"
            :items="languages"
            kind="ghost"
            :name="t('site.language')"
            :value="t(LANGUAGE_NAMES[current])"
            @pick="pickLanguage"
          />
          <!-- 開始使用：打開應用程式 -->
          <BaseButton
            v-bind="SITE_START"
            class="shrink-0"
            :icon-only="size === 'phone'"
            :name="t('site.start')"
          />
        </div>
      </div>
    </header>
    <!-- 這一頁的內容 -->
    <main>
      <slot />
    </main>
    <!-- 最下面：浮在海上的面板，名稱與一句話、每一段清單，版權與開源 -->
    <footer class="site-width pb-panel">
      <BasePanel class="@container">
        <div class="grid gap-gutter @doc:grid-cols-[minmax(0,1fr)_repeat(3,max-content)]">
          <!-- 名稱與一句話 -->
          <div class="grid content-start gap-item">
            <SiteBrand class="justify-self-start" />
            <BaseText as="p" size="note" tone="dim">{{ t('site.tagline') }}</BaseText>
          </div>
          <!-- 產品與條款：小標與連結的清單 -->
          <BaseGroup
            v-for="column in COLUMNS"
            :key="column.key"
            :aria-label="t(`site.${column.key}`)"
            :class="COLUMN"
            role="navigation"
          >
            <BaseHeading :name="t(`site.${column.key}`)" />
            <BaseList>
              <BaseRow
                v-for="key in column.links"
                :key="key"
                :href="LINKS[key].href"
                :icon="LINKS[key].icon"
                :name="t(`site.${key}`)"
              />
            </BaseList>
          </BaseGroup>
        </div>
        <!-- 版權與開源：上面一條細分的框線 -->
        <div class="flex flex-wrap justify-between gap-item border-t border-line-soft pt-section">
          <BaseText size="note" tone="faint">{{ t('site.copyright', { year: COPYRIGHT_YEAR }) }}</BaseText>
          <BaseText size="note" tone="faint">{{ t('site.openSource') }}</BaseText>
        </div>
      </BasePanel>
    </footer>
    <!-- 提示框：浮著，平常收起 -->
    <BaseTip float :lines="tips" />
  </div>
</template>
