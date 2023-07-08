<template>
  <div class="card-layout">
    <div class="card-slot-layout">
      <div class="col-auto mx-2">
        <ColorableIcon
          class="cursor-pointer"
          :iconPath="txnInfoInterface.getIconPath()"
          :backgroundColor="txnInfoInterface.getIconColor()"
          :size="'50px'"
        />
      </div>
      <div class="col p-0 m-0">
        <div class="row p-0 mx-0 align-items-center">
          <div class="col p-0 mx-1">
            <SlidableFontRow
              :text-style="'text-content fs-h5 lh-3 fw-700 cursor-pointer'"
              :content="txnInfoInterface.getFullCategoryOrNameText(t)"
            />
          </div>
          <div class="col p-0 mx-2">
            <SlidableFontRow
              :text-style="`text-end df-h5 lh-3 fw-700 ${txnInfoInterface.getAmountColor()}`"
              :content="txnInfoInterface.getCurrencyWithAmount()"
            />
          </div>
        </div>
        <div class="row p-0 mx-1 align-items-center">
          <div class="col p-0 m-0">
            <SlidableFontRow
              :text-style="'text-gray fs-h6 lh-4 cursor-pointer'"
              :content="`${periodic.getText(t)}　${periodic.getUntilDateText(t)}`"
            />
          </div>
          <div class="col-auto p-0 m-0 tag-col">
            <SlidableTagRow :tags="tags" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
  
<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useAppDataBundle } = useStates();
const appDataBundle = useAppDataBundle();

import TxnInfoInterface from "~/models/db/txn_info_interface";
import TxnHeader from "~/models/db/txn_header";
import Periodic from "~/models/db/periodic";
import TagTextInterface from "~/models/tag_text_interface";

const props = withDefaults(
  defineProps<{
    periodic: Periodic;
  }>(),
  {}
);

const txnInfoInterface: ComputedRef<TxnInfoInterface> = computed(() => {
  return appDataBundle.value.getSavedTxnHeaderFromPeriodic(props.periodic, t) as TxnInfoInterface;
});

const tags: ComputedRef<TagTextInterface[]> = computed(() => {
  if (props.periodic.getNextDate() === null) {
    return [];
  } else {
    return [{
      type: "text",
      text: t('title.record.periodic.next', { text: props.periodic.getNextDateText() }),
      style: "fs-h7 lh-7 fw-500 tag-brown",
    }];
  }
});
</script>

<style lang="scss" scoped>
.tag-col {
  max-width: 66%;
}
</style>
