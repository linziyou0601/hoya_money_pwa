<template>
  <DialogBaseYesNoModal
    v-if="globalYesNoState.show"
    :icon="globalYesNoState.icon ?? undefined"
    :title="translatedTitle"
    :message="translatedText"
    :main-action-color="globalYesNoState.mainActionColor ?? 'blue'"
    :secondary-action-color="globalYesNoState.secondaryActionColor ?? 'gray'"
    @cancel="globalYesNoState.cancelAction?.()"
    @confirm="globalYesNoState.confirmAction?.()"
  />
</template>

<script lang="ts" setup>
const { t: $t } = useI18n()
const { useGlobalYesNoState } = useStates()

const globalYesNoState = useGlobalYesNoState()

const translatedTitle = computed(() => {
  if (!globalYesNoState.value.title) {
    return undefined
  }
  return $t(globalYesNoState.value.title)
})

const translatedText = computed(() => {
  if (!globalYesNoState.value.text) {
    return undefined
  }
  return $t(globalYesNoState.value.text)
})
</script>
