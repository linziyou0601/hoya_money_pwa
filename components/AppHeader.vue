<template>
  <header class="px-0">
    <nav class="navbar navbar-expand-sm background-shadow">
      <div class="container-fluid justify-content-between">
        <div class="pagetitle text-title">
          {{ $t(['navlink', $route.name].join('.')) }}
        </div>
        <div class="d-flex flex-row">
          <div class="icon-btn mx-2">
            <client-only>
              <font-awesome-icon
                class="mx-auto cursor-pointer"
                :icon="['fas', 'language']"
                @click="showChooseLanguageModal = true"
              />
            </client-only>
          </div>
          <div class="icon-btn mx-2">
            <client-only>
              <font-awesome-icon
                class="mx-auto cursor-pointer"
                :icon="['fas', 'palette']"
                @click="showChooseThemeModal = true"
              />
            </client-only>
          </div>
        </div>
      </div>
    </nav>

    <!-- ChooseLanguageModal -->
    <div v-if="showChooseLanguageModal">
      <ChoiceModal
        :icon="['fas', 'language']"
        :title="$t('dialog_title.choose_language')"
        :items="localeItems"
        @item-selected="onLanguageSelected"
        @close-modal="closeChooseLanguageModal"
      />
    </div>

    <!-- ChooseThemeModal -->
    <div v-if="showChooseThemeModal">
      <ChoiceModal
        :icon="['fas', 'palette']"
        :title="$t('dialog_title.choose_theme')"
        :items="themeItems"
        @item-selected="onThemeSelected"
        @close-modal="closeChooseThemeModal"
      />
    </div>
  </header>
</template>

<script lang="ts" setup>
import localeList from "~/assets/locales.json";
import themeList from "~/assets/themes.json";

import { ChoiceItem } from "~/types/choice_item";
import { LocaleItem } from "~/types/locale_item";
import { useI18n } from "vue-i18n";

const { locale, t } = useI18n();
const colorMode = useColorMode();

// -------------------- Choose Language Modal --------------------
const showChooseLanguageModal = ref(false);
const localeItems: LocaleItem[] = localeList;
const onLanguageSelected = (item: ChoiceItem) => {
  locale.value = (item as LocaleItem).localeValue;
};
const closeChooseLanguageModal = () => {
  showChooseLanguageModal.value = false;
};

// -------------------- Choose Theme Modal --------------------
const showChooseThemeModal = ref(false);
const themeItems: ChoiceItem[] = themeList.map((theme) => {
  return {
    text: t(theme.text),
    value: theme.value,
  };
});
const onThemeSelected = (item: ChoiceItem) => {
  colorMode.preference = item.value ?? "system";
};
const closeChooseThemeModal = () => {
  showChooseThemeModal.value = false;
};
</script>

<style lang="scss" scoped>
.pagetitle {
  font-size: 1.3rem;
  font-weight: 700;
}
.icon-btn {
  font-size: 1.3rem;
}
</style>