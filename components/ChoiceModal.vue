<template>
  <TemplateModal :modal-data="modalData">
    <div
      v-for="item in modalData.filteredItems()"
      :key="item.value"
      class="d-grid gap-2 mb-2"
    >
      <button
        class="btn fw-700 dialog-btn-primary"
        @click="() => modalData.onItemSelected(item)"
      >
        {{ item.text }}
      </button>
    </div>
  </TemplateModal>
</template>

<script lang="ts" setup>
import ModalData from "~/models/modal_data";

const props = withDefaults(
  defineProps<{
    modalData: ModalData;
  }>(),
  {}
);
</script>
