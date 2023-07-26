<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader
        class="d-block d-md-none"
        :on-back-click="() => navigateTo('/setting')"
        :header-icons="headerButtonList"
      />
      <AppHeader class="d-none d-md-block" :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-4 list-view">
      <!-- ---------------------------------------- Report Card ---------------------------------------- -->
      <div class="d-block d-md-none col-12 p-0 m-0">
        <div
          class="row justify-content-center align-items-center p-0 mx-0 mb-2"
        >
          <!-- -------------------- 左側工具列表 -------------------- -->
          <div class="col p-0 ms-3 me-0">
            <span class="me-2 cursor-pointer" @click="previousLabel">
              <client-only>
                <font-awesome-icon :icon="['fas', 'square-caret-left']" />
              </client-only>
            </span>
          </div>
          <!-- -------------------- 中央工具列表 -------------------- -->
          <div
            class="col-auto text-content fs-5 fw-700 cursor-pointer"
            @click="openChooseReportModal"
          >
            {{ reportData.rowTitleHierarchy.name }}
          </div>
          <!-- -------------------- 右側工具列表 -------------------- -->
          <div class="col p-0 ms-0 me-3 text-end">
            <span class="me-2 cursor-pointer" @click="nextLabel">
              <client-only>
                <font-awesome-icon :icon="['fas', 'square-caret-right']" />
              </client-only>
            </span>
          </div>
        </div>

        <CardReportUnit
          :report-unit="reportUnit"
          :report-unit-positions="reportUnitPositions"
          :label-title="reportData.title"
          :label="reportLabel"
          :edit-click="openEditReportCriterionModal"
          :copy-click="openCopyReportCriterionModal"
        />
        <CardBottomPlaceholder />
      </div>

      <!-- ---------------------------------------- Report Table ---------------------------------------- -->
      <div class="d-none d-md-block col-12">
        <ReportTable
          :previous-period="previousPeriod"
          :next-period="nextPeriod"
          :collapse="collapse"
          :expand="expand"
          :report-data="reportData"
          :title-click="openChooseReportModal"
          :edit-click="openEditReportCriterionModal"
          :copy-click="openCopyReportCriterionModal"
        />
      </div>
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter />
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />

    <!-- EditiableReportCriterionModal -->
    <EditableModal
      v-if="showEditiableReportCriterionModal"
      :title="
        t(
          !!currentReportCriterion.id
            ? !readonly
              ? 'title.report.edit'
              : 'title.report.readonly'
            : 'title.report.create'
        )
      "
      :on-submit="
        !readonly || !currentReportCriterion.id
          ? doSubmitReportCriterion
          : undefined
      "
      :on-delete="
        !readonly && !!currentReportCriterion.id
          ? onConfirmDeleteReportCriterion
          : undefined
      "
      :on-close="() => (showEditiableReportCriterionModal = false)"
    >
      <EditableReportCriterionSlot :report-criterion="currentReportCriterion" />
    </EditableModal>
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["direct-path-to", "auth"],
});

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useDb } = useStates();
const firebaseUser = useFirebaseUser();
const db = useDb();

import ReportCriterion from "~/models/db/eo/report_criterion";
import ReportData from "~/models/db/report_data";
import ReportGroupData from "~/models/db/report_group_data";
import ReportGenerator from "~/models/db/report_generator";
import HeaderIcon from "~/models/header_icon";
import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";
import ReportCriterionDao from "~/models/db/dao/report_criterion_dao";

// -------------------- 頁面全域 --------------------
const doGetAllData = inject<(callback?: () => void) => void>("doGetAllData");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");

const doPageGetAllData = async () => {
  doGetAllData!(reloadPageData);
};

// -------------------- 頁面資料 --------------------
const currentReportCriterionId = ref<string>(
  db.value.reportCriterionDao.getAll()[0].id!
);
const reportLabelIndex = ref<number>(0);
const reportUnitPositions = reactive<number[]>([]);
const reportHideDepth = ref<number>(0);
const reportBaseDate = ref<Date>(new Date());
const readonly = computed<boolean>(() => currentReportCriterionId.value?.startsWith("DEFAULT") ?? false);
const reportLabel = computed<string>(() => reportData.value.labels[reportLabelIndex.value]);
const reportUnit = computed<ReportGroupData>(() => reportData.value.rawData[reportLabelIndex.value]);
const reportData = computed<ReportData>(() => {
  const reportGenerator: ReportGenerator =
    db.value.reportCriterionDao.getGenerator(currentReportCriterionId.value, t);
  return reportGenerator
    .withBaseDate(reportBaseDate.value)
    .withHideDepth(reportHideDepth.value)
    .getReportData();
});
const updatePageReportCriterion = () => {
  currentReportCriterionId.value = currentReportCriterion.id!;
  reportLabelIndex.value = currentReportCriterion.getTodayLabelIndex();
  reportUnitPositions.length = 0;
}

// -------------------- 報表切換設定 --------------------
const previousPeriod = () => {
  reportBaseDate.value = currentReportCriterion.getPreviousPeriod(
    reportBaseDate.value
  );
};
const nextPeriod = () => {
  reportBaseDate.value = currentReportCriterion.getNextPeriod(
    reportBaseDate.value
  );
};
const previousLabel = () => {
  if (reportLabelIndex.value === 1) {
    previousPeriod();
    reportLabelIndex.value = reportData.value.labels.length - 1;
  } else {
    reportLabelIndex.value--;
  }
};
const nextLabel = () => {
  if (reportLabelIndex.value === reportData.value.labels.length - 1) {
    nextPeriod();
    reportLabelIndex.value = 1;
  } else {
    reportLabelIndex.value++;
  }
};
const collapse = () => {
  reportHideDepth.value = Math.min(
    reportHideDepth.value + 1,
    currentReportCriterion.getMaxDepth()
  );
};
const expand = () => {
  reportHideDepth.value = Math.max(reportHideDepth.value - 1, 0);
};

// -------------------- Choose Data List --------------------
const reportItems = ref<ChoiceItem[]>([]);
const refreshReportItems = () => {
  reportItems.value = db.value.reportCriterionDao.getAll().map((reportCriterion) => ({
    value: reportCriterion.id,
    text: reportCriterion.hierarchy.name,
  }))
}

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const currentReportCriterion = reactive<ReportCriterion>(new ReportCriterion());
const onChooseReport: (item: ChoiceItem) => void = (item) => {
  showLoadingModal!.value = true;
  currentReportCriterion.cloneFrom(db.value.reportCriterionDao.get(item.value)!);
  updatePageReportCriterion();
  showLoadingModal!.value = false;
  showChooseModal.value = false;
}
const openChooseReportModal = () => {
  choiceModalData
    .withIcon(["fas", "square-poll-horizontal"])
    .withTitle(t("dialog_title.choose_report"))
    .withItems(reportItems.value)
    .withOnItemSelected(onChooseReport)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- 建立/編輯報表 --------------------
const showEditiableReportCriterionModal = ref(false);
const openCreateReportCriterionModal = () => {
  currentReportCriterion.cloneFrom(new ReportCriterion());
  showEditiableReportCriterionModal.value = true;
};
const openEditReportCriterionModal = () => {
  currentReportCriterion.cloneFrom(
    db.value.reportCriterionDao.get(currentReportCriterionId.value)!
  );
  showEditiableReportCriterionModal.value = true;
};
const openCopyReportCriterionModal = () => {
  currentReportCriterion.cloneFrom(
    db.value.reportCriterionDao.get(currentReportCriterionId.value)!
  );
  currentReportCriterion.id = null;
  showEditiableReportCriterionModal.value = true;
};
const doSubmitReportCriterion = async () => {
  // 檢查資料
  const message = currentReportCriterion.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 建立/編輯報表
  showLoadingModal!.value = true;
  await useApiPost(ReportCriterionDao.API_UPSERT, {
    reportCriterion: currentReportCriterion
      .putUid(firebaseUser.value?.uid)
      .toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableReportCriterionModal.value = false;
  doPageGetAllData();
};

// -------------------- 確認刪除報表視窗 --------------------
const doDeleteReportCriterion = async () => {
  // 刪除報表
  showLoadingModal!.value = true;
  await useApiPost(ReportCriterionDao.API_DELETE, {
    ReportCriterion: currentReportCriterion
      .putUid(firebaseUser.value?.uid)
      .toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableReportCriterionModal.value = false;
  doPageGetAllData();
};
const onConfirmDeleteReportCriterion: () => void = () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_report"),
    doDeleteReportCriterion
  );
};

// -------------------- 初始化頁面資料 --------------------
const reloadPageData = () => {
  refreshReportItems();
  onChooseReport(reportItems.value[0]);
};
reloadPageData();

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "plus"],
    onClick: openCreateReportCriterionModal,
  },
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doPageGetAllData,
  },
];
</script>

<style lang="scss" scoped>
.list-view {
  height: 100dvh;
  overflow-y: auto;
}
</style>
