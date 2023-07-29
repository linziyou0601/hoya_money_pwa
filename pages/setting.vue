<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <div class="col-12 p-0 m-0">
        <!-- UserArea -->
        <div class="user-area">
          <div class="user-photo">
            <img
              :src="
                firebaseUser?.photoURL ??
                JsonDataBundle.imageMap['assets/user.png']
              "
              alt="user photo"
            />
          </div>
          <div class="user-info">
            <SlidableFontRow
              id="preview-area"
              :text-style="'fs-h3 fw-700 text-content'"
              :content="firebaseUser?.displayName ?? t('title.not_sign_in')"
            />
            <SlidableFontRow
              id="preview-area"
              :text-style="'fs-h6 fw-500 text-secondary'"
              :content="firebaseUser?.email ?? ''"
            />
            <div>
              <button
                class="btn sign-out-btn"
                @click="signOutUser"
                v-if="firebaseUser"
              >
                {{ t("title.sign_out") }}
              </button>
            </div>
          </div>
        </div>

        <!-- SettingItems -->
        <div
          v-for="[settignGroup, settingList] in Object.entries(settingItems)"
          :key="settignGroup"
        >
          <div class="row p-0 mx-3 mb-1">
            <div class="col fs-h6 fw-500 text-secondary p-0 m-0">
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

    <!-- AboutModal -->
    <InfoAboutModal
      v-if="showAboutModal"
      :on-close="onCloseAboutModal"
    />

    <!-- AnnouncementModal -->
    <InfoAnnouncementModal
      v-if="showAnnouncementModal"
      :on-close="onCloseAnnouncementModal"
    />

    <!-- PrivacyPolicyModal -->
    <InfoPrivacyPolicyModal
      v-if="showPrivacyPolicyModal"
      :on-close="onClosePrivacyPolicyModal"
    />

    <!-- TermsOfServiceModal -->
    <InfoTermsOfServiceModal
      v-if="showTermsOfServiceModal"
      :on-close="onCloseTermsOfServiceModal"
    />

    <!-- ------------------------------ File Upload ------------------------------ -->
    <input
      ref="importFromV1El"
      type="file"
      class="d-none"
      v-on:change="onImportFromV1()"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["direct-path-to", "auth"],
});

import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost } = useApi();
const { signOutUser } = useFirebaseAuth();
const { useFirebaseUser, useDb } = useStates();
const firebaseUser = useFirebaseUser();
const db = useDb();

import DB from "~/models/db/db";
import ModalData from "~/models/modal_data";
import LocaleItem from "~/models/locale_item";
import ActionItem from "~/models/action_item";
import CurrencyItem from "~/models/currency_item";
import ThemeItem from "~/models/theme_item";

// -------------------- 頁面全域 --------------------
const doGetAllData = inject<(callback?: () => void) => void>("doGetAllData");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const upsertUserData = inject<() => void>("upsertUserData");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");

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
  return themeItems.value.reduce(
    (map: { [key: string]: string }, item: ThemeItem) => {
      map[item.value] = item.text;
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
          text: t("title.setting.export_json"),
          style: "text-content fw-700",
          onClick: () => onExportJson(),
        },
        {
          text: t("title.setting.export_csv"),
          style: "text-content fw-700",
          onClick: () => onExportCsv(),
        },
        {
          text: t("title.setting.import_from_v1"),
          style: "text-content fw-700",
          onClick: () => importFromV1El.value.click(),
        },
        {
          text: t("title.setting.delete_all_record"),
          style: "text-accent fw-700",
          onClick: () => onDeleteAllRecord(),
        },
        {
          text: t("title.setting.delete_all_data"),
          style: "text-accent fw-700",
          onClick: () => onDeleteAllData(),
        },
        {
          text: t("title.setting.delete_user"),
          style: "text-accent fw-700",
          onClick: () => onDeleteUser(),
        },
      ],
      "title.setting.about": [
        {
          text: t("title.setting.about"),
          style: "text-content fw-700",
          onClick: () => onShowAboutModal(),
        },
        {
          text: t("title.setting.announcement"),
          style: "text-content fw-700",
          onClick: () => onShowAnnouncementModal(),
        },
        {
          text: t("title.setting.privacy_policy"),
          style: "text-content fw-700",
          onClick: () => onShowPrivacyPolicyModal(),
        },
        {
          text: t("title.setting.terms_of_service"),
          style: "text-content fw-700",
          onClick: () => onShowTermsOfServiceModal(),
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
const themeItems: ComputedRef<ThemeItem[]> = computed(() =>
  Object.values(JsonDataBundle.themeItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);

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
      db.value.userDao.userData.language = (item as LocaleItem).localeValue;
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
    .withItems(themeItems.value)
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

// -------------------- Export Json --------------------
const onExportJson: () => void = () => {
  const data = db.value.getExportData();
  const blob = new Blob([JSON.stringify(data, null, 4)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = Utils.getFileName("json");
  link.click();
};

// -------------------- Export Csv --------------------
const onExportCsv: () => void = () => {
  const csvRows = db.value.getExportCsvData(t);
  const blob = new Blob([Utils.dataRowToCsvContent(csvRows)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = Utils.getFileName("csv");
  link.click();
};

// -------------------- Import From V1 --------------------
const onImportFromV1: () => void = () => {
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
          doGetAllData!();
        } else {
          confirmMessageText!.value = message;
        }
      } catch (e) {
        console.error(e);
      }
    });
  }
};

// -------------------- ===== DANGER - DELETE ALL RECORD ===== --------------------
const onDeleteAllRecord: () => void = async () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_all_record"),
    async () => {
      showLoadingModal!.value = true;
      const { data, message } = await useApiPost(DB.API_DELETE_ALL_RECORD, {});
      showLoadingModal!.value = false;
      if (!message) {
        doGetAllData!();
      } else {
        confirmMessageText!.value = message;
      }
    }
  );
};

const onDeleteAllData: () => void = async () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_all_data"),
    async () => {
      showLoadingModal!.value = true;
      const { data, message } = await useApiPost(DB.API_DELETE_ALL_DATA, {});
      showLoadingModal!.value = false;
      if (!message) {
        doGetAllData!();
      } else {
        confirmMessageText!.value = message;
      }
    }
  );
};

const onDeleteUser: () => void = async () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_user"),
    async () => {
      showLoadingModal!.value = true;
      const { data, message } = await useApiPost(DB.API_DELETE_USER, {});
      showLoadingModal!.value = false;
      if (!message) {
        signOutUser();
      } else {
        confirmMessageText!.value = message;
      }
    }
  );
};
// -------------------- AboutModal --------------------
const showAboutModal = ref(false);
const onShowAboutModal = () => {
  showAboutModal.value = true;
};
const onCloseAboutModal = () => {
  showAboutModal.value = false;
};

// -------------------- AnnouncementModal --------------------
const showAnnouncementModal = ref(false);
const onShowAnnouncementModal = () => {
  showAnnouncementModal.value = true;
};
const onCloseAnnouncementModal = () => {
  showAnnouncementModal.value = false;
};

// -------------------- PrivacyPolicyModal --------------------
const showPrivacyPolicyModal = ref(false);
const onShowPrivacyPolicyModal = () => {
  showPrivacyPolicyModal.value = true;
};
const onClosePrivacyPolicyModal = () => {
  showPrivacyPolicyModal.value = false;
};

// -------------------- TermsOfServiceModal --------------------
const showTermsOfServiceModal = ref(false);
const onShowTermsOfServiceModal = () => {
  showTermsOfServiceModal.value = true;
};
const onCloseTermsOfServiceModal = () => {
  showTermsOfServiceModal.value = false;
};

</script>

<style lang="scss" scoped>
.list-view {
  height: 100dvh;
  overflow-y: auto;
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .user-area {
      margin: 1rem 0;

      .user-photo {
        text-align: center;

        img {
          width: 90px;
          height: 90px;
          border-radius: 1.75rem;
        }
      }

      .user-info {
        margin: 0.5rem 0 0 0;
        text-align: center;
      }

      .sign-out-btn {
        padding: 0.25rem 1rem;
        margin: 0.5rem 0 0 0;
        font-size: 0.85rem;
        font-weight: 500;
        color: map-get($colors, fg-content) !important;
        background-color: map-get($colors, bg-neutral) !important;
      }
    }
  }
}
</style>
