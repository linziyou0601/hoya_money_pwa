<template>
  <TemplateModal :top-modal="true" :modal-data="modalData">
    <div class="col text-center">
      {{ message }}
    </div>
  </TemplateModal>
</template>

<script lang="ts" setup>
import ModalData from "~/models/modal_data";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    message: string;
    modalData: ModalData;
  }>(),
  {}
);
</script>
