<template>
  <div class="card-layout">
    <div class="card-slot-layout">
      <div class="col-auto mx-2">
        <ColorableIcon
          class="cursor-pointer"
          :iconPath="category.iconPath"
          :backgroundColor="category.iconColor"
          :size="'50px'"
        />
      </div>
      <div class="col mx-1">
        <SlidableFontRow
          :text-style="'text-primary fs-h5 lh-4 fw-700 cursor-pointer'"
          :content="category.name"
        />
      </div>
      <div class="col mx-2">
        <SlidableFontRow
          class="mb-1"
          :text-style="'text-content text-end fs-h5 lh-4 fw-700 cursor-pointer'"
          :content="Utils.thousandTextFilter(budgetTotal - budgetUsed)"
        />
        <SlidableFontRow
          :text-style="'text-gray text-end fs-h7 lh-6 cursor-pointer'"
          :content="`${Utils.thousandTextFilter(
            budgetUsed
          )} / ${Utils.thousandTextFilter(budgetTotal)}`"
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";
import Category from "~/models/db/eo/category";

const props = withDefaults(
  defineProps<{
    category: Category;
    budgetTotal: number;
    budgetUsed: number;
  }>(),
  {}
);
</script>