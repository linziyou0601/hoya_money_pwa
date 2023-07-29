<template>
  <TemplateModal :top-modal="true" :modal-data="modalData">
    <div class="col px-4 m-0 about-text">
      {{ t("message.about") }}
    </div>
  </TemplateModal>
</template>

<script lang="ts" setup>

import ModalData from "~/models/modal_data";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    onClose: () => void;
  }>(),
  {}
);

const modalData = computed(() =>
  new ModalData()
    .withTitle(t("title.setting.about"))
    .withIcon(["fas", "info-circle"])
    .withOnModalClose(props.onClose)
);
</script>

<style lang="scss" scoped>
.about-text {
  word-wrap: break-word;
  word-break: break-word;
  white-space: pre-wrap;
}
</style>
