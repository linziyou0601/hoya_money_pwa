<template>
  <div class="container-fluid vh-100 p-0 m-0 text-primary bg-primary">
    <div class="container-row">
      <div v-if="isShowSidebar" class="d-none d-md-block left-col">
        <AppSidebar />
      </div>

      <div class="right-col">
        <slot />
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <KeyboardModal v-if="keyboardData.showKeyboardModal">TEST</KeyboardModal>

    <!-- ConfirmMessageModal -->
    <MessageModal
      v-if="confirmMessageText"
      :message="confirmMessageText"
      :modal-data="confirmModalData"
    />

    <!-- ConfirmToDoModal -->
    <MessageModal
      v-if="showConfirmToDoModal"
      :message="confirmToDoTitle"
      :modal-data="confirmToDoModalData"
    />

    <!-- AgreementModal -->
    <AgreementModal
      v-if="showAgreementModal"
      :on-disagree="onDisagreeAgreement"
      :on-agree="onAgreeAgreement"
    />

    <!-- LoadingModal -->
    <LoadingModal v-if="showLoadingModal" />
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost, useExRate } = useApi();
const { signOutUser } = useFirebaseAuth();
const { useFirebaseUser, useDb } = useStates();
const firebaseUser = useFirebaseUser();
const db = useDb();
const colorMode = useColorMode();

const route = useRoute();

import DB from "~/models/db/db";
import ModalData from "~/models/modal_data";
import UserDao from "~/models/db/dao/user_dao";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

onMounted(() => {
  // window.addEventListener('beforeunload', (event) => {
  //   // 此处可以执行一些代码，例如询问用户是否确定离开页面
  //   event.preventDefault()
  //   event.returnValue = ''
  // })
  if ('getDigitalGoodsService' in window) {
    // Digital Goods API is supported!
  } else {
    console.log('DigitalGoodsService is not available.');
    // Use another payment method
  }
})

const isShowSidebar = computed(() => {
  return !Object.keys(JsonDataBundle.headerMenus).includes(route.name?.toString() ?? "")
});

// -------------------- 取得所有資料 --------------------
const doGetAllData = async (callback?: () => void) => {
  showLoadingModal!.value = true;
  console.log("doGetAllData start")
  await db.value.getAllDataFromDb(
    useApiPost(DB.API_GET_ALL_DATA, {}),
    useExRate(),
    t
  );
  console.log("doGetAllData end")
  showLoadingModal!.value = false;
  callback?.();
};

const upsertUserData = async () => {
  if (!firebaseUser.value) {
    return;
  }
  useApiPost(UserDao.API_UPSERT, {
    user: db.value.userDao.userData.toJson(),
  });
  db.value.reportCriterionDao.initDefaultCriterion(t);
}

// -------------------- 載入全域資料 --------------------
watch(firebaseUser, async (newValue, oldValue) => {
  if (newValue !== null) {
    doGetAllData();
  }
});

// -------------------- 偏好設定 --------------------
watch(db.value, (newValue, oldValue) => {
  // 是否有變更語系
  const localeChangeFlag = locale.value !== db.value.userDao.userData.language;

  // 設定偏好設定
  locale.value = db.value.userDao.userData.language ?? "zh-TW";
  colorMode.preference = db.value.userDao.userData.theme ?? "system";

  // 如果有變更語系，則重新載入預設報表
  if (localeChangeFlag) {
    db.value.reportCriterionDao.initDefaultCriterion(t);
  }

  // 如果隱私權政策未同意，則顯示隱私權政策
  if (firebaseUser.value) {
    if (db.value.getUserAgreementAgreed() !== db.value.getDbAgreementVersion()) {
      onShowAgreementModal();
    }
  }
});

// -------------------- 載入中視窗 --------------------
const showLoadingModal = ref(false);

// -------------------- 提示訊息視窗 --------------------
const confirmMessageText = ref("");
const confirmModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "info-circle"])
    .withActions([
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => (confirmMessageText.value = ""),
      },
    ])
);

// -------------------- 確認動作視窗 --------------------
const showConfirmToDoModal = ref(false);
const confirmToDoTitle = ref("");
const confirmToDoModalData = reactive(new ModalData());
const onCloseConfirmToDoModal = () => {
  showConfirmToDoModal.value = false;
  confirmToDoTitle.value = "";
};
const onShowConfirmToDoModal = (title: string, confirmAction: () => void) => {
  confirmToDoTitle.value = title;
  confirmToDoModalData
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "exclamation-triangle"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: onCloseConfirmToDoModal,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-accent",
        onClick: () => {
          onCloseConfirmToDoModal();
          confirmAction();
        },
      },
    ]);
  showConfirmToDoModal.value = true;
};
const onShowQuestionToDoModal = (
  title: string,
  noAction: () => void,
  yesAction: () => void
) => {
  confirmToDoTitle.value = title;
  confirmToDoModalData
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "question-circle"])
    .withActions([
      {
        text: t("title.no"),
        style: "action-btn-primary",
        onClick: () => {
          onCloseConfirmToDoModal();
          noAction();
        },
      },
      {
        text: t("title.yes"),
        style: "action-btn-primary",
        onClick: () => {
          onCloseConfirmToDoModal();
          yesAction();
        },
      },
    ]);
  showConfirmToDoModal.value = true;
};

// -------------------- 同意隱私權政策及服務條款視窗 --------------------
const showAgreementModal = ref(false);
const onShowAgreementModal = () => {
  showAgreementModal.value = true;
};
const onDisagreeAgreement = () => {
  showAgreementModal.value = false;
  signOutUser();
};
const onAgreeAgreement = () => {
  showAgreementModal.value = false
  db.value.userDao.userData.agreementAgreed = db.value.getDbAgreementVersion();
  upsertUserData();
};


// -------------------- Provide至子元件 --------------------
provide("doGetAllData", doGetAllData);
provide("upsertUserData", upsertUserData);
provide("showLoadingModal", showLoadingModal);
provide("confirmMessageText", confirmMessageText);
provide("onShowConfirmToDoModal", onShowConfirmToDoModal);
provide("onShowQuestionToDoModal", onShowQuestionToDoModal);
</script>

<style lang="scss">
body {
  &,
  & * {
    font-family: SweiGothicCJKtc, system-ui, -apple-system, BlinkMacSystemFont,
      "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans",
      "Helvetica Neue", sans-serif !important;
  }
  word-break: break-all;
  overscroll-behavior-y: contain;
}


// ------------------ Container Of Default ------------------
.vh-100 {
  height: 100dvh !important;
}
.container-row {
  height: 100%;
  display: flex;
}
.left-col {
  flex: none; /* 即：flex: 0 0 auto; */
}
.right-col {
  flex: 1; /* 即：flex: 1 1 auto; */
  width: 0;
}


// ------------------ Common Styles ------------------
.lh-1 {
  line-height: 3rem !important;
}
.lh-2 {
  line-height: 2.5rem !important;
}
.lh-3 {
  line-height: 1.5rem !important;
}
.lh-4 {
  line-height: 1.25rem !important;
}
.lh-5 {
  line-height: 1rem !important;
}
.lh-6 {
  line-height: 0.85rem !important;
}
.lh-7 {
  line-height: 0.75rem !important;
}

.fs-h1,
.df-h1 {
  font-size: 3rem;
}
.fs-h2,
.df-h2 {
  font-size: 2.5rem;
}
.fs-h3,
.df-h3 {
  font-size: 1.5rem;
}
.fs-h4,
.df-h4 {
  font-size: 1.25rem;
}
.fs-h5,
.df-h5 {
  font-size: 1rem;
}
.fs-h6,
.df-h6 {
  font-size: 0.85rem;
}
.fs-h7,
.df-h7 {
  font-size: 0.75rem;
}

.fw-900 {
  font-weight: 900;
}
.fw-700 {
  font-weight: 700;
}
.fw-600 {
  font-weight: 600;
}
.fw-500 {
  font-weight: 500;
}
.fw-400 {
  font-weight: 400;
}
.fw-300 {
  font-weight: 300;
}
.fw-200 {
  font-weight: 200;
}
.fw-100 {
  font-weight: 100;
}

@for $i from 8 through 30 {
  .len-limit-#{$i} {
    max-width: #{$i}ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.cursor-pointer {
  cursor: pointer !important;
}

// Color Scheme
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Scrollbar ------------------
    ::-webkit-scrollbar {
      width: 5px;
      height: 5px;
    }

    /* Track */
    ::-webkit-scrollbar-track {
      background: map-get($colors, scrollbar-track) !important;
      border-radius: 2.5px;
    }

    /* Handle */
    ::-webkit-scrollbar-thumb {
      background: map-get($colors, scrollbar-thumb) !important;
      border-radius: 2.5px;
    }

    // ------------------ Dialog Btn ------------------
    .action-btn-primary {
      background-color: map-get($colors, fg-primary) !important;
      color: map-get($colors, action-fg) !important;
      border-radius: 0.75rem;
      border: none;

      &.alpha-50 {
        background-color: rgba(map-get($colors, bg-primary), 0.5) !important;
      }

      &:hover {
        background-color: lighten(map-get($colors, fg-primary), 5%) !important;
      }
    }
    .action-btn-accent {
      background-color: map-get($colors, fg-accent) !important;
      color: map-get($colors, action-fg) !important;
      border-radius: 0.75rem;
      border: none;

      &.alpha-50 {
        background-color: rgba(map-get($colors, fg-accent), 0.5) !important;
      }

      &:hover {
        background-color: lighten(map-get($colors, fg-accent), 5%) !important;
      }
    }
    .action-btn-secondary {
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-content) !important;
      border-radius: 0.75rem;
      border: none;

      &.alpha-50 {
        background-color: rgba(map-get($colors, bg-secondary), 0.5) !important;
      }

      &:hover {
        background-color: lighten(map-get($colors, bg-secondary), 5%) !important;
      }
    }

    // ------------------ Amount Color ------------------
    * {
      --fg-content: #{map-get($colors, fg-content)};
      --amount-blue: #{map-get($colors, fg-amount-blue)};
      --amount-red: #{map-get($colors, fg-amount-red)};
      --amount-green: #{map-get($colors, fg-amount-green)};
      --amount-brown: #{map-get($colors, fg-amount-brown)};
      --amount-orange: #{map-get($colors, fg-amount-orange)};
      --transp-gray: #{rgba(map-get($colors, fg-gray), 10%)};
    }
    .text-amount-blue {
      color: map-get($colors, fg-amount-blue) !important;
    }
    .text-amount-red {
      color: map-get($colors, fg-amount-red) !important;
    }
    .text-amount-green {
      color: map-get($colors, fg-amount-green) !important;
    }
    .text-amount-brown {
      color: map-get($colors, fg-amount-brown) !important;
    }
    .text-amount-orange {
      color: map-get($colors, fg-amount-orange) !important;
    }
    .bg-amount-blue {
      background-color: map-get($colors, fg-amount-blue) !important;
    }
    .bg-amount-red {
      background-color: map-get($colors, fg-amount-red) !important;
    }
    .bg-amount-green {
      background-color: map-get($colors, fg-amount-green) !important;
    }
    .bg-amount-brown {
      background-color: map-get($colors, fg-amount-brown) !important;
    }
    .bg-amount-orange {
      background-color: map-get($colors, fg-amount-orange) !important;
    }
    .bg-transp-amount-blue {
      background-color: rgba(map-get($colors, fg-amount-blue), 20%) !important;
    }
    .bg-transp-amount-red {
      background-color: rgba(map-get($colors, fg-amount-red), 20%) !important;
    }
    .bg-transp-amount-green {
      background-color: rgba(map-get($colors, fg-amount-green), 20%) !important;
    }
    .bg-transp-amount-brown {
      background-color: rgba(map-get($colors, fg-amount-brown), 20%) !important;
    }
    .bg-transp-amount-orange {
      background-color: rgba(
        map-get($colors, fg-amount-orange),
        20%
      ) !important;
    }
    .tag-blue {
      border: 1px solid rgba(map-get($colors, fg-amount-blue), 0.5) !important;
      background-color: rgba(map-get($colors, fg-amount-blue), 0.1) !important;
      color: map-get($colors, fg-amount-blue) !important;
    }
    .tag-red {
      border: 1px solid rgba(map-get($colors, fg-amount-red), 0.5) !important;
      background-color: rgba(map-get($colors, fg-amount-red), 0.1) !important;
      color: map-get($colors, fg-amount-red) !important;
    }
    .tag-green {
      border: 1px solid rgba(map-get($colors, fg-amount-green), 0.5) !important;
      background-color: rgba(map-get($colors, fg-amount-green), 0.1) !important;
      color: map-get($colors, fg-amount-green) !important;
    }
    .tag-brown {
      border: 1px solid rgba(map-get($colors, fg-amount-brown), 0.5) !important;
      background-color: rgba(map-get($colors, fg-amount-brown), 0.1) !important;
      color: map-get($colors, fg-amount-brown) !important;
    }
    .tag-orange {
      border: 1px
        solid
        rgba(map-get($colors, fg-amount-orange), 0.5) !important;
      background-color: rgba(
        map-get($colors, fg-amount-orange),
        0.1
      ) !important;
      color: map-get($colors, fg-amount-orange) !important;
    }

    // ------------------ Color ------------------
    .text-content {
      color: map-get($colors, fg-content) !important;
    }
    .text-primary {
      color: map-get($colors, fg-primary) !important;
    }
    .text-secondary {
      color: map-get($colors, fg-secondary) !important;
    }
    .text-accent {
      color: map-get($colors, fg-accent) !important;
    }
    .text-warning {
      color: map-get($colors, fg-warning) !important;
    }
    .text-gray {
      color: map-get($colors, fg-gray) !important;
    }
    // ------------------ Background ------------------
    @each $color in (primary, secondary, tertiary, neutral) {
      .bg-#{$color} {
        background-color: map-get($colors, bg-#{$color}) !important;

        &.alpha-50 {
          background-color: rgba(map-get($colors, bg-#{$color}), 0.5) !important;
        }
        &.alpha-75 {
          background-color: rgba(map-get($colors, bg-#{$color}), 0.75) !important;
        }
      }
    }
    .bg-shadow {
      box-shadow: 2px 2px 5px map-get($colors, bg-shadow) !important;
    }
    .frosted-glass::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      -webkit-backdrop-filter: blur(4px);
      backdrop-filter: blur(4px);
      z-index: -1;
      border-radius: 1.5rem;
    }

    // ------------------ Floating Nav ------------------
    .floating-nav {
      height: calc(3rem + 2px);
      position: relative;
      padding: 0.3rem;
      display: flex;
      flex-wrap: nowrap;
      border-radius: calc(1.5rem + 1px);
      border: 1px solid lighten(map-get($colors, nav-bg),10%) !important;
      background-color: rgba(map-get($colors, nav-bg), 0.2) !important;
      color: map-get($colors, nav-fg) !important;
      box-shadow: 0px 0px 15px rgba(map-get($colors, nav-shadow), 0.5) !important;
    }

    // ------------------ Bottom Nav ------------------
    .footer {
      position: fixed;
      width: 100%;
      bottom: 0;
    }

    .floating-main {
      position: fixed;
      right: 1.5rem;
      bottom: 1.5rem;
      cursor: pointer;

      & .icon {
        height: 3.5rem;
        width: 3.5rem;
        font-size: 1.5rem;
        border-radius: 50%;
        background-color: map-get($colors, nav-fg-selected) !important;
        color: map-get($colors, action-fg) !important;
        box-shadow: 0px 0px 15px map-get($colors, nav-shadow) !important;

        &:hover {
          background-color: lighten(
            map-get($colors, nav-fg-selected),
            5%
          ) !important;
        }
      }
    }

    // ------------------ Sidebar Nav ------------------
    .nav-link.active {
      background-color: map-get($colors, fg-primary) !important;
      color: map-get($colors, bg-primary) !important;
    }

    // ------------------ Dialog ------------------
    .dialog-icon-style {
      width: 5rem;
      height: 5rem;
      border-radius: 50%;
      display: flex;
      justify-content: center;
      align-items: center;
      background-color: map-get($colors, dialog-icon-bg) !important;
      color: map-get($colors, dialog-icon-fg) !important;
      border: 3px solid map-get($colors, dialog-icon-fg) !important;
      font-size: 2rem;
    }

    .dialog-btn-primary {
      border-radius: 0.75rem;
      border: none;
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-primary) !important;

      &:hover {
        background-color: darken(map-get($colors, bg-secondary), 1%) !important;
      }
    }

    .dialog-btn-no-select {
      width: auto;
      height: 2rem;
      border-radius: 1rem;
      border: 1px solid map-get($colors, fg-gray) !important;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 0 1.5rem;
      margin: 0 auto;
      color: map-get($colors, fg-gray);
    }

    .dialog-btn-close {
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      border: 1px solid map-get($colors, fg-gray) !important;
      display: flex;
      justify-content: center;
      align-items: center;
      margin: 0 auto;
      color: map-get($colors, fg-gray);
    }

    .modal-content {
      border: none;
      border-radius: 1.5rem;
    }

    .keyboard-screen-offset {
      padding-bottom: 320px !important;
    }

    // ------------------ Component - IconColorPicker ------------------
    .icon-color-picker {
      width: 25px;
      height: 25px;

      input {
        -webkit-appearance: none;
        -moz-appearance: none;
        appearance: none;
        width: 25px;
        height: 25px;
        border-radius: 10px;
        border: 1px solid map-get($colors, dialog-icon-fg) !important;
        cursor: pointer;
        padding: 0;
        box-shadow: 0 0 5px 2px #00000048;

        &::-webkit-color-swatch {
          border-radius: 10px;
          border: none;
        }
        &::-moz-color-swatch {
          border-radius: 10px;
          border: none;
        }
      }
    }

    // ------------------ Component - SearchInput ------------------
    .search-input {
      width: 100%;
      height: 2.5rem;
      border-radius: 1.25rem;
      border: none;
      text-align: center;
      font-size: 1rem;
      font-weight: 500;
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-gray) !important;

      &:focus {
        outline: none;
      }
    }

    // ------------------ Component - CardLayout ------------------
    .card-layout {
      width: 100%;
      border-radius: 1.25rem;
      padding: 0.5rem;
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-content) !important;

      &.alpha-50 {
        background-color: rgba(map-get($colors, bg-secondary), 0.5) !important;
      }
      &.alpha-75 {
        background-color: rgba(map-get($colors, bg-secondary), 0.75) !important;
      }

      .card-slot-layout {
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }
  }
}
</style>
