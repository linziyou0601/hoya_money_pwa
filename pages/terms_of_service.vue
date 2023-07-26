<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppFloatingHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 list-view">
      <div class="text-center fs-h3 fw-700 text-content mb-2">
        {{ t("title.terms_of_service") }}
      </div>

      <div class="px-4">
        <TextTreeTextList :text-items="termsOfService" />
      </div>
    </div>

    <CopyrightFooter />
  </div>
</template>
  
<script lang="ts" setup>
definePageMeta({
  middleware: ["direct-path-to"],
});

import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const termsOfService = computed(() => {
  const localeText = locale.value === "en" 
      ? "en" : locale.value === "zh-CN" 
          ? "zh_CN" : "zh_TW";
  return JsonDataBundle.termsOfService[localeText];
});
</script>

<style lang="scss" scoped>
.list-view {
  max-height: calc(100dvh - 6rem);
  padding: 0;
  margin: 1rem 0 0 0;
  overflow-y: auto;
}
</style>
