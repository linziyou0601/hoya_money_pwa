<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
const { locale } = useI18n()

const getLocale = computed(() => {
  return navigator.language.startsWith("en") ? "en" : navigator.language;
});

onMounted(() => {
    locale.value = getLocale.value;
});
</script>
