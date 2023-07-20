<template>
  <TemplateModal :modal-data="modalData">
    <EditableTxnFilterCriterionSlot
      :txn-filter-criterion="editableTxnFilterCriterion"
    />
  </TemplateModal>
</template>
      
<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();

import TxnFilterCriterion from "~/models/db/txn_filter_criterion";
import ModalData from "~/models/modal_data";

const props = withDefaults(
  defineProps<{
    txnFilterCriterion: TxnFilterCriterion;
    onSubmit: (txnFilterCriterion: TxnFilterCriterion) => void;
    onClose: () => void;
  }>(),
  {}
);

const editableTxnFilterCriterion = reactive<TxnFilterCriterion>(
  TxnFilterCriterion.fromJson(props.txnFilterCriterion.toJson())
);

// -------------------- Choose Modal --------------------
const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.filter_criterion"))
    .withIcon(["fas", "filter"])
    .withActions([
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => {
          props.onSubmit(editableTxnFilterCriterion);
        },
      },
    ])
);
</script>

  