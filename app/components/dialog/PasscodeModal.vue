<template>
  <TemplateModal
    :icon="undefined"
    :title="titleText"
    :actions="[
      {
        label: $t('common.cancel'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => $emit('close')
      },
      {
        label: $t('common.confirm'),
        icon: 'i-heroicons-check-circle-solid',
        color: 'blue',
        onClick: () => onConfirm()
      }
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <div class="text-sm text-center">{{ descText }}</div>

        <UInput v-model="pin1" type="password" :placeholder="placeholderText" />
        <UInput v-model="pin2" type="password" :placeholder="confirmText" />

        <div v-if="message" class="text-xs text-error-600 text-center">{{ message }}</div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
const { t: $t } = useI18n()

// ---------- Properties ----------
const emit = defineEmits<{
  'close': []
  'confirm': [pin: string]
}>()

// ---------- Data ----------
const titleText = computed(() => $t('other.setting.security.lock.pin_title'))
const descText = computed(() => $t('other.setting.security.lock.pin_desc'))
const placeholderText = computed(() => $t('other.setting.security.lock.pin_placeholder'))
const confirmText = computed(() => $t('other.setting.security.lock.pin_confirm_placeholder'))
const pin1 = ref('')
const pin2 = ref('')
const message = ref('')

// ---------- Methods ----------
/**
 * 確認 PIN
 */
const onConfirm = () => {
  message.value = ''
  if (!/^\d{4,8}$/.test(pin1.value)) {
    message.value = $t('other.setting.security.lock.pin_rule') as string
    return
  }
  if (pin1.value !== pin2.value) {
    message.value = $t('other.setting.security.lock.pin_mismatch') as string
    return
  }
  emit('confirm', pin1.value)
}
</script>


