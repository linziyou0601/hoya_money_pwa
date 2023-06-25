<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <div class="col-12 p-0 m-0">
        <div
          v-for="[settignGroup, settingList] in Object.entries(settingItems)"
          :key="settignGroup"
        >
          <div class="row mx-3 mb-1">
            <div class="col fs-h6 fw-500 text-secondary p-0">
              {{ t(settignGroup) }}
            </div>
          </div>
          <CardSettingItem
            v-for="(item, index) in settingList"
            class="mb-2 cursor-pointer"
            :key="index"
            :item="item"
            @click="item.onClick"
          />
        </div>
      </div>
      <CardBottomPlaceholder />
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter />
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useAppDataBundle } = useStates();
const appDataBundle = useAppDataBundle();

import ModalData from "~/models/modal_data";
import ActionItem from "~/models/action_item";
import CurrencyItem from "~/models/currency_item";
import LocaleItem from "~/models/locale_item";
import ChoiceItem from "~/models/choice_item";

const upsertUserData = inject<() => void>("upsertUserData");

const localeMap: { [k: string]: string } = JsonDataBundle.localeList.reduce(
  (map: { [key: string]: string }, item: LocaleItem) => {
    map[item.localeValue] = item.text;
    return map;
  },
  {}
);

const themeMap: ComputedRef<{ [k: string]: string }> = computed(() => {
  return JsonDataBundle.themeList.reduce(
    (map: { [key: string]: string }, item: ChoiceItem) => {
      map[item.value] = t(item.text);
      return map;
    },
    {}
  );
});

const settingItems: ComputedRef<{ [k: string]: ActionItem[] }> = computed(
  () => {
    return {
      "title.setting.function": [
        {
          text: t("title.setting.category"),
          style: "text-content fw-700",
          onClick: () => navigateTo("/category"),
        },
        {
          text: t("title.setting.periodic_event"),
          style: "text-content fw-700",
          onClick: () => navigateTo("/periodic_event"),
        },
      ],
      "title.setting.preference": [
        {
          text: t("title.setting.currency", {
            currency: appDataBundle.value.userData.currency,
          }),
          style: "text-content fw-700",
          onClick: () => openChooseCurrencyModal(),
        },
        {
          text: t("title.setting.language", {
            language: localeMap[appDataBundle.value.userData.language],
          }),
          style: "text-content fw-700",
          onClick: () => openChooseLanguageModal(),
        },
        {
          text: t("title.setting.theme", {
            theme: themeMap.value[appDataBundle.value.userData.theme],
          }),
          style: "text-content fw-700",
          onClick: () => openChooseThemeModal(),
        },
      ],
    };
  }
);

// -------------------- Choose Data List --------------------
const currencyItems: ComputedRef<CurrencyItem[]> = computed(() =>
  Object.values(JsonDataBundle.currencyItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);
const localeItems: LocaleItem[] = JsonDataBundle.localeList;
const themeItems: ChoiceItem[] = JsonDataBundle.themeList.map((theme) => {
  return {
    text: t(theme.text),
    value: theme.value,
  };
});

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const openChooseCurrencyModal = () => {
  choiceModalData
    .withIcon(["fas", "dollar-sign"])
    .withTitle(t("dialog_title.choose_currency"))
    .withItems(currencyItems.value)
    .withOnItemSelected((item) => {
      appDataBundle.value.userData.currency = item.value ?? "TWD";
      showChooseModal.value = false;
      upsertUserData?.();
    })
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const openChooseLanguageModal = () => {
  choiceModalData
    .withIcon(["fas", "language"])
    .withTitle(t("dialog_title.choose_language"))
    .withItems(localeItems)
    .withOnItemSelected((item) => {
      appDataBundle.value.userData.language = ((item as LocaleItem).localeValue);
      showChooseModal.value = false;
      upsertUserData?.();
    })
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const openChooseThemeModal = () => {
  choiceModalData
    .withIcon(["fas", "palette"])
    .withTitle(t("dialog_title.choose_theme"))
    .withItems(themeItems)
    .withOnItemSelected((item) => {
      appDataBundle.value.userData.theme = item.value ?? "system";
      showChooseModal.value = false;
      upsertUserData?.();
    })
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
</script>

<style lang="scss" scoped>
.list-view {
  height: calc(100dvh - 150px);
  overflow-y: auto;
}
</style>
