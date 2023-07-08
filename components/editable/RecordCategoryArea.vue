<template>
  <div>
    <SlidingSegmentedRow
      class="mb-2"
      :current-value="categoryGroup"
      :children="categoryGroupItems"
      :on-value-changed="onCategoryGroupChanged"
    />

    <!-- Input - Category -->
    <div class="row p-0 mx-0 mb-3">
      <div id="category-grid-container">
        <div v-for="(item, index) in groupCategoryList" :key="index">
          <ColorableIcon
            class="cursor-pointer"
            :class="{
              'category-selected': item.id === currentTxnDetail.category_id,
            }"
            :iconPath="item.iconPath"
            :backgroundColor="item.iconColor"
            :size="'50px'"
            @click="() => onCategorySelected(item)"
          />
          <div class="col-12 pt-1">
            <SlidableFontRow
              :text-style="'fs-h7 lh-7 fw-500 text-content text-center'"
              :content="item.name"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale } = useI18n();
const { useAppDataBundle } = useStates();
const appDataBundle = useAppDataBundle();

import GroupItem from "~/models/group_item";
import Category from "~/models/db/category";
import TxnDetail from "~/models/db/txn_detail";

const props = withDefaults(
  defineProps<{
    currentTxnDetail: TxnDetail;
    categoryGroup: string;
    onCategoryGroupChanged: (value: string) => void;
    onCategorySelected: (category: Category) => void;
  }>(),
  {}
);

// -------------------- Segmented Data List --------------------
const categoryGroupItems: ComputedRef<GroupItem[]> = computed(() =>
  Object.values(JsonDataBundle.categoryGroupItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);

// -------------------- Choose Data List --------------------
const groupCategoryList = computed(() => {
  return appDataBundle.value.getGroupedCategories()[props.categoryGroup];
});
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    #category-grid-container {
      display: grid;
      grid-template-rows: repeat(2, 70px); /* Two rows each sized at 50px */
      grid-auto-columns: min-content; /* Automatically adjust column width based on content */
      grid-auto-flow: column; /* Place items in a column layout */
      overflow-x: auto; /* Enable horizontal scrolling */
      grid-gap: 10px 25px;
      padding: 0.25rem 0.5rem 0.5rem 0.5rem;

      &::-webkit-scrollbar {
        @media screen and (max-width: 768px) {
          display: none;
        }
      }
    }
  }
}
</style>
