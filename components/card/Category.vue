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
          :text-style="'text-content fs-h5 lh-4 fw-700 cursor-pointer'"
          :content="category.name"
        />
      </div>
      <div v-if="amount !== undefined" class="col ms-3 me-2">
        <SlidableFontRow
          :text-style="`text-content fs-h5 fw-500 text-end`"
          :content="Utils.thousandTextFilter(amount ?? 0)"
        />
      </div>
      <div v-if="onMerge" class="col-auto ms-3 me-2">
        <client-only>
          <font-awesome-icon
            class="mx-auto cursor-pointer text-secondary"
            :icon="['fas', 'down-left-and-up-right-to-center']"
            @click.stop="onMerge(category)"
          />
        </client-only>
      </div>
      <div v-if="!(hideReorder ?? false)" class="col-auto ms-2 me-3">
        <client-only>
          <font-awesome-icon
            class="handle mx-auto cursor-pointer text-secondary"
            :icon="['fas', 'grip-vertical']"
          />
        </client-only>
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
    amount?: number;
    onMerge?: (category: Category) => void;
    hideReorder?: boolean;
  }>(),
  {}
);
</script>