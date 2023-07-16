<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-4">
      <div>
        <ReportTable
          :previous-period="perviousPeriod"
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
      :on-close-modal="() => (showEditiableReportCriterionModal = false)"
    >
      <EditableReportCriterionSlot :report-criterion="currentReportCriterion" />
    </EditableModal>
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useApiPost, useExRate } = useApi();
const { useFirebaseUser, useDb } = useStates();
const firebaseUser = useFirebaseUser();
const db = useDb();

import DB from "~/models/db/db";
import ReportCriterion from "~/models/db/report_criterion";
import ReportData from "~/models/db/report_data";
import ReportGenerator from "models/db/report_generator";
import HeaderIcon from "~/models/header_icon";
import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";

// -------------------- 頁面全域 --------------------
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");

const doGetAllData = async () => {
  showLoadingModal!.value = true;
  await db.value.getAllDataFromDb(
    useApiPost(DB.API_GET_ALL_DATA, {}),
    useExRate(),
    t
  );
  showLoadingModal!.value = false;
};

// -------------------- 頁面資料 --------------------
const currentReportCriterionId = ref<string>(
  db.value.reportCriterionDao.getAll()[0].id!
);
const reportHideDepth = ref<number>(0);
const reportBaseDate = ref<Date>(new Date());
const reportData = computed<ReportData>(() => {
  const reportGenerator: ReportGenerator =
    db.value.reportCriterionDao.getGenerator(currentReportCriterionId.value, t);
  return reportGenerator
    .withBaseDate(reportBaseDate.value)
    .withHideDepth(reportHideDepth.value)
    .getReportData();
});

// -------------------- 報表切換設定 --------------------
const collapse = () => {
  reportHideDepth.value = Math.min(
    reportHideDepth.value + 1,
    currentReportCriterion.getMaxDepth()
  );
};
const expand = () => {
  reportHideDepth.value = Math.max(reportHideDepth.value - 1, 0);
};
const perviousPeriod = () => {
  reportBaseDate.value = currentReportCriterion.getPreviousPeriod(
    reportBaseDate.value
  );
};
const nextPeriod = () => {
  reportBaseDate.value = currentReportCriterion.getNextPeriod(
    reportBaseDate.value
  );
};

// -------------------- Choose Data List --------------------
const reportItems: ComputedRef<ChoiceItem[]> = computed(() =>
  db.value.reportCriterionDao.getAll().map((reportCriterion) => ({
    value: reportCriterion.id,
    text: reportCriterion.hierarchy.name,
  }))
);

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const openChooseReportModal = () => {
  choiceModalData
    .withIcon(["fas", "file-invoice-dollar"])
    .withTitle(t("dialog_title.choose_report"))
    .withItems(reportItems.value)
    .withOnItemSelected((item) => {
      showLoadingModal!.value = true;
      (async () => {
        currentReportCriterionId.value = item.value;
        currentReportCriterion.cloneFrom(
          db.value.reportCriterionDao.get(item.value)!
        );
        showLoadingModal!.value = false;
      })();
      showChooseModal.value = false;
    })
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- 建立/編輯報表 --------------------
const readonly = computed(
  () => currentReportCriterionId.value.startsWith("DEFAULT") ?? false
);
const currentReportCriterion = reactive<ReportCriterion>(
  new ReportCriterion().cloneFrom(
    db.value.reportCriterionDao.get(currentReportCriterionId.value)!
  )
);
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
  await useApiPost(ReportCriterion.API_UPSERT, {
    reportCriterion: currentReportCriterion
      .putUid(firebaseUser.value?.uid)
      .toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableReportCriterionModal.value = false;
  doGetAllData();
};

// -------------------- 確認刪除報表視窗 --------------------
const doDeleteReportCriterion = async () => {
  // 刪除報表
  showLoadingModal!.value = true;
  await useApiPost(ReportCriterion.API_DELETE, {
    ReportCriterion: currentReportCriterion
      .putUid(firebaseUser.value?.uid)
      .toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableReportCriterionModal.value = false;
  doGetAllData();
};
const onConfirmDeleteReportCriterion: () => void = () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_report"),
    doDeleteReportCriterion
  );
};

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "plus"],
    onClick: openCreateReportCriterionModal,
  },
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doGetAllData,
  },
];
</script>

<style lang="scss" scoped>
</style>
