<script setup lang="ts">
/** 主頁：網站的框裡由上到下是主視覺、展示、承諾與最後的開始使用。主視覺左邊是標語、大標題、介紹、開始使用與看看怎麼用，右邊是例子帳本的島嶼，浮著島主與淨值的面板；展示每一列是說明與一個畫面，說明的每一點是打勾的一列，畫面用例子帳本畫出應用程式真的頁面、不能操作，一欄時停在那一頁要看得到的地方，放得下時左右交錯、比例相同；承諾是並排的面板；徽章的圖示照應用程式的那一頁。捲進畫面的列與面板浮上來，畫面微微轉向、游標移上去轉正；打開時每一塊依序淡入，浮著的島主與面板慢慢上下飄。看看怎麼用捲到展示 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import type { RouteKey } from '@/types/app'
import type { PageView } from '@/types/page'
import type { IconId } from '@/types/parts'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import BasePanel from '@/components/base/container/BasePanel.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseList from '@/components/base/list/BaseList.vue'
import BaseRow from '@/components/base/list/BaseRow.vue'
import KeeperPortrait from '@/components/cards/KeeperPortrait.vue'
import ResourceTiles from '@/components/cards/ResourceTiles.vue'
import PageFrame from '@/components/pages/PageFrame.vue'
import SiteFrame from '@/components/pages/SiteFrame.vue'
import ScenePicture from '@/components/scene/ScenePicture.vue'
import { LANDING_PROMISES, LANDING_SHOWCASE } from '@/constants/landing'
import { SITE_START } from '@/constants/site'
import { pickLocale } from '@/locales'
import { sayOf } from '@/services/appConfig'
import { placeOf, topBar } from '@/utils/blocks/shell'
import { sheetFormBlock } from '@/utils/pages/forms'
import { exampleEnv, exampleMarket } from '@/utils/pages/handbook'
import { boardsPanel, nodesPanel } from '@/utils/pages/panels'
import { defaultBoards } from '@/utils/pages/seeds'
import { editSheetDraft } from '@/utils/pages/sheet'
import { dotted, nameOf } from '@/utils/widgets/shared'

/** 兩欄：一段寬過並排的寬時並排，上下置中 */
const COLUMNS = 'grid items-center gap-gutter @split:grid-cols-2'

/** 畫面的框：一欄時照內容的高，最高是那一列給的幾行按鈕的高；並排時是同一個比例。面板的圓角，超過的部分在下緣淡出，游標移上去轉正 */
const SCREEN =
  'grid max-h-[calc(var(--rows)*var(--spacing-control))] min-w-0 overflow-hidden rounded-panel transition-transform [mask-image:linear-gradient(to_top,transparent,black_var(--spacing-panel))] hover:[transform:none] @split:aspect-4/3 @split:max-h-none [&>*]:min-h-0'

/** 畫面微微轉向：單數的列向左、雙數的列向右，和說明交錯 */
const TILTS = [
  '[transform:perspective(1600px)_rotateY(-6deg)]',
  '[transform:perspective(1600px)_rotateY(6deg)]',
]

/** 捲進畫面時浮上來：瀏覽器照捲動的位置播，不支援時打開時播一次 */
const REVEAL = 'animate-appear [animation-range:entry_5%_cover_30%] [animation-timeline:view()]'

/** 路由 */
const router = useRouter()

/** 語系 */
const { locale, t } = useI18n()

/** 例子帳本的環境，照現在的語系 */
const env = computed(() => exampleEnv(sayOf(), pickLocale([locale.value])))

/** 島的選項：科目的名稱照例子帳本，給了單位時連單位一起寫 */
const sceneOptions = computed(() => ({
  nameOf: (id: string, unit?: string): string =>
    dotted(env.value, [nameOf(env.value.book, id), unit]),
}))

/** 主視覺上浮著的島主與淨值 */
const top = computed(() => topBar(env.value))

/** 展示的每一列的畫面：記帳單、面板、市場與科目 */
const screens = computed((): Record<(typeof LANDING_SHOWCASE)[number]['key'], PageView> => {
  const ex = env.value
  const entry = ex.ledger.entries.findLast((e) => e.lines.length > 1) ?? ex.ledger.entries[0]
  return {
    boards: boardsPanel(ex, defaultBoards(ex)),
    market: exampleMarket(ex),
    nodes: nodesPanel(ex),
    record: entry ? sheetFormBlock(ex, editSheetDraft(entry)) : nodesPanel(ex),
  }
})

/**
 * 徽章的圖示：照應用程式的那一頁時是那一頁的圖示。
 * @param one 展示的一列或承諾的一格
 * @returns 圖示
 */
function iconOf(one: { icon: IconId } | { place: RouteKey }): IconId {
  return 'place' in one ? placeOf(env.value, one.place).icon : one.icon
}

/**
 * 捲到展示那一段：路由的捲動照系統的減少動態到位。
 */
function showMore(): void {
  void router.push({ hash: '#showcase' })
}
</script>

<template>
  <SiteFrame>
    <!-- 主視覺：左邊是字與按鈕，右邊是島嶼 -->
    <section class="@container site-width py-band" data-hero>
      <div :class="COLUMNS">
        <!-- 標語、大標題、介紹與按鈕 -->
        <div class="grid content-center gap-section">
          <!-- 標語：小標的字距，青綠色 -->
          <BaseText caption class="animate-appear" hue="teal" size="note" strong>
            {{ t('home.eyebrow') }}
          </BaseText>
          <!-- 大標題 -->
          <BaseText
            as="h1"
            class="animate-appear text-balance [animation-delay:80ms]"
            size="display"
          >
            {{ t('home.title') }}
          </BaseText>
          <!-- 介紹 -->
          <BaseText
            as="p"
            class="animate-appear text-balance [animation-delay:160ms]"
            size="title"
            tone="dim"
          >
            {{ t('home.intro') }}
          </BaseText>
          <!-- 開始使用與看看怎麼用 -->
          <div class="flex animate-appear flex-wrap gap-item [animation-delay:240ms]">
            <!-- 開始使用：打開應用程式 -->
            <BaseButton v-bind="SITE_START" :name="t('site.start')" />
            <!-- 看看怎麼用：捲到展示 -->
            <BaseButton icon="ph:arrow-down" :name="t('home.more')" @press="showMore" />
          </div>
        </div>
        <!-- 島嶼與浮著的島主、面板：不能操作、不讀出來 -->
        <div
          aria-hidden="true"
          class="relative grid animate-appear pb-section [animation-delay:200ms]"
          data-island
          inert
        >
          <!-- 島嶼 -->
          <ScenePicture
            class="shadow-panel"
            :height="480"
            :name="t('home.island')"
            :options="sceneOptions"
            :width="640"
            :world="env.world"
          />
          <!-- 島主：右上角 -->
          <div class="absolute -top-item -right-item animate-drift [animation-delay:-3s]">
            <KeeperPortrait :keeper="top.keeper" />
          </div>
          <!-- 淨值：左下角的面板，和頂列的資源同一種 -->
          <BasePanel
            class="absolute bottom-0 -left-item w-4/5 max-w-tip animate-drift [[data-island]>&]:p-item"
          >
            <ResourceTiles :tiles="top.resources.slice(0, 1)" />
          </BasePanel>
        </div>
      </div>
    </section>
    <!-- 展示：小標、說明與每一列 -->
    <section
      id="showcase"
      class="@container grid site-width scroll-mt-panel gap-band py-band"
      data-showcase
    >
      <!-- 小標與說明 -->
      <header class="grid justify-items-center gap-item text-center">
        <BaseText as="h2" class="text-balance" size="figure">
          {{ t('home.showcase.title') }}
        </BaseText>
        <BaseText as="p" class="max-w-doc text-balance" tone="dim">
          {{ t('home.showcase.note') }}
        </BaseText>
      </header>
      <!-- 每一列：說明與一個畫面，並排時雙數的列左右對調 -->
      <article
        v-for="(row, i) in LANDING_SHOWCASE"
        :key="row.key"
        :class="[COLUMNS, REVEAL]"
        :data-key="row.key"
      >
        <!-- 說明：徽章與分類、小標、每一點 -->
        <div :class="['grid content-center gap-section', i % 2 ? '@split:order-2' : '']">
          <!-- 徽章與分類 -->
          <div class="flex items-center gap-item">
            <BaseBadge :hue="row.hue" :main="iconOf(row)" />
            <BaseText caption size="note" strong tone="dim">
              {{ t(`home.showcase.sections.${row.key}.kicker`) }}
            </BaseText>
          </div>
          <!-- 小標 -->
          <BaseText as="h3" class="text-balance" size="figure">
            {{ t(`home.showcase.sections.${row.key}.title`) }}
          </BaseText>
          <!-- 每一點：打勾的一列，名稱換行，清單往外推到列的圖示和徽章對齊 -->
          <BaseList class="-mx-item">
            <BaseRow
              v-for="(point, n) in t(`home.showcase.sections.${row.key}.points`).split('\n')"
              :key="n"
              :hue="row.hue"
              icon="ph:check-circle"
              :name="point"
              still
              wrap
            />
          </BaseList>
        </div>
        <!-- 畫面：例子帳本畫出的那一頁，不能操作、不讀出來 -->
        <div
          aria-hidden="true"
          :class="[SCREEN, TILTS[i % 2]]"
          inert
          :style="{ '--rows': row.rows }"
        >
          <PageFrame desk :page="screens[row.key]" />
        </div>
      </article>
    </section>
    <!-- 承諾：小標與並排的面板 -->
    <section class="@container grid site-width gap-gutter py-band" data-promise>
      <!-- 小標 -->
      <BaseText as="h2" class="text-center text-balance" size="figure">
        {{ t('home.promise.title') }}
      </BaseText>
      <!-- 每一格：一個面板，徽章、名稱與一句話 -->
      <ul class="grid gap-section @doc:grid-cols-3">
        <li
          v-for="promise in LANDING_PROMISES"
          :key="promise.key"
          class="grid"
          :data-key="promise.key"
        >
          <BasePanel :class="REVEAL">
            <BaseBadge :hue="promise.hue" :main="iconOf(promise)" size="large" />
            <BaseText size="title">{{ t(`home.promise.sections.${promise.key}.title`) }}</BaseText>
            <BaseText as="p" tone="dim">
              {{ t(`home.promise.sections.${promise.key}.text`) }}
            </BaseText>
          </BasePanel>
        </li>
      </ul>
    </section>
    <!-- 最後的開始使用：一個置中的面板 -->
    <section class="site-width py-band" data-cta>
      <BasePanel class="justify-items-center text-center [[data-cta]>&]:py-gutter">
        <BaseText as="h2" class="text-balance" size="figure">{{ t('home.cta.title') }}</BaseText>
        <BaseText as="p" class="text-balance" tone="dim">{{ t('home.cta.text') }}</BaseText>
        <BaseButton v-bind="SITE_START" :name="t('site.start')" />
      </BasePanel>
    </section>
  </SiteFrame>
</template>
