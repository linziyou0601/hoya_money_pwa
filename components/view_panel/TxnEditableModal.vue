<template>
  <ViewPanelTxnTemplateModal
    :icon-path="txnHeader.iconPath"
    :icon-color="txnHeader.iconColor"
    :title="txnHeader.getFullCategoryOrNameText(t)"
    :currency="txnHeader.settlementCurrency"
    :amount-color="txnHeader.getAmountColor()"
    :metric-amount-abs="Utils.metricPrefixFilter(txnHeader.getTotalAmountAbs())"
    :infomation-block-list="infomationBlockList"
    :txn-details="txnHeader.txnDetails"
    :on-close="onClose"
    :on-edit="!!onAfterChange ? openEditTxnModal : undefined"
    :on-copy="!!onAfterChange ? openCopyTxnModal : undefined"
    :actions="actions"
  />

  <!-- ------------------------------ Modal Area ------------------------------ -->
  <!-- EditiableTxnModal -->
  <EditableModal
    v-if="showEditiableTxnModal"
    :title="t(!!currentTxn.id ? 'title.record.edit' : 'title.record.create')"
    :on-submit="onConfirmUpsertTxnAndPeriodic"
    :on-delete="!!currentTxn.id ? () => onConfirmDeleteTxn() : undefined"
    :on-close-modal="() => (showEditiableTxnModal = false)"
  >
    <EditableRecordSlot :txn-header="currentTxn" />
  </EditableModal>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import ActionItem from "~/models/action_item";
import TxnHeader from "~/models/db/txn_header";

const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");
const onShowQuestionToDoModal = inject<
  (title: string, noAction: () => void, yesAction: () => void) => void
>("onShowQuestionToDoModal");

const props = withDefaults(
  defineProps<{
    txnHeader: TxnHeader;
    onClose: () => void;
    onAfterChange?: () => void;
    onRealize?: () => void;
  }>(),
  {}
);

/* ====================================================================================================
 * ViewPanelTxnTemplateModal
 * ==================================================================================================== */
// -------------------- 設定顯示資料 --------------------
const projectName: ComputedRef<string> = computed(() => {
  if (props.txnHeader.getProjectNameList().length > 1) {
    return t("title.record.info_view.multiple_projects", {
      count: props.txnHeader.getProjectNameList().length,
    });
  } else {
    return props.txnHeader.getProjectNameList()[0] ?? t("title.record.no_project");
  }
});

const periodicText: ComputedRef<string> = computed(() => {
  return (
    props.txnHeader.periodic?.getText(t) ?? t("title.record.periodic.text_once")
  );
});

const accountName: ComputedRef<string> = computed(() => {
  if (
    props.txnHeader.txnDetails.length === 1 &&
    props.txnHeader.txnDetails[0].outAccount !== null &&
    props.txnHeader.txnDetails[0].inAccount !== null
  ) {
    return (
      props.txnHeader.txnDetails[0].outAccount?.name +
      "\n→ " +
      props.txnHeader.txnDetails[0].inAccount?.name
    );
  } else if (props.txnHeader.getAccountNameList().length > 1) {
    return t("title.record.info_view.multiple_accounts", {
      count: props.txnHeader.getAccountNameList().length,
    });
  } else {
    return props.txnHeader.getAccountNameList()[0];
  }
});

const infomationBlockList: ComputedRef<{ [key: string]: string }[][]> = computed(() => {
  return [
    [
      {
        title: t("title.record.info_view.date"),
        content: Utils.yyyyMMddTextFilter(props.txnHeader.datetime),
      },
      {
        title: t("title.record.info_view.time"),
        content: Utils.HHmmssTextFilter(props.txnHeader.datetime),
      },
    ],
    [
      {
        title: t("title.record.info_view.project"),
        content: projectName.value,
      },
      {
        title: t("title.record.info_view.periodic"),
        content: periodicText.value,
      },
    ],
    [
      {
        title: t("title.record.info_view.account"),
        content: accountName.value,
      },
    ],
    [
      {
        title: t("title.record.info_view.comment"),
        content: props.txnHeader.comment === "" ? "　" : props.txnHeader.comment,
      }
    ]
  ]
})

const actions: ComputedRef<ActionItem[] | undefined> = computed(() => {
  if (!props.onRealize) {
    return undefined;
  }
  return [
    {
      text: t("title.record.realize"),
      style: "action-btn-primary",
      onClick: props.onRealize,
    },
  ];
});





/* ====================================================================================================
 * EditiableTxnModal
 * ==================================================================================================== */
// -------------------- 編輯記帳紀錄 --------------------
const currentTxn = reactive<TxnHeader>(new TxnHeader());
const showEditiableTxnModal = ref(false);
const openEditTxnModal = () => {
  const txnH: TxnHeader | undefined = props.txnHeader.id ? appDataBundle.value.txnHeaderMap[props.txnHeader.id] : undefined;
  if (!txnH) return;
  currentTxn.cloneFrom(txnH);
  showEditiableTxnModal.value = true;
};
const openCopyTxnModal = () => {
  currentTxn.cloneFrom(props.txnHeader);
  currentTxn.id = null;
  currentTxn.txnDetails.forEach((item) => (item.id = null));
  currentTxn.periodic_id = null;
  currentTxn.periodic = null;
  currentTxn.datetime = new Date();
  showEditiableTxnModal.value = true;
};

// -------------------- 確認更新記帳紀錄視窗(追加詢問是否更新未發生的週期事件) --------------------
const doSubmitTxn = async (upsertPeriodic: boolean) => {
  // 編輯記帳紀錄
  showLoadingModal!.value = true;
  // 更新週期事件明細
  if (currentTxn.periodic) {
    currentTxn.periodic.savedTxnHeader = currentTxn.toJsonForPeriodic();
  }
  // 發送請求
  await useApiPost(TxnHeader.API_UPSERT, {
    txnHeader: currentTxn.putUid(firebaseUser.value?.uid).toJson(),
    deleteTxnDetailIds: currentTxn.deleteTxnDetails.map((item) => item.id),
    upsertTxnDetails: currentTxn.txnDetails.map((item) => item.toJson()),
    periodic:
      currentTxn.periodic === null ? undefined : currentTxn.periodic.toJson(),
    upsertPeriodic: upsertPeriodic,
  });
  // 關閉視窗
  showLoadingModal!.value = false;
  showEditiableTxnModal.value = false;
  // 執行後續動作
  props.onClose();
  props.onAfterChange?.();
};
const onConfirmUpsertTxnAndPeriodic: () => void = () => {
  // 檢查資料
  const message = currentTxn.validate(t);
  if (message) return (confirmMessageText!.value = message);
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
  // 關閉視窗
  showLoadingModal!.value = false;
  showEditiableTxnModal.value = false;
  // 執行後續動作
  props.onClose();
  props.onAfterChange?.();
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
</script>
