<template>
  <TemplateModal
    v-if="isLocked"
    icon="i-heroicons-lock-closed-solid"
    :title="titleText"
    :actions="[
      {
        label: $t('other.setting.security.lock.unlock'),
        icon: 'i-heroicons-check-circle-solid',
        color: 'blue',
        onClick: () => handleUnlock()
      }
    ]"
    :z-index="9999"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <div class="text-sm text-center">{{ descText }}</div>

        <UInput v-model="pin" type="password" :placeholder="placeholderText" @keyup.enter="handleUnlock" />

        <div v-if="biometricEnabled" class="flex items-center justify-center">
          <UButton variant="ghost" @click="handleBiometric">{{ $t('other.setting.security.biometric') }}</UButton>
        </div>

        <div v-if="message" class="text-xs text-error-600 text-center">{{ message }}</div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
const { t: $t } = useI18n()
const { isLocked, tryUnlock, biometricEnabled, tryBiometricUnlock } = useAppLock()

// ---------- Data ----------
const titleText = computed(() => $t('other.setting.security.title'))
const descText = computed(() => $t('other.setting.security.auto_lock_desc'))
const placeholderText = computed(() => $t('other.setting.security.lock.pin_placeholder'))
const pin = ref('')
const message = ref('')

// ---------- Methods ----------
/**
 * 解鎖
 */
const handleUnlock = async () => {
  message.value = ''
  try {
    if (!pin.value) {
      message.value = $t('common.required') as string
      return
    }
    const ok = await tryUnlock(pin.value)
    if (ok) {
      pin.value = ''
      message.value = ''
    } else {
      message.value = $t('other.setting.security.lock.incorrect_password') as string
    }
  } catch (e) {
    message.value = String(e instanceof Error ? e.message : e)
  }
}

/**
 * 生物解鎖
 */
const handleBiometric = async () => {
  message.value = ''
  const ok = await tryBiometricUnlock()
  if (!ok) {
    message.value = $t('other.setting.security.lock.not_supported_or_failed') as string
  }
}

// ---------- Watch ----------
watchEffect(async () => {
  // 自動嘗試生物解鎖（若已啟用）
  if (isLocked.value && biometricEnabled.value) {
    await tryBiometricUnlock()
  }
})
</script>


