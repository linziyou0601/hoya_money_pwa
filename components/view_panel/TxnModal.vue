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
    :on-edit="onEdit"
    :actions="actions"
  />
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import ActionItem from "~/models/action_item";
import TxnHeader from "~/models/db/txn_header";

const props = withDefaults(
  defineProps<{
    txnHeader: TxnHeader;
    onClose: () => void;
    onEdit?: () => void;
    onRealize?: () => void;
  }>(),
  {}
);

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
</script>
