<template>
  <div class="card-layout">
    <div class="card-slot-layout py-2 px-2">
      <div class="col mx-2">
        <SlidableFontRow
          :text-style="`fs-h5 lh-4 cursor-pointer ${item.style}`"
          :content="item.text"
        />
      </div>
      <div class="col-auto mx-2 d-flex">
        <client-only>
          <font-awesome-icon
            class="mx-auto cursor-pointer"
            :class="item.style"
            :icon="['fas', 'chevron-right']"
          />
        </client-only>
      </div>
    </div>
  </div>
</template>
  
  <script lang="ts" setup>
import ActionItem from "~/models/action_item";

const props = withDefaults(
  defineProps<{
    item: ActionItem;
  }>(),
  {}
);
</script>
