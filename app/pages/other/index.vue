<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    :header-title="$t('pages.other')"
    :show-detail="showOtherDetail"
    :detail-layout-class="showOtherDetail ? 'md:glass md:rounded-lg' : ''"
  >
    <template #header-left>
      <UButton v-if="showOtherDetail" variant="ghost" size="sm" class="p-2" @click="showOtherDetail = false">
        <UIcon name="i-heroicons-chevron-left-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #header-right>
      <UButton v-if="!authUser" variant="ghost" size="sm" class="p-2" @click="login">
        <UIcon name="i-heroicons-arrow-right-end-on-rectangle-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-else variant="ghost" size="sm" class="p-2" @click="logout">
        <UIcon name="i-heroicons-arrow-left-start-on-rectangle-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-4 top-nav-spacing">

        <!-- User Info -->
        <div v-if="authUser" class="flex justify-center items-center gap-2 py-4">
          <UAvatar
            :src="authUser?.photoURL"
            :alt="authUser?.displayName"
            class="w-16 h-16"
          />
          <div class="flex flex-col items-start gap-1">
            <span class="text-xl font-bold">{{ authUser?.displayName }}</span>
            <span class="text-sm text-muted">{{ authUser?.email }}</span>
          </div>
        </div>
        <div v-else class="flex justify-center items-center gap-2 py-4">
          <UAvatar
            icon="i-heroicons-user-solid"
            class="w-16 h-16 text-3xl"
          />
        </div>

        <!-- Backup Info -->
        <div class="flex flex-col gap-2">
          <div class="glass-sm rounded-xl p-4">
            <div class="flex items-center gap-3">
              <UIcon name="i-heroicons-cloud-arrow-up-solid" class="w-10 h-10 text-muted" />
              <div>
                <p v-if="lastSyncTime" class="text-sm text-muted">{{ $t('other.data.last_synced_at') }} {{ formatYYYYMMDDHHmmssText(lastSyncTime) }}</p>
                <p v-if="backupMeta" class="text-sm text-muted">{{ $t('other.data.backup_last_modified') }} {{ formatYYYYMMDDHHmmssText(getDateFromIsoString(backupMeta.modifiedTime)) }}</p>
                <p v-if="backupMeta" class="text-sm text-muted">{{ $t('other.data.backup_size') }} {{ formatFileSize(backupMeta.size) }}</p>
                <p v-if="!backupMeta" class="text-sm text-muted">{{ $t('other.data.backup_none') }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Settings List -->
        <div class="flex-1 flex flex-col gap-4 bottom-nav-spacing">
          <!-- Setting Groups -->
          <div
            v-for="(group, groupIndex) in settingGroups"
            :key="groupIndex"
            class="flex flex-col gap-2"
          >
            <!-- Group Title -->
            <h2 class="text-lg font-semibold">{{ $t(group.title) }}</h2>

            <!-- Setting Items -->
            <div class="flex flex-col gap-2">
              <div
                v-for="(setting, settingIndex) in group.settings"
                :key="settingIndex"
                class="glass-sm rounded-xl p-4"
              >
                <div
                  class="flex items-center justify-between"
                  :class="{
                    'cursor-pointer': setting.action
                  }"
                  @click="setting.action?.()"
                >
                  <div class="flex items-center gap-3">
                    <div
                      class="flex-[0_0_auto] w-10 h-10 rounded-full flex items-center justify-center"
                      :class="setting.iconColorClass ?? 'bg-primary-500'"
                    >
                      <UIcon :name="setting.icon" class="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 class="font-medium">{{ $t(setting.title) }}</h3>
                      <p class="text-sm text-muted">{{ $t(setting.description) }}</p>
                    </div>
                  </div>
                  <div>
                    <USwitch
                      v-if="setting.type === 'toggle'"
                      class="cursor-pointer"
                      :model-value="(setting.value as any)"
                      @update:model-value="setting.updateValue?.(($event as any))"
                    />
                    <USelect
                      v-else-if="setting.type === 'select'"
                      :items="setting.options"
                      class="cursor-pointer"
                      :model-value="(setting.value as any)"
                      @update:model-value="setting.updateValue?.(($event as any))"
                    />
                    <UButton
                      v-else
                      variant="ghost"
                      class="cursor-pointer"
                      :icon="setting.actionIcon"
                      :label="setting.actionLabel"
                      @click.stop="setting.action?.()"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- App Version -->
          <p class="text-xs text-muted text-center pt-2">{{ appVersionLabel }}</p>
        </div>
      </div>
    </template>

    <template #detail>
      <div class="flex flex-col gap-2 justify-center items-center h-full">
        <UIcon name="i-heroicons-cog-6-tooth-solid" class="w-16 h-16 text-muted" />
        <p class="text-muted">{{ $t('other.setting.no_selected_setting') }}</p>
      </div>
    </template>
  </MainContentLayout>

  <!-- Currency Selector -->
  <ChoiceCurrencyModal
    v-if="showCurrencySelector"
    v-model="currencyValue"
    @close="showCurrencySelector = false"
  />

  <!-- File Selector -->
  <ChoiceFileModal
    v-if="showRestoreFileSelector"
    :file-metas="restoreFileSelectorMetas"
    @select="handleRestoreFileSelect"
    @close="showRestoreFileSelector = false"
  />

  <!-- 隱藏的檔案輸入器 -->
  <input 
    ref="fileInput" 
    type="file" 
    accept=".json" 
    class="hidden"
    @change="handleFileImport"
  >
  <input 
    ref="legacyFileInput" 
    type="file" 
    accept=".json" 
    class="hidden"
    @change="handleLegacyFileImport"
  >

  <!-- PIN 設定對話框 -->
  <DialogPasscodeModal
    v-if="showPasscodeModal"
    @close="showPasscodeModal = false"
    @confirm="handleUpdatePin"
  />
</template>

<script lang="ts" setup>
import type { FileMeta } from '~/types/cloudStorage'
import { eventBus, APP_EVENTS } from '~/utils/events'

const runtimeConfig = useRuntimeConfig()
const router = useRouter()
const { locale, setLocale, t: $t } = useI18n()
const colorMode = useColorMode()

const { useGlobalSyncingState } = useStates()
const globalSyncingState = useGlobalSyncingState()
const { showLoading, updateLoading, hideLoading, showNotify, hideNotify, showYesNo, hideYesNo } = useDialog()

const { isInitialized, importLegacyData, resetDatabase } = useDatabase()
const {
  enabled: appLockEnabled,
  setEnabled: setAppLockEnabled,
  biometricEnabled: appBiometricEnabled,
  setBiometricEnabled,
  autoLockTimeoutMs,
  setAutoLockTimeout,
  registerOrChangePin,
  hasPin
} = useAppLock()
const { signInWithGoogle, signOutFromGoogle, authUser } = useAuth()
const { getCurrency, updateCurrency } = useProfile()
const { currentLedger, change: changeCurrentLedger, allLedgerMap } = useLedgers()
const { exportAsJson, importFromJson, downloadAsFile, getLastSyncTime, getBackupMetas, uploadToDrive, downloadFromDrive, syncNow } = useBackup()
const { broadcastDataChange } = useBrowserSync()


// ---------- Types ----------
interface SettingItem {
  title: string
  description: string
  icon: string
  iconColorClass?: string
  type: 'toggle' | 'select' | 'action'
  value?: unknown
  updateValue?: (value: unknown) => void
  options?: ChoiceItem[]
  actionIcon?: string
  actionLabel?: string
  action?: () => void
}

interface SettingGroup {
  title: string
  settings: SettingItem[]
}

// ---------- Data for Setting ----------
// App 版本顯示文字：非 prod 環境時附環境名稱，例如 'v2.0.5' / 'v2.0.5 · uat'
const appVersionLabel = computed(() => {
  const version = (runtimeConfig.public.APP_VERSION as string) || 'dev'
  const env = runtimeConfig.public.CLOUD_ENV as string | undefined
  return env && env !== 'prod' ? `${version} · ${env}` : version
})
// 最後同步時間
const lastSyncTime = ref<Date | null>(null)
// 備份檔案的 metadata
const backupMeta = ref<FileMeta>()
// 語言
const languageValue = computed({
  get: () => {
    return locale.value
  },
  set: (value) => {
    setLocale(value)
  }
})
// 深色模式
const colorModeValue = computed({
  get: () => {
    return colorMode.value
  },
  set: (value) => {
    colorMode.preference = value
  }
})
// 貨幣
const currencyValue = computed({
  get: () => getCurrency.value,
  set: (value: string) => {
    updateCurrency(value)
  }
})
// 是否顯示貨幣選擇器
const showCurrencySelector = ref(false)
// 帳本
const ledgerValue = computed({
  get: () => currentLedger.value?.id,
  set: (value: string | undefined) => {
    if (!value) return
    const next = Object.values(allLedgerMap.value ?? {}).find(l => l.id === value)
    if (next) {
      changeCurrentLedger(next)
      eventBus.emit(APP_EVENTS.RELOAD_TRANSACTION_DATA)
      broadcastDataChange()
    }
  }
})
// PIN 設定對話框
const showPasscodeModal = ref(false)
// 是否顯示檔案選擇器
const showRestoreFileSelector = ref(false)
// 檔案列表
const restoreFileSelectorMetas = ref<FileMeta[]>([])
// 用來處理一般檔案的輸入器
const fileInput = ref<HTMLInputElement>()
// 用來處理舊版檔案的輸入器
const legacyFileInput = ref<HTMLInputElement>()

// ---------- Data for Detail ----------
// 是否顯示設定詳細資訊
const showOtherDetail = ref(false)

// ---------- Options ----------
// 語言選項
const LANGUAGES: ChoiceItem[] = [
  { value: 'en', label: 'EN' },
  { value: 'zh-TW', label: '繁' },
  { value: 'zh-CN', label: '简' }
] as const
// 顏色模式選項
const COLOR_MODES: ChoiceItem[] = [
  { value: 'light', label: $t('option.light') },
  { value: 'dark', label: $t('option.dark') }
] as const
// 帳本選項
const ledgerOptions = computed<ChoiceItem[]>(() => {
  return Object.values(allLedgerMap.value ?? {}).map(l => ({ value: l.id, label: l.name }))
})
// 設定項目及群組
const settingGroups = computed<SettingGroup[]>(() => [
  {
    title: 'other.function.title',
    settings: [
      {
        title: 'pages.category',
        description: 'other.function.category_desc',
        icon: 'i-heroicons-tag-solid',
        type: 'action',
        action: () => {
          router.push('/category')
        }
      },
      {
        title: 'pages.periodic',
        description: 'other.function.periodic_desc',
        icon: 'i-heroicons-clock-solid',
        type: 'action',
        action: () => {
          router.push('/periodic')
        }
      },
      {
        title: 'pages.report',
        description: 'other.function.report_desc',
        icon: 'i-heroicons-document-chart-bar-solid',
        type: 'action',
        action: () => {
          router.push('/report')
        }
      }
    ]
  },
  {
    title: 'other.setting.general.title',
    settings: [
      {
        title: 'other.setting.general.language',
        description: 'other.setting.general.language_desc',
        icon: 'i-heroicons-language-solid',
        iconColorClass: 'bg-blue-500',
        type: 'select',
        value: languageValue.value,
        updateValue: (value: unknown) => {
          languageValue.value = (value as 'en' | 'zh-TW' | 'zh-CN')
        },
        options: LANGUAGES
      },
      {
        title: 'other.setting.general.dark_mode',
        description: 'other.setting.general.dark_mode_desc',
        icon: 'i-heroicons-moon-solid',
        iconColorClass: 'bg-blue-500',
        type: 'select',
        value: colorModeValue.value,
        updateValue: (value: unknown) => {
          colorModeValue.value = (value as 'light' | 'dark' | 'system')
        },
        options: COLOR_MODES
      },
      {
        title: 'other.setting.general.currency',
        description: 'other.setting.general.currency_desc',
        icon: 'i-heroicons-currency-dollar-solid',
        iconColorClass: 'bg-blue-500',
        type: 'action',
        actionLabel: currencyValue.value,
        action: () => {
          showCurrencySelector.value = true
        }
      },
      {
        title: 'other.setting.general.ledger',
        description: 'other.setting.general.ledger_desc',
        icon: 'i-heroicons-rectangle-stack-solid',
        iconColorClass: 'bg-blue-500',
        type: 'select',
        value: ledgerValue.value,
        updateValue: (value: unknown) => {
          ledgerValue.value = (value as string)
        },
        options: ledgerOptions.value
      },
      {
        title: 'other.setting.general.notifications',
        description: 'other.setting.general.notifications_desc',
        icon: 'i-heroicons-bell-solid',
        iconColorClass: 'bg-blue-500',
        type: 'toggle',
        value: true
      }
    ]
  },
  {
    title: 'other.setting.security.title',
    settings: [
      {
        title: 'other.setting.security.biometric',
        description: 'other.setting.security.biometric_desc',
        icon: 'i-heroicons-finger-print-solid',
        iconColorClass: 'bg-red-500',
        type: 'toggle',
        value: appBiometricEnabled.value,
        updateValue: handleClickBiometric,
      },
      {
        title: 'other.setting.security.auto_lock',
        description: 'other.setting.security.auto_lock_desc',
        icon: 'i-heroicons-lock-closed-solid',
        iconColorClass: 'bg-red-500',
        type: 'toggle',
        value: appLockEnabled.value,
        updateValue: handleClickAutoLock,
      },
      {
        title: 'other.setting.security.auto_lock_timeout',
        description: 'other.setting.security.auto_lock_timeout_desc',
        icon: 'i-heroicons-clock-solid',
        iconColorClass: 'bg-red-500',
        type: 'select',
        value: String(autoLockTimeoutMs.value),
        updateValue: (value: unknown) => {
          const v = parseInt(String(value))
          setAutoLockTimeout(isNaN(v) ? 60000 : v)
        },
        options: [
          { value: '10000', label: '10' },   // 10s
          { value: '30000', label: '30' },   // 30s
          { value: '60000', label: '60' },   // 1m
          { value: '120000', label: '120' }, // 2m
          { value: '180000', label: '180' }, // 3m
          { value: '300000', label: '300' }, // 5m
          { value: '600000', label: '600' }  // 10m
        ]
      },
      {
        title: 'other.setting.security.change_password',
        description: 'other.setting.security.change_password_desc',
        icon: 'i-heroicons-key-solid',
        iconColorClass: 'bg-red-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => { showPasscodeModal.value = true }
      }
    ]
  },
  {
    title: 'other.data.management',
    settings: [
      {
        title: 'other.data.sync_now',
        description: 'other.data.sync_now_desc',
        icon: 'i-heroicons-arrow-path-solid',
        iconColorClass: 'bg-purple-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          handleSyncNow()
        }
      },
      {
        title: 'other.data.backup',
        description: 'other.data.backup_desc',
        icon: 'i-heroicons-cloud-arrow-up-solid',
        iconColorClass: 'bg-blue-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          handleBackup()
        }
      },
      {
        title: 'other.data.restore',
        description: 'other.data.restore_desc',
        icon: 'i-heroicons-cloud-arrow-down-solid',
        iconColorClass: 'bg-blue-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          handleRestore()
        }
      },
      {
        title: 'other.data.export',
        description: 'other.data.export_desc',
        icon: 'i-heroicons-arrow-up-tray-solid',
        iconColorClass: 'bg-blue-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          handleExportData()
        }
      },
      {
        title: 'other.data.import',
        description: 'other.data.import_desc',
        icon: 'i-heroicons-arrow-down-tray-solid',
        iconColorClass: 'bg-green-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          handleImportData()
        }
      },
      {
        title: 'other.data.import_legacy',
        description: 'other.data.import_legacy_desc',
        icon: 'i-heroicons-arrow-down-tray-solid',
        iconColorClass: 'bg-green-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          handleImportLegacyData()
        }
      },
      {
        title: 'other.data.clear_data',
        description: 'other.data.clear_data_desc',
        icon: 'i-heroicons-trash-solid',
        iconColorClass: 'bg-red-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          handleClearAllData()
        }
      }
    ]
  },
  {
    title: 'other.about.title',
    settings: [
      {
        title: 'other.about.user_guide',
        description: 'other.about.user_guide_desc',
        icon: 'i-heroicons-book-open-solid',
        iconColorClass: 'bg-blue-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          router.push('/guide')
        }
      },
      {
        title: 'other.about.privacy_policy',
        description: 'other.about.privacy_policy_desc',
        icon: 'i-heroicons-shield-exclamation-solid',
        iconColorClass: 'bg-blue-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          router.push('/privacy')
        }
      },
      {
        title: 'other.about.terms_of_service',
        description: 'other.about.terms_of_service_desc',
        icon: 'i-heroicons-scale-solid',
        iconColorClass: 'bg-blue-500',
        type: 'action',
        actionIcon: 'i-heroicons-chevron-right-solid',
        action: () => {
          router.push('/terms')
        }
      },
      {
        title: 'other.about.donation',
        description: 'other.about.donation_desc',
        icon: 'i-heroicons-heart-solid',
        iconColorClass: 'bg-pink-500',
        type: 'action',
        actionIcon: 'ic:baseline-coffee',
        action: () => {
          const url = 'https://portaly.cc/linziyou/support'
          window.open(url, '_blank')
        }
      }
    ]
  }
])

// ---------- Methods ----------
/**
 * 顯示通知並重新整理頁面
 * @param text 通知文字
 */
const _notifyAndReload = (text: string) => {
  showNotify({
    text,
    confirmAction() {
      window.location.reload()
      hideNotify()
    },
  })
}

/**
 * 更新載入視窗的文字
 * @param completed 已完成數量
 * @param total 總數量
 */
const _updateProgressText = (completed: number, total: number) => {
  const pg = (completed / total) * 100
  updateLoading({ progress: pg })
  if (pg > 80) {
    updateLoading({ text: 'other.loading.almost_done' })
  } else if (pg > 60) {
    updateLoading({ text: 'other.loading.loading_hard'  })
  } else if (pg > 40) {
    updateLoading({ text: 'other.loading.loading_continue' })
  } else {
    updateLoading({
      text: 'other.loading.common'
    })
  }
}

/**
 * 登入
 */
const login = async () => {
  await signInWithGoogle()
}

/**
 * 登出
 */
const logout = async () => {
  await signOutFromGoogle()
}

/**
 * 點擊生物辨識
 */
const handleClickBiometric = async (value: unknown) => {
  try {
    // 如果生物辨識未啟用，且沒有 PIN，則顯示 PIN 設定對話框
    const v = !!value
    if (v && !hasPin.value) {
      showPasscodeModal.value = true
      return
    }
    // 設定生物辨識
    await setBiometricEnabled(v)
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e)
    showNotify({ text: msg })
  }
}

/**
 * 點擊自動鎖定
 */
const handleClickAutoLock = (value: unknown) => {
  const v = !!value
  if (v && !hasPin.value) {
    showPasscodeModal.value = true
    return
  }
  setAppLockEnabled(v)
}

/**
 * 更新 PIN（由對話框觸發）
 */
const handleUpdatePin = async (pin: string) => {
  try {
    showLoading()
    await registerOrChangePin(pin)
    setAppLockEnabled(true)
    showNotify({ text: 'other.setting.security.lock.pin_updated' })
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
    showPasscodeModal.value = false
  }
}

/**
 * 立即同步
 */
const handleSyncNow = async () => {
  await syncNow()
}

/**
 * 備份資料
 */
const handleBackup = async () => {
  try {
    showLoading()
    if (!authUser.value) {
      await downloadAsFile()
      return
    }
    await uploadToDrive({ mode: 'snapshot', reason: 'manual' })
    showNotify({ text: 'other.data.backup_success' })
  } catch (error) {
    console.error('備份資料失敗:', error)
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 還原資料
 */
const handleRestore = async () => {
  try {
    if (!authUser.value) {
      showNotify({ text: 'common.login_required' })
      return
    }

    showLoading();
    const fileMetas = await getBackupMetas()
    if (!fileMetas.length) {
      showNotify({ text: 'other.data.backup_none' })
      return
    }

    showRestoreFileSelector.value = true
    restoreFileSelectorMetas.value = fileMetas
  } catch (error) {
    console.error('無法取得備份資料:', error)
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 選擇備份檔案
 * @param fileMeta 備份檔案
 */
const handleRestoreFileSelect = async (fileMeta: FileMeta) => {
  try {
    if (!authUser.value) {
      showNotify({ text: 'common.login_required' })
      return
    }

    showLoading();
    // 下載備份檔案，但不更新備份檔案的修改時間
    const snapshot = await downloadFromDrive({ fileMeta, updateBackupTime: false })
    if (!snapshot) {
      return;
    }

    showYesNo({
      title: 'other.data.restore',
      text: 'other.data.restore_confirm',
      confirmAction: async () => {
        try {
          showLoading({
            title: 'other.data.restore',
            text: 'other.loading.common',
            progress: 0
          })
          await importFromJson(snapshot, _updateProgressText)
          showRestoreFileSelector.value = false
          _notifyAndReload('other.data.restore_success')
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideLoading()
          hideYesNo()
        } 
      }
    })
  } catch (error) {
    console.error('還原資料失敗:', error)
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 匯出資料為 JSON 檔案
 */
const handleExportData = async () => {
  try {
    showLoading()
    const snapshot = await exportAsJson()
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `hoya-money-export-${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  } catch (error) {
    console.error('匯出資料失敗:', error)
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 匯入一般備份資料
 */
const handleImportData = () => {
  fileInput.value?.click()
}

/**
 * 匯入舊版資料
 */
const handleImportLegacyData = () => {
  legacyFileInput.value?.click()
}

/**
 * 處理一般檔案匯入
 */
const handleFileImport = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]

  if (!file) return

  try {
    const text = await file.text()
    const data = JSON.parse(text)

    showYesNo({
      title: 'other.data.import',
      text: 'other.data.import_confirm',
      confirmAction: async () => {
        try {
          showLoading({
            title: 'other.data.import',
            text: 'other.loading.common',
            progress: 0
          })
          await importFromJson(data, _updateProgressText)
          _notifyAndReload('other.data.import_success')
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideLoading()
          hideYesNo()
        } 
      }
    })

    // 重置檔案輸入
    target.value = ''
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
    target.value = ''
  }
}

/**
 * 處理舊版資料匯入
 */
const handleLegacyFileImport = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]

  if (!file) return

  try {
    const text = await file.text()
    const data = JSON.parse(text)

    showYesNo({
      title: 'other.data.import_legacy',
      text: 'other.data.import_legacy_confirm',
      confirmAction: async () => {
        try {
          showLoading({
            title: 'other.data.import_legacy',
            text: 'other.loading.common',
            progress: 0
          })
          await importLegacyData({
            legacyData: data,
            onProgress: _updateProgressText
          })
          _notifyAndReload('other.data.import_success')
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideLoading()
          hideYesNo()
        } 
      }
    })

    // 重置檔案輸入
    target.value = ''
  } catch (error) {
    console.error('舊版資料匯入失敗:', error)
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
    target.value = ''
  }
}

/**
 * 清除所有資料
 */
const handleClearAllData = async () => {
  if (!isInitialized.value) {
    showNotify({ text: 'common.database_not_initialized' })
    return
  }

  // 一次確認
  showYesNo({
    text: 'common.database_clear_warning',
    mainActionColor: 'red',
    confirmAction: async () => {
      // 二次確認
      showYesNo({
        text: 'common.database_clear_warning_confirm',
        mainActionColor: 'red',
        confirmAction: async () => {
          try {
            showLoading();
            // 重置資料庫
            await resetDatabase({});
            // 觸發資料重新載入 (所有資料)
            await eventBus.emitAsync(APP_EVENTS.RELOAD_LEDGER_DATA)
            // 通知其他分頁使用者狀態已變更
            broadcastDataChange()
            _notifyAndReload('common.database_clear_success')
          } catch (error) {
            const msg = String(error instanceof Error ? error.message : error)
            showNotify({ text: msg })
          } finally {
            hideLoading()
            hideYesNo()
          }
        }
      })
    }
  })
}

/**
 * 更新最後備份時間和同步時間
 */
const refreshLastBackupAndSyncTime = async () => {
  if (!authUser.value) {
    backupMeta.value = undefined
    lastSyncTime.value = null
    return
  }
  backupMeta.value = (await getBackupMetas())?.[0] ?? undefined
  lastSyncTime.value = getLastSyncTime()
}

// ---------- Life Cycles ----------
// 監聽使用者登入狀態，若登入則更新備份資料
watch([
  authUser,
  () => globalSyncingState.value,
], async () => {
  await refreshLastBackupAndSyncTime()
}, { immediate: true })
</script>
