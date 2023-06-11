<template>
  <div class="card-layout">
    <div class="card-slot-layout py-2 px-2">
      <div class="col mx-2">
        <div class="row">
          <SlidableFontDiv
            class="col-12"
            :text-style="`cursor-pointer ${item.style}`"
            :content="item.text"
          />
        </div>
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
