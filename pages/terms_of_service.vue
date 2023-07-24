<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-4">
      <div>
        <div class="text-center fs-h3 fw-700 text-content mb-2">
          {{ t("title.terms_of_service") }}
        </div>

        <div class="px-4 list-view">
          <TextTreeTextList :text-items="termsOfService" />
        </div>
      </div>
    </div>
  </div>
</template>
  
<script lang="ts" setup>
definePageMeta({
  middleware: ["direct-path-to"],
});

import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

import HeaderIcon from "~/models/header_icon";

const termsOfService = computed(() => {
  const localeText =
    locale.value === "en" ? "en" : locale.value === "zh-CN" ? "zh_CN" : "zh_TW";
  return JsonDataBundle.termsOfService[localeText];
});

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [];
</script>

<style lang="scss" scoped>
.list-view {
  max-height: calc(100dvh - 140px);
  overflow-y: auto;

  @media screen and (max-width: 768px) {
    max-height: calc(100dvh - 130px);
  }
}
</style>
