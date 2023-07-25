<template>
  <TemplateModal :top-modal="true" :modal-data="modalData">
    <div class="col text-center px-4 m-0">
      <TextTreeTextList :text-items="termsOfService" />
    </div>
  </TemplateModal>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import ModalData from "~/models/modal_data";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const props = withDefaults(
  defineProps<{
    onClose: () => void;
  }>(),
  {}
);

const termsOfService = computed(() => {
  const localeText = locale.value === "en"
      ? 'en' : locale.value === "zh-CN"
      ? 'zh_CN' : 'zh_TW';
  return JsonDataBundle.termsOfService[localeText]
});

const localeActions = JsonDataBundle.localeList.map(e => ({
  text: e.text,
  style: 'action-btn-secondary alpha-50 fs-h7 fw-400',
  onClick: () => {
    locale.value = e.localeValue;
  },
}));

const modalData = computed(() =>
  new ModalData()
    .withTitle(t("title.terms_of_service"))
    .withIcon(["fas", "user-shield"])
    .withActions(localeActions)
    .withOnModalClose(props.onClose)
);
</script>
