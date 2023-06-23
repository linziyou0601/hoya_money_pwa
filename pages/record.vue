<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Calendar -->
    <div class="row m-0">
      <div class="col-12 mt-2">
        <Calendar :key="forceUpdate" :init-date="currentDate" :on-selected="onSelectedCalendarDate" />
      </div>
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 h-100">
      <div class="col-12 d-flex flex-column p-0 m-0  h-100">
        <!-- Carousel Projects -->
        <div class="row mx-3 mb-1">
          <div class="col fs-h6 fw-500 text-secondary p-0">
            {{ t("title.record.ongoing_project") }}
          </div>
        </div>
        <CarouselRow ref="carouselProjectEl" class="mb-1">
          <CardProject
            v-for="(project, index) in carouselProjectList"
            :key="index"
            class="carousel-item cursor-pointer"
            :class="{ active: index === carouselProjectIndex }"
            :project="project"
            :selected-date="currentDate"
            @click="() => {}"
          />
        </CarouselRow>

        <div class="row flex-nowrap justify-content-center p-0 m-0">
          <div
            v-for="(_, index) in carouselProjectList"
            :key="index"
            class="col-auto text-center p-0 my-0"
          >
            <div
              class="carousel-project-indicator"
              :class="{ active: index === carouselProjectIndex }"
            />
          </div>
        </div>

        <!-- Record List -->
        <div ref="recordPageListEl" class="row flex-grow-1 p-0 m-0">
          <div class="col-12 p-0 m-0">
            <div
              v-for="(txnHeader, index) in appDataBundle.txnHeaders"
              :key="index"
              class="col-12 col-md-6 col-lg-4 col-xl-3"
              @click="() => openEditTxnModal(txnHeader)"
            >
              {{ txnHeader.toJson() }}
            </div>
          </div>
        </div>

        <!-- CardBottomPlaceholder -->
        <CardBottomPlaceholder />
      </div>
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter :on-click-main="openCreateTxnModal" />
    </div>

    <!-- Footer -->
    <div class="floating-main d-none d-md-block">
      <div
        class="icon d-flex align-items-center justify-content-center"
        @click="openCreateTxnModal"
      >
        <client-only>
          <font-awesome-icon :icon="['fas', 'plus']" />
        </client-only>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- EditiableTxnModal -->
    <EditableModal
      v-if="showEditiableTxnModal"
      :title="t(!!currentTxn.id ? 'title.record.edit' : 'title.record.create')"
      :deleteBtn="!!currentTxn.id"
      @submit="openConfirmUpsertTxnAndPeriodicModal"
      @delete="() => showConfirmDeleteTxnModal = true"
      @close-modal="() => showEditiableTxnModal = false"
    >
      <EditableRecordSlot :txn-header="currentTxn" />
    </EditableModal>

    <!-- ConfirmUpsertTxnAndPeriodicModal -->
    <MessageModal
      v-if="showConfirmUpsertTxnAndPeriodicModal"
      :message="t('message.confirm_periodic_upsert_text')"
      :modal-data="confirmUpsertTxnAndPeriodicModalData"
    />

    <!-- ConfirmDeleteTxnAndPeriodicModal -->
    <MessageModal
      v-if="showConfirmDeleteTxnAndPeriodicModal"
      :message="t('message.confirm_periodic_delete_text')"
      :modal-data="confirmDeleteTxnAndPeriodicModalData"
    />

    <!-- ConfirmDeleteTxnModal -->
    <MessageModal
      v-if="showConfirmDeleteTxnModal"
      :message="t('message.confirm_delete_record')"
      :modal-data="confirmDeleteTxnModalData"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";

import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import AppDataBundle from "~/models/app_data_bundle";
import ModalData from "~/models/modal_data";
import HeaderIcon from "~/models/header_icon";
import TxnHeader from "~/models/txn_header";

const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");

const forceUpdate = ref(0);
const currentDate = ref(new Date());
const onSelectedCalendarDate = (d: Date) => {
  currentDate.value = d;
  if (carouselProjectIndex.value >= carouselProjectList.value.length) {
    carouselProjectIndex.value = carouselProjectList.value.length - 1;
  }
};

// -------------------- 取得所有資料 --------------------
const doGetAllData = async () => {
  appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {})
  );
};

// -------------------- Carousel Project --------------------
const carouselProjectEl = ref();
const carouselProjectIndex = ref(0);
const carouselProjectList = computed(() => {
  return appDataBundle.value.getGroupedProjects(currentDate.value)["進行中"];
});
const swipeEventStart = ref(false);
const onSwipeCarouselProject = (e: any, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    carouselProjectIndex.value = Math.min(
      carouselProjectIndex.value + 1,
      carouselProjectList.value.length - 1
    );
  } else if (direction === "right") {
    carouselProjectIndex.value = Math.max(carouselProjectIndex.value - 1, 0);
  }
  setTimeout(() => {
    swipeEventStart.value = false;
  }, 200);
};
usePointerSwipe(carouselProjectEl, {
  onSwipeEnd: onSwipeCarouselProject,
});
useSwipe(carouselProjectEl, {
  onSwipeEnd: onSwipeCarouselProject,
});

// -------------------- Record Page List --------------------
const recordPageListEl = ref();
const onSwipePage = (e: any, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    currentDate.value = Utils.getStartOfDate(Utils.getDateAddDays(currentDate.value, 1));
  } else if (direction === "right") {
    currentDate.value = Utils.getStartOfDate(Utils.getDateAddDays(currentDate.value, -1));
  }
  forceUpdate.value++;
  setTimeout(() => {
    swipeEventStart.value = false;
  }, 200);
};
usePointerSwipe(recordPageListEl, {
  onSwipeEnd: onSwipePage,
});
useSwipe(recordPageListEl, {
  onSwipeEnd: onSwipePage,
});

// -------------------- 建立/編輯記帳紀錄 --------------------
const currentTxn = reactive<TxnHeader>(new TxnHeader());
const showEditiableTxnModal = ref(false);
const openCreateTxnModal = () => {
  const initialDate = Utils.isSameDate(new Date(), currentDate.value)
    ? new Date()
    : currentDate.value;
  currentTxn.cloneFrom(new TxnHeader().putDatetime(initialDate));
  showEditiableTxnModal.value = true;
};
const openEditTxnModal = (txn: TxnHeader) => {
  currentTxn.cloneFrom(txn);
  showEditiableTxnModal.value = true;
};

// -------------------- 確認更新記帳紀錄視窗(追加詢問是否更新未發生的週期事件) --------------------
const showConfirmUpsertTxnAndPeriodicModal = ref(false);
const doSubmitTxn = async (upsertPeriodic: boolean) => {
  showConfirmUpsertTxnAndPeriodicModal.value = false;
  // 建立/編輯記帳紀錄
  showLoadingModal!.value = true;
  await useApiPost(TxnHeader.API_UPSERT, {
    txnHeader: currentTxn.putUid(firebaseUser.value?.uid).toJson(),
    deleteTxnDetailIds: currentTxn.deleteTxnDetails.map((item) => item.id),
    upsertTxnDetails: currentTxn.txnDetails.map((item) => item.toJson()),
    periodic:
      currentTxn.periodic === null ? undefined : currentTxn.periodic.toJson(),
    upsertPeriodic: upsertPeriodic,
  });
  // 重新取得所有資料
  doGetAllData();
  console.log(currentTxn);
  showLoadingModal!.value = false;
  showEditiableTxnModal.value = false;
};
const openConfirmUpsertTxnAndPeriodicModal = () => {
  // 檢查資料
  const message = currentTxn.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 更新週期事件明細
  currentTxn.setPeriodic(currentTxn.periodic);
  // 詢問是否更新週期性事件
  if (currentTxn.periodic_id !== null && currentTxn.periodic !== null) {
    showConfirmUpsertTxnAndPeriodicModal.value = true;
  } else {
    doSubmitTxn(false);
  }
};
const confirmUpsertTxnAndPeriodicModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "exclamation-triangle"])
    .withActions([
      {
        text: t("title.no"),
        style: "action-btn-primary",
        onClick: () => doSubmitTxn(false),
      },
      {
        text: t("title.yes"),
        style: "action-btn-primary",
        onClick: () => doSubmitTxn(true),
      },
    ])
);

// -------------------- 確認更新記帳紀錄視窗(追加詢問是否刪除未發生的週期事件) --------------------
const showConfirmDeleteTxnAndPeriodicModal = ref(false);
const doDeleteTxn = async (deletePeriodic: boolean) => {
  showConfirmDeleteTxnAndPeriodicModal.value = false;
  // 刪除記帳紀錄
  showLoadingModal!.value = true;
  await useApiPost(TxnHeader.API_DELETE, {
    txnHeader: currentTxn.putUid(firebaseUser.value?.uid).toJson(),
    deletePeriodic: deletePeriodic,
  });
  // 重新取得所有資料
  doGetAllData();
  console.log(currentTxn);
  showLoadingModal!.value = false;
  showEditiableTxnModal.value = false;
  showConfirmDeleteTxnModal.value = false;
};
const openConfirmDeleteTxnAndPeriodicModal = () => {
  showConfirmDeleteTxnModal.value = false;
  // 更新週期事件明細
  currentTxn.setPeriodic(currentTxn.periodic);
  // 詢問是否刪除週期性事件
  if (currentTxn.periodic_id !== null && currentTxn.periodic !== null) {
    showConfirmDeleteTxnAndPeriodicModal.value = true;
  } else {
    doDeleteTxn(false);
  }
};
const confirmDeleteTxnAndPeriodicModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "exclamation-triangle"])
    .withActions([
      {
        text: t("title.no"),
        style: "action-btn-primary",
        onClick: () => doDeleteTxn(false),
      },
      {
        text: t("title.yes"),
        style: "action-btn-primary",
        onClick: () => doDeleteTxn(true),
      },
    ])
);

// -------------------- 確認刪除記帳紀錄視窗 --------------------
const showConfirmDeleteTxnModal = ref(false);
const confirmDeleteTxnModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "exclamation-triangle"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: () => showConfirmDeleteTxnModal.value = false,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-accent",
        onClick: openConfirmDeleteTxnAndPeriodicModal,
      },
    ])
);

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doGetAllData,
  },
];
</script>

<style lang="scss" scoped>
.list-view {
  height: calc(100dvh - 150px);
  overflow-y: auto;
}
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .carousel-project-indicator {
      width: 5px;
      height: 5px;
      margin: 0 2px;
      border-radius: 0.25rem;
      background-color: rgba(map-get($colors, fg-gray), 40%) !important;

      &.active {
        background-color: map-get($colors, fg-gray) !important;
      }
    }
  }
}
</style>