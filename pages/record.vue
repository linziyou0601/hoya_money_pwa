<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Calendar -->
    <div class="row m-0">
      <div class="col-12 mt-2">
        <Calendar
          :key="forceUpdate"
          :bi-week="biWeek"
          :selected-date="selectedDate"
          :on-bi-week-changed="onBiWeekChanged"
          :on-selected-date-changed="onSelectedDateChanged"
        />
      </div>
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <div class="col-12 d-flex flex-column p-0 m-0 h-100">
        <!-- Carousel Projects -->
        <div v-if="carouselProjectList?.length > 0" class="row mx-3 mb-1">
          <div class="col fs-h6 fw-500 text-secondary p-0">
            {{ t("title.record.ongoing_project") }}
          </div>
        </div>

        <div class="row p-0 mx-0 mb-2">
          <div class="col p-0 m-0">
            <Swiper
              ref="carouselProjectEl"
              :slides-per-view="1"
              :space-between="20"
              :allow-touch-move="false"
              :modules="[Controller]"
              @swiper="(swiper) => carouselProjectController = swiper"
              @slideChange="(swiper) => carouselProjectIndex = swiper.realIndex"
            >
              <SwiperSlide
                v-for="(project, index) in carouselProjectList"
                :key="index"
              >
                <CardProject :project="project" :selected-date="selectedDate" />
              </SwiperSlide>
            </Swiper>
          </div>
        </div>

        <!-- Carousel Indicator -->
        <div
          v-if="carouselProjectList?.length > 0"
          class="row flex-nowrap justify-content-center p-0 mx-0 mb-2"
        >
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
        <div class="row mx-3 mb-1">
          <div class="col fs-h6 fw-500 text-secondary p-0">
            {{ t("title.record.record_of_the_day") }}
          </div>
        </div>
        <div ref="recordPageListEl" class="row flex-grow-1 p-0 m-0">
          <div class="col-12 p-0 m-0">
            <CardTxn
              v-for="(txnHeader, index) in appDataBundle.txnHeadersByDate[
                Utils.yyyyMMddTextFilter(selectedDate)
              ]"
              :key="index"
              :txn-info-interface="txnHeader"
              class="mb-2"
              @click="() => openViewTxnModal(txnHeader)"
              @touchend.stop="() => {}"
            />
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
      @submit="onConfirmUpsertTxnAndPeriodic"
      @delete="onConfirmDeleteTxn"
      @close-modal="() => (showEditiableTxnModal = false)"
    >
      <EditableRecordSlot :txn-header="currentTxn" />
    </EditableModal>

    <!-- ViewPanelTxnModal -->
    <ViewPanelTxnModal
      v-if="showViewPanelTxnModal"
      :txn-header="currentTxn"
      :on-close="() => (showViewPanelTxnModal = false)"
      :on-edit="openEditTxnModal"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import Utils from "~/models/utils";
import { Controller } from 'swiper';
import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useApiPost, useExRate } = useApi();
const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import AppDataBundle from "~/models/app_data_bundle";
import HeaderIcon from "~/models/header_icon";
import TxnHeader from "~/models/txn_header";

const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");
const onShowQuestionToDoModal = inject<
  (title: string, noAction: () => void, yesAction: () => void) => void
>("onShowQuestionToDoModal");

const forceUpdate = ref(0);
const biWeek = ref(true);
const selectedDate = ref(new Date());
const onBiWeekChanged = (b: boolean) => {
  biWeek.value = b;
};
const onSelectedDateChanged = (d: Date) => {
  selectedDate.value = d;
};

// -------------------- 取得所有資料 --------------------
const doGetAllData = async () => {
  appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {}),
    useExRate()
  );
};

// -------------------- Carousel Project --------------------
const carouselProjectList = computed(() => {
  return appDataBundle.value.getGroupedProjects(selectedDate.value)["進行中"];
});
const carouselProjectIndex = ref(0);
const carouselProjectEl = ref();
const carouselProjectController = ref();

// -------------------- Swipe Carousel Project --------------------
const swipeEventStart = ref(false);
const onSwipeProject = (e: any, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    carouselProjectController.value.slideNext();
  } else if (direction === "right") {
    carouselProjectController.value.slidePrev();
  }
  setTimeout(() => {
    swipeEventStart.value = false;
  }, 200);
};
usePointerSwipe(carouselProjectEl, {
  onSwipeEnd: onSwipeProject,
});
useSwipe(carouselProjectEl, {
  onSwipeEnd: onSwipeProject,
});

// -------------------- Swipe Record Page --------------------
const recordPageListEl = ref();
const onSwipePage = (e: any, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    onSelectedDateChanged(
      Utils.getStartOfDate(Utils.getDateAddDays(selectedDate.value, 1))
    );
  } else if (direction === "right") {
    onSelectedDateChanged(
      Utils.getStartOfDate(Utils.getDateAddDays(selectedDate.value, -1))
    );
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

// -------------------- 顯示記帳紀錄資訊視窗 --------------------
const currentTxn = reactive<TxnHeader>(new TxnHeader());
const showViewPanelTxnModal = ref(false);
const openViewTxnModal = (txn: TxnHeader) => {
  currentTxn.cloneFrom(txn);
  showViewPanelTxnModal.value = true;
};

// -------------------- 建立/編輯記帳紀錄 --------------------
const showEditiableTxnModal = ref(false);
const openCreateTxnModal = () => {
  const initialDate = Utils.isSameDate(new Date(), selectedDate.value)
    ? new Date()
    : selectedDate.value;
  currentTxn.cloneFrom(new TxnHeader().putDatetime(initialDate));
  showEditiableTxnModal.value = true;
};
const openEditTxnModal = () => {
  showViewPanelTxnModal.value = false;
  showEditiableTxnModal.value = true;
};

// -------------------- 確認更新記帳紀錄視窗(追加詢問是否更新未發生的週期事件) --------------------
const doSubmitTxn = async (upsertPeriodic: boolean) => {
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
  showLoadingModal!.value = false;
  showEditiableTxnModal.value = false;
};
const onConfirmUpsertTxnAndPeriodic: () => void = () => {
  // 檢查資料
  const message = currentTxn.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 更新週期事件明細
  currentTxn.setPeriodic(currentTxn.periodic);
  // 詢問是否更新週期性事件
  if (currentTxn.periodic_id !== null && currentTxn.periodic !== null) {
    onShowQuestionToDoModal?.(
      t("message.confirm_periodic_upsert_text"),
      () => doSubmitTxn(false),
      () => doSubmitTxn(true)
    );
  } else {
    doSubmitTxn(false);
  }
};

// -------------------- 確認更新記帳紀錄視窗(追加詢問是否刪除未發生的週期事件) --------------------
const doDeleteTxn = async (deletePeriodic: boolean) => {
  // 刪除記帳紀錄
  showLoadingModal!.value = true;
  await useApiPost(TxnHeader.API_DELETE, {
    txnHeader: currentTxn.putUid(firebaseUser.value?.uid).toJson(),
    deletePeriodic: deletePeriodic,
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showEditiableTxnModal.value = false;
};
const onConfirmDeleteTxnAndPeriodic: () => void = () => {
  // 更新週期事件明細
  currentTxn.setPeriodic(currentTxn.periodic);
  // 詢問是否刪除週期性事件
  if (currentTxn.periodic_id !== null && currentTxn.periodic !== null) {
    onShowQuestionToDoModal?.(
      t("message.confirm_periodic_delete_text"),
      () => doDeleteTxn(false),
      () => doDeleteTxn(true)
    );
  } else {
    doDeleteTxn(false);
  }
};

// -------------------- 確認刪除記帳紀錄視窗 --------------------
const onConfirmDeleteTxn: () => void = () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_record"),
    onConfirmDeleteTxnAndPeriodic
  );
};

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
  height: calc(100dvh - 300px);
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