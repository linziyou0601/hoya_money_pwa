<template>
  <TemplateModal
    v-if="globalNotifyState.show"
    :icon="globalNotifyState.icon ?? undefined"
    :title="translatedTitle"
    :actions="[
      {
        label: $t('common.confirm'),
        icon: 'i-heroicons-check-circle-solid',
        color: 'blue',
        onClick: () => globalNotifyState.confirmAction?.()
      }
    ]"
  >
    <template #content>
      <div v-if="translatedText" class="flex flex-col gap-2">
        <div class="text-sm font-bold text-center">{{ translatedText }}</div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
const { t: $t } = useI18n()
const { useGlobalNotifyState } = useStates()

const globalNotifyState = useGlobalNotifyState()

const translatedTitle = computed(() => {
  if (!globalNotifyState.value.title) {
    return undefined
  }
  return $t(globalNotifyState.value.title)
})

const translatedText = computed(() => {
  if (!globalNotifyState.value.text) {
    return undefined
  }
  return $t(globalNotifyState.value.text)
})
</script>
