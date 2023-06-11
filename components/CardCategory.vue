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
      <div class="col mx-3">
        <SlidableFontDiv
          class="col-12"
          :text-style="'text-primary fs-h5 fw-700 cursor-pointer'"
          :content="category.name"
        />
      </div>
      <div class="col-auto mx-3">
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
import Category from "~/models/category";

const props = withDefaults(
  defineProps<{
    category: Category;
  }>(),
  {}
);
</script>