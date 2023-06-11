<template>
  <div class="card-layout">
    <div class="card-slot-layout py-2 px-2">
      <div class="col mx-3">
        <div class="row">
          <SlidableFontDiv
            class="col-12"
            :text-style="`cursor-pointer text-content`"
            :content="name"
          />
        </div>
      </div>
      <div class="col-auto mx-2 d-flex">
        <client-only>
          <font-awesome-icon
            class="mx-auto cursor-pointer text-secondary"
            :icon="['fas', 'pen']"
            @click="onEdit"
          />
        </client-only>
      </div>
      <div class="col-auto mx-2 d-flex">
        <client-only>
          <font-awesome-icon
            class="mx-auto cursor-pointer text-secondary"
            :icon="['fas', 'trash']"
            @click="onDelete"
          />
        </client-only>
      </div>
    </div>
  </div>
</template>
  
  <script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    name: string;
    onEdit: () => void;
    onDelete: () => void;
  }>(),
  {}
);
</script>
