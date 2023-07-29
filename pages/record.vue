<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- ---------------------------------------- Header ---------------------------------------- -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- ---------------------------------------- Calendar ---------------------------------------- -->
    <div class="d-flex d-lg-none row m-0">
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

    <!-- ---------------------------------------- Content ---------------------------------------- -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <!-- -------------------- Content[LG] - Calendar Col -------------------- -->
      <div class="d-none d-lg-block col-6 mt-2">
        <Calendar
          :key="forceUpdate"
          :bi-week="biWeek"
          :selected-date="selectedDate"
          :on-bi-week-changed="onBiWeekChanged"
          :on-selected-date-changed="onSelectedDateChanged"
        />
      </div>

      <!-- -------------------- Content[LG] - Record Col -------------------- -->
      <div class="col-12 col-lg-6 d-flex flex-column p-0 m-0 h-100">
        <!-- -------------------- Carousel Projects -------------------- -->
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
              @swiper="(swiper) => (carouselProjectController = swiper)"
              @slideChange="
                (swiper) => (carouselProjectIndex = swiper.realIndex)
              "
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

        <!-- -------------------- Carousel Indicator -------------------- -->
        <div
          v-if="carouselProjectList?.length > 0"
          class="row flex-nowrap justify-content-center p-0 mx-0 mb-1"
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

        <!-- -------------------- Unrealized Record List -------------------- -->
        <div v-if="todayUnrealizedTxnHeaders?.length > 0" class="row mx-3 mb-1">
          <div class="col fs-h6 fw-500 text-secondary p-0">
            {{ t("title.record.periodic_event") }}
          </div>
        </div>
        <div ref="unrealizedRecordPageListEl" class="row p-0 m-0">
          <div class="col-12 p-0 m-0">
            <CardTxn
              v-for="(txnHeader, index) in todayUnrealizedTxnHeaders"
              :key="index"
              :txn-info-interface="txnHeader"
              class="mb-2 cursor-pointer"
              @click="() => openViewPanelTxnEditableModal(txnHeader)"
            />
          </div>
        </div>

        <!-- -------------------- Record List -------------------- -->
        <div class="row mx-3 mb-1">
          <div class="col fs-h6 fw-500 text-secondary p-0">
            {{ t("title.record.record_of_the_day") }}
          </div>
          <div class="col fs-h6 fw-500 text-end p-0">
            <SlidableTagRow 
              class="align-items-center justify-content-end"
              :tags="todayTxnNetAmountTags"
            />
          </div>
        </div>
        <div ref="recordPageListEl" class="row flex-grow-1 p-0 m-0">
          <div class="col-12 p-0 m-0">
            <CardTxn
              v-for="(txnHeader, index) in todayTxnHeaders"
              :key="index"
              :txn-info-interface="txnHeader"
              class="mb-2 cursor-pointer"
              @click="() => openViewPanelTxnEditableModal(txnHeader)"
            />
          </div>
          <CardBottomPlaceholder />
        </div>
      </div>
    </div>

    <!-- ---------------------------------------- Footer ---------------------------------------- -->
    <div class="footer d-block d-md-none">
      <AppFooter :on-click-main="openCreateTxnModal" />
    </div>

    <!-- ---------------------------------------- Footer ---------------------------------------- -->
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
    <!-- AnnouncementModal -->
    <InfoAnnouncementModal
      v-if="showAnnouncementModal"
      :on-close="onCloseAnnouncementModal"
    />

    <!-- EditiableTxnModal -->
    <EditableModal
      v-if="showEditiableTxnModal"
      :title="t('title.record.create')"
      :on-submit="doSubmitInsertTxn"
      :on-close="() => (showEditiableTxnModal = false)"
    >
      <EditableRecordSlot :txn-header="currentTxn" />
    </EditableModal>

    <!-- ViewPanelTxnEditableModal -->
    <ViewPanelTxnEditableModal
      v-if="showViewPanelTxnEditableModal"
      :txn-header="currentTxn"
      :on-close="() => (showViewPanelTxnEditableModal = false)"
      :on-txn-change="!!currentTxn.id ? doGetAllData : undefined"
      :on-realize="!!currentTxn.id ? undefined : onConfirmRealizeTxn"
    />

    <!-- ViewPanelRangedTxnInfoModal -->
    <ViewPanelTxnSearchModal
      v-if="showViewPanelTxnSearchModal"
      :on-txn-change="doGetAllData"
      :on-close="() => (showViewPanelTxnSearchModal = false)"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["direct-path-to", "auth"],
});

import Utils from "~/models/utils";
import { Controller } from "swiper";
import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useDb } = useStates();
const firebaseUser = useFirebaseUser();
const db = useDb();

import HeaderIcon from "~/models/header_icon";
import TxnHeader from "~/models/db/eo/txn_header";
import TxnDao from "~/models/db/dao/txn_dao";
import TagTextInterface from "~/models/tag_text_interface";

// -------------------- 頁面全域 --------------------
const doGetAllData = inject<(callback?: () => void) => void>("doGetAllData");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowQuestionToDoModal = inject<
  (title: string, noAction: () => void, yesAction: () => void) => void
>("onShowQuestionToDoModal");

const forceUpdate = ref(0);

// -------------------- 日曆所需資料 --------------------
const biWeek = ref(true);
const selectedDate = ref(new Date());
const onBiWeekChanged = (b: boolean) => biWeek.value = b;
const onSelectedDateChanged = (d: Date) => selectedDate.value = d;

// -------------------- Carousel Project --------------------
const carouselProjectList = computed(() => {
  return db.value.projectDao.getGrouped(selectedDate.value)["進行中"];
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
const unrealizedRecordPageListEl = ref();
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
usePointerSwipe(unrealizedRecordPageListEl, {
  onSwipeEnd: onSwipePage,
});
useSwipe(unrealizedRecordPageListEl, {
  onSwipeEnd: onSwipePage,
});
usePointerSwipe(recordPageListEl, {
  onSwipeEnd: onSwipePage,
});
useSwipe(recordPageListEl, {
  onSwipeEnd: onSwipePage,
});

// -------------------- AnnouncementModal --------------------
const showAnnouncementModal = ref(false);
const onShowAnnouncementModal = () => {
  showAnnouncementModal.value = true;
};
const onCloseAnnouncementModal = () => {
  showAnnouncementModal.value = false;
};


// -------------------- 取得記帳紀錄 --------------------
// 取得今天的記帳紀錄
const todayTxnHeaders: ComputedRef<TxnHeader[]> = computed(() => {
  return db.value.txnDao.getByDate(Utils.yyyyMMddTextFilter(selectedDate.value));
});
// 取得今天未實現的週期性記帳紀錄
const todayUnrealizedTxnHeaders: ComputedRef<TxnHeader[]> = computed(() => {
  const unrealizedTxnHeaders = db.value.periodicDao.getUnrealizedTxnHeaders(
    Utils.getStartOfDate(selectedDate.value),
    t
  );
  const periodicIds = todayTxnHeaders.value?.map((item) => item.periodic_id).filter((item) => item !== null);
  return unrealizedTxnHeaders.filter((item) => !periodicIds?.includes(item.periodic_id));
});
// 今天的記帳紀錄的淨值
const todayTxnNetAmount = computed(() => {
  const currency: string = db.value.userDao.userData.currency ?? "TWD";
  const rateFunc: (fromCurrency: string) => number = (fromCurrency) => Utils.getRate(db.value.cachedDao.cacheRateMap, fromCurrency, currency);
  return todayTxnHeaders.value
    ?.map((item) => item.getTotalAmount() * rateFunc(item.settlementCurrency))
    .reduce((a, b) => a + b, 0) ?? 0;
});
const todayTxnNetAmountTags = computed<TagTextInterface[]>(() => {
  return [{
      type: 'text',
      text: Utils.currencyWithAmountTextFilter(db.value.userDao.userData.currency ?? "TWD", todayTxnNetAmount.value),
      style: `fs-h7 lh-7 fw-500 ${Utils.getAmountTagColorByAmount(todayTxnNetAmount.value)}`,
  }]
});


// -------------------- 顯示記帳紀錄資訊視窗 --------------------
const currentTxn = reactive<TxnHeader>(new TxnHeader());
const showViewPanelTxnEditableModal = ref(false);
const openViewPanelTxnEditableModal = (txn: TxnHeader) => {
  currentTxn.cloneFrom(txn);
  showViewPanelTxnEditableModal.value = true;
};

// -------------------- 建立記帳紀錄 --------------------
const showEditiableTxnModal = ref(false);
const openCreateTxnModal = () => {
  const initialDate = Utils.isSameDate(new Date(), selectedDate.value)
    ? new Date()
    : selectedDate.value;
  currentTxn.cloneFrom(new TxnHeader().putDatetime(initialDate));
  showEditiableTxnModal.value = true;
};

// -------------------- 確認建立記帳紀錄視窗 --------------------
const doSubmitInsertTxn = async () => {
  // 檢查資料
  const message = currentTxn.validate(t);
  if (message) return (confirmMessageText!.value = message);

  // 建立記帳紀錄
  showLoadingModal!.value = true;
  // 更新週期事件明細
  if (currentTxn.periodic) {
    currentTxn.periodic.savedTxnHeader = currentTxn.toJsonForPeriodic();
  }
  // 發送請求
  await useApiPost(TxnDao.API_UPSERT, {
    txnHeader: currentTxn.putUid(firebaseUser.value?.uid).toJson(),
    deleteTxnDetailIds: currentTxn.deleteTxnDetails.map((item) => item.id),
    upsertTxnDetails: currentTxn.txnDetails.map((item) => item.toJson()),
    periodic:
      currentTxn.periodic === null ? undefined : currentTxn.periodic.toJson(),
    upsertPeriodic: false,
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableTxnModal.value = false;
  doGetAllData!();
};

// -------------------- 實現記帳紀錄 --------------------
const onConfirmRealizeTxn: () => void = () => {
  onShowQuestionToDoModal?.(
    t("message.confirm_periodic_realize_text"),
    () => {},
    () => {
        showViewPanelTxnEditableModal.value = false;
        // 更新週期事件明細
        currentTxn.datetime = selectedDate.value;
        // 實現週期性事件
        doSubmitInsertTxn();
    }
  );
};

// -------------------- 搜尋頁面 --------------------
const showViewPanelTxnSearchModal = ref(false);
const openViewPanelTxnSearchModal = () => {
  showViewPanelTxnSearchModal.value = true;
};

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "bell"],
    onClick: onShowAnnouncementModal,
  },
  {
    icon: ["fas", "search"],
    onClick: openViewPanelTxnSearchModal,
  },
];
</script>

<style lang="scss" scoped>
.list-view {
  height: 100dvh;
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