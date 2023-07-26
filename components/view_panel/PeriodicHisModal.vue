<template>
  <ViewPanelTxnTemplateModal
    :icon-path="txnHeader.iconPath"
    :icon-color="txnHeader.iconColor"
    :title="txnHeader.getFullCategoryOrNameText(t)"
    :currency="txnHeader.settlementCurrency"
    :amount-color="txnHeader.getAmountColor()"
    :metric-amount-abs="Utils.metricPrefixFilter(txnHeader.getTotalAmountAbs())"
    :txn-headers="periodic.txnHeaders"
    :on-close="onClose"
    :on-txn-header-click="onTxnHeaderClick"
    :actions="actions"
  />
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import ActionItem from "~/models/action_item";
import TxnHeader from "~/models/db/eo/txn_header";
import Periodic from "~/models/db/eo/periodic";

const props = withDefaults(
  defineProps<{
    periodic: Periodic;
    onClose: () => void;
    onTxnHeaderClick: (txnHeader: TxnHeader) => void;
    onPeriodicClick: () => void;
  }>(),
  {}
);

const txnHeader: ComputedRef<TxnHeader> = computed(() => {
  return db.value.periodicDao.getSavedTxnHeaderFromPeriodic(props.periodic, t);
});
const actions: ComputedRef<ActionItem[]> = computed(() => {
  return [
    {
      text: t("title.record.periodic_info"),
      style: "action-btn-primary",
      onClick: props.onPeriodicClick,
    },
  ];
});
</script>
