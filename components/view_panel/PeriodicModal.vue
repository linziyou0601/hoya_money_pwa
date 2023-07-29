<template>
  <ViewPanelTxnTemplateModal
    :top-modal="true"
    :icon-path="txnHeader.iconPath"
    :icon-color="txnHeader.iconColor"
    :title="txnHeader.getFullCategoryOrNameText(t)"
    :currency="txnHeader.settlementCurrency"
    :amount-color="txnHeader.getAmountColor()"
    :metric-amount-abs="Utils.metricPrefixFilter(txnHeader.getTotalAmountAbs())"
    :infomation-block-list="infomationBlockList"
    :txn-details="txnHeader.txnDetails"
    :on-delete="onDelete"
    :on-close="onClose"
  />
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import TxnHeader from "~/models/db/eo/txn_header";
import Periodic from "~/models/db/eo/periodic";

const props = withDefaults(
  defineProps<{
    periodic: Periodic;
    onDelete: () => void;
    onClose: () => void;
  }>(),
  {}
);

const txnHeader: ComputedRef<TxnHeader> = computed(() => {
  return db.value.periodicDao.getSavedTxnHeaderFromPeriodic(props.periodic, t);
});

const projectName: ComputedRef<string> = computed(() => {
  if (txnHeader.value.getProjectNameList().length > 1) {
    return t("title.record.info_view.multiple_projects", {
      count: txnHeader.value.getProjectNameList().length,
    });
  } else {
    return txnHeader.value.getProjectNameList()[0] ?? t("title.record.no_project");
  }
});

const accountName: ComputedRef<string> = computed(() => {
  if (
    txnHeader.value.txnDetails.length === 1 &&
    txnHeader.value.txnDetails[0].outAccount !== null &&
    txnHeader.value.txnDetails[0].inAccount !== null
  ) {
    return (
      txnHeader.value.txnDetails[0].outAccount?.name +
      "\n→ " +
      txnHeader.value.txnDetails[0].inAccount?.name
    );
  } else if (txnHeader.value.getAccountNameList().length > 1) {
    return t("title.record.info_view.multiple_accounts", {
      count: txnHeader.value.getAccountNameList().length,
    });
  } else {
    return txnHeader.value.getAccountNameList()[0];
  }
});

const infomationBlockList: ComputedRef<{ [key: string]: string }[][]> = computed(() => {
  return [
    [
      {
        title: t("title.record.info_view.periodic"),
        content: `${props.periodic.getText(t)}　${props.periodic.getUntilDateText(t)}`,
      },
    ],
    [
      {
        title: t("title.record.info_view.start_date"),
        content: Utils.yyyyMMddTextFilter(props.periodic.startDate),
      },
      {
        title: t("title.record.info_view.end_date"),
        content: props.periodic.getUntilDateText(t),
      },
    ],
    [
      {
        title: t("title.record.periodic.next"),
        content: props.periodic.getNextDateText() ?? t("title.record.periodic.finished"),
      },
      {
        title: t("title.record.info_view.project"),
        content: projectName.value,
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
        content: txnHeader.value.comment === "" ? "　" : txnHeader.value.comment,
      }
    ]
  ]
})
</script>
