<template>
  <footer class="d-flex justify-content-center pt-4 px-4">
    <div class="floating-nav frosted-glass">
      <!-- 換頁連結 -->
      <template v-for="(page, key) in pages" :key="key">
        <NuxtLink
          :to="page.path"
          class="header-nav-content-wrapper"
          :class="classByRouteName(page.routeName)"
          aria-current="page"
        >
          <div class="header-nav-content">
            <!-- <client-only>
              <font-awesome-icon :icon="page.icon" />
            </client-only> -->
            {{ t(["navlink", page.routeName].join(".")) }}
          </div>
        </NuxtLink>
      </template>

      <!-- 選擇語言 -->
      <div class="header-nav-content-wrapper">
        <div
          class="header-nav-content cursor-pointer"
          @click="showChooseLanguageModal"
        >
          <client-only>
            <font-awesome-icon :icon="['fas', 'language']" />
          </client-only>
        </div>
      </div>

      <!-- 選擇主題 -->
      <div class="header-nav-content-wrapper">
        <div
          class="header-nav-content cursor-pointer"
          @click="showChooseThemeModal"
        >
          <client-only>
            <font-awesome-icon :icon="['fas', 'palette']" />
          </client-only>
        </div>
      </div>
    </div>

    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />
  </footer>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useDb } = useStates();
const db = useDb();

const route = useRoute();

import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";
import LocaleItem from "~/models/locale_item";

const upsertUserData = inject<() => void>("upsertUserData");

const pages = ref(JsonDataBundle.headerMenus);
const classByRouteName = (routeName: string) => {
  return route.name === routeName ? "active" : "";
};

// -------------------- Choose Data List --------------------
const localeItems: LocaleItem[] = JsonDataBundle.localeList;
const themeItems: ComputedRef<ChoiceItem[]> = computed(() => {
  const _ = locale.value;
  return JsonDataBundle.themeList.map((theme) => {
    return {
      text: t(theme.text),
      value: theme.value,
    };
  })
})

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};
const onLanguageSelected = (item: ChoiceItem) => {
  db.value.userDao.userData.language = (item as LocaleItem).localeValue;
  showChooseModal.value = false;
  upsertUserData?.();
};
const onThemeSelected = (item: ChoiceItem) => {
  db.value.userDao.userData.theme = item.value ?? "system";
  showChooseModal.value = false;
  upsertUserData?.();
};

// -------------------- Open Choose Modal --------------------
const showChooseLanguageModal = () => {
  choiceModalData
    .withIcon(["fas", "language"])
    .withTitle(t("dialog_title.choose_language"))
    .withItems(localeItems)
    .withOnItemSelected(onLanguageSelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const showChooseThemeModal = () => {
  choiceModalData
    .withIcon(["fas", "palette"])
    .withTitle(t("dialog_title.choose_theme"))
    .withItems(themeItems.value)
    .withOnItemSelected(onThemeSelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Floating Nav ------------------
    .floating-nav {
      overflow-x: auto;
      overflow-y: unset;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    .header-nav-selected {
      color: map-get($colors, nav-fg-selected) !important;
      background-color: map-get($colors, nav-bg-selected) !important;
    }

    .header-nav-content-wrapper {
      text-decoration: none;
      font-size: 0.75rem;
      color: map-get($colors, fg-content);

      .header-nav-content {
        height: calc(3rem - 0.6rem);
        padding: 0 0.75rem;
        display: flex;
        align-items: center;
        border-radius: 1.5rem;
        white-space: nowrap;
      }

      &.active {
        font-weight: 500;
        color: map-get($colors, nav-fg-selected) !important;

        .header-nav-content {
          background-color: map-get($colors, nav-bg-selected) !important;
        }
      }
    }
  }
}
</style>
