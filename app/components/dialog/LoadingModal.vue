<template>
  <TemplateModal
    v-if="globalLoadingState.show"
    :title="translatedTitle"
    :icon="globalLoadingState.icon ?? undefined"
  >
    <template #content>
      <div class="flex flex-col items-center gap-3 py-4">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
        <p v-if="translatedText" class="text-sm text-muted">{{ translatedText }}</p>
        <UProgress v-if="globalLoadingState.progress" :model-value="globalLoadingState.progress" />
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
const { t: $t } = useI18n()
const { useGlobalLoadingState } = useStates()

const globalLoadingState = useGlobalLoadingState()

const translatedTitle = computed(() => {
  if (!globalLoadingState.value.title) {
    return undefined
  }
  return $t(globalLoadingState.value.title)
})

const translatedText = computed(() => {
  if (!globalLoadingState.value.text) {
    return undefined
  }
  return $t(globalLoadingState.value.text)
})
</script>
