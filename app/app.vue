<template>
  <UApp>
    <div class="h-full">
      <NuxtRouteAnnouncer />
      <NuxtPage />
    </div>
  </UApp>
  <!-- 同步中 -->
  <div class="dynamic-island" :class="{ expanded: globalSyncingState.show }">
    <div class="island-content">
      <div class="animate-spin rounded-full h-3 w-3 border-b-1" />
      <span class="text-xs font-medium">{{ translatedSyncingText }}</span>
    </div>
  </div>
  <!-- 載入中 -->
  <DialogLoadingModal />
  <!-- 通知 -->
  <DialogNotifyModal />
  <!-- 確認 -->
  <DialogYesNoModal />
</template>

<script setup>
import { useHead } from '#app';

const { t: $t } = useI18n()

// 同步中狀態
const { useGlobalSyncingState } = useStates()
const globalSyncingState = useGlobalSyncingState()
const translatedSyncingText = computed(() => {
  if (!globalSyncingState.value.text) {
    return undefined
  }
  return $t(globalSyncingState.value.text)
})

useHead({
  bodyAttrs: {
    class: 'bg-mesh'
  }
});
</script>