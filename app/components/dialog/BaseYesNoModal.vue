<template>
  <TemplateModal
    :icon="icon"
    :title="title ?? $t('common.confirm')"
    :actions="[
      {
        label: $t('common.cancel'),
        icon: 'i-heroicons-x-circle-solid',
        color: secondaryActionColor,
        onClick: () => emit('cancel')
      },
      {
        label: $t('common.confirm'),
        icon: 'i-heroicons-check-circle-solid',
        color: mainActionColor,
        onClick: () => emit('confirm')
      }
    ]"
  >
    <template #content>
      <div v-if="message" class="flex flex-col gap-2">
        <div class="text-sm font-bold text-center">{{ message }}</div>
      </div>
      <slot />
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
const { t: $t } = useI18n()

interface Props {
  icon?: string
  title?: string
  message?: string
  mainActionColor?: 'gray' | 'blue' | 'red'
  secondaryActionColor?: 'gray' | 'blue' | 'red'
}
withDefaults(defineProps<Props>(), {
  icon: 'i-heroicons-question-mark-circle-solid',
  title: undefined,
  message: undefined,
  mainActionColor: 'blue',
  secondaryActionColor: 'gray'
});
const emit = defineEmits<{
  'cancel': []
  'confirm': []
}>();
</script>
