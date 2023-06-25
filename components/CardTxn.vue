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
          <div class="col-auto p-0 mx-2">
            <DynamicFontDiv
              class="text-end df-h5 lh-3 fw-700 text-nowrap"
              :class="txnInfoInterface.getAmountColor()"
            >
              {{ txnInfoInterface.getCurrencyWithAmount() }}
            </DynamicFontDiv>
          </div>
        </div>
        <div class="row flex-nowrap p-0 mx-1 align-items-center">
          <div class="col p-0 m-0">
            <SlidableFontRow
              :text-style="'text-gray fs-h6 lh-4 cursor-pointer'"
              :content="txnInfoInterface.getComment()"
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
const { locale, t } = useI18n();

import TxnInfoInterface from "~/models/txn_info_interface";
import TagTextInterface from "~/models/tag_text_interface";

const props = withDefaults(
  defineProps<{
    txnInfoInterface: TxnInfoInterface;
  }>(),
  {}
);

const tags: ComputedRef<TagTextInterface[]> = computed(() => {
  const projectTagList: TagTextInterface[] = props.txnInfoInterface
    .getProjectNameList()
    .map((projectName) => {
      return {
        type: "text",
        text: projectName,
        style: "fs-h7 lh-7 fw-500 tag-brown",
      };
    });
  const accountTagList: TagTextInterface[] = props.txnInfoInterface
    .getAccountNameList()
    .map((accountName) => {
      return {
        type: "text",
        text: accountName,
        style: "fs-h7 lh-7 fw-500 tag-blue",
      };
    });
  return [...projectTagList, ...accountTagList];
});
</script>

<style lang="scss" scoped>
.tag-col {
  max-width: 66%;
}
</style>