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

    <!-- ------------------------------ File Upload ------------------------------ -->
    <input ref="importFromV1El" type="file" class="d-none" v-on:change="handleImportFromV1()">
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost, useExRate } = useApi();
const { useDb } = useStates();
const db = useDb();

import DB from "~/models/db/db";
import ModalData from "~/models/modal_data";
import ActionItem from "~/models/action_item";
import CurrencyItem from "~/models/currency_item";
import LocaleItem from "~/models/locale_item";
import ChoiceItem from "~/models/choice_item";

// -------------------- 頁面全域 --------------------
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const upsertUserData = inject<() => void>("upsertUserData");

const doGetAllData = async () => {
  showLoadingModal!.value = true;
  await db.value.getAllDataFromDb(
    useApiPost(DB.API_GET_ALL_DATA, {}),
    useExRate(),
    t
  );
  showLoadingModal!.value = false;
};


// -------------------- 頁面元件資料 --------------------
const importFromV1El = ref();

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

// -------------------- Setting List --------------------
const settingItems: ComputedRef<{ [k: string]: ActionItem[] }> = computed(
  () => {
    return {
      "title.setting.function": [
        {
          text: t("title.setting.report"),
          style: "text-content fw-700",
          onClick: () => navigateTo("/report"),
        },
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
            currency: db.value.userDao.userData.currency,
          }),
          style: "text-content fw-700",
          onClick: () => openChooseCurrencyModal(),
        },
        {
          text: t("title.setting.language", {
            language: localeMap[db.value.userDao.userData.language],
          }),
          style: "text-content fw-700",
          onClick: () => openChooseLanguageModal(),
        },
        {
          text: t("title.setting.theme", {
            theme: themeMap.value[db.value.userDao.userData.theme],
          }),
          style: "text-content fw-700",
          onClick: () => openChooseThemeModal(),
        },
      ],
      "title.setting.data": [
        {
          text: t("title.setting.import_from_v1"),
          style: "text-content fw-700",
          onClick: () => importFromV1El.value.click(),
        }
      ]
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
      db.value.userDao.userData.currency = item.value ?? "TWD";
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
      db.value.userDao.userData.language = ((item as LocaleItem).localeValue);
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
      db.value.userDao.userData.theme = item.value ?? "system";
      showChooseModal.value = false;
      upsertUserData?.();
    })
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- Import From V1 --------------------
const handleImportFromV1: () => void = () => {
  const file = importFromV1El.value.files[0];
  if (file) {
    // 讀入資料
    const reader = new FileReader();
    reader.readAsText(file, "UTF-8");
    reader.addEventListener("load", async (event) => {
        // 轉換成 JSON
        try {
          const resultJson = JSON.parse(event?.target?.result as string);
          // 轉換成新版資料
          showLoadingModal!.value = true;
          const { data, message } = await useApiPost(DB.API_IMPORT_DATA, {
            accounts: resultJson.accounts,
            categories: resultJson.categories,
            projects: resultJson.projects,
            periodics: resultJson.periodics,
            txnHeaders: resultJson.txnHeaders,
          });
          // 重新取得所有資料 / 顯示錯誤訊息
          showLoadingModal!.value = false;
          if (!message) {
            await doGetAllData();
          } else {
            confirmMessageText!.value = message;
          }
        } catch (e) {
          console.error(e);
        }
    })
  }
};
</script>

<style lang="scss" scoped>
.list-view {
  height: 100dvh;
  overflow-y: auto;
}
</style>
