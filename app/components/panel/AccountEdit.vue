<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full px-2 md:px-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Account Icon -->
    <div class="flex justify-center items-center">
      <ColorableIcon
        :editable="true"
        :size="16"
        :icon-path-value="formData.iconPath ?? undefined"
        :icon-color-value="formData.iconColor ?? undefined"
        @update:icon-color-value="formData.iconColor = $event"
        @update:icon-path-value="formData.iconPath = $event"
      />
    </div>

    <!-- Balance Display -->
    <div class="flex justify-center items-center gap-2 py-2">
      <div class="flex flex-col">
        <div class="text-2xs text-muted">{{ $t('account.balance') }}</div>
        <div class="text-sm font-bold">{{ formData.currency }}</div>
      </div>
      <div class="flex flex-col">
        <p
          class="text-3xl font-bold"
          :class="currentBalance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
        >{{ formatAmount({
          amount: currentBalance,
          currency: formData.currency!,
          withSymbol: false,
          compactDigits: 6
        }) }}</p>
      </div>
    </div>

    <!-- Comment -->
    <div class="flex justify-center items-center">
      <UTextarea
        v-model="formData.comment"
        :placeholder="$t('account.enter_comment')"
        size="sm"
        :rows="2"
        class="flex-1"
        :ui="{  base: 'ring-input! text-center' }" 
      />
    </div>

    <!-- Form Fields - Group -->
    <InputFieldGroup :label="$t('account.group')">
      <USelect 
        :items="accountGroups"
        :placeholder="$t('account.group')"
        class="flex-1"
        :ui="{  base: 'ring-input!', value: 'flex-1' }" 
        :model-value="formData.group ?? undefined" 
        @update:model-value="formData.group = ($event as typeof formData.group)"
      />
    </InputFieldGroup>

    <!-- Form Fields - Name -->
    <InputFieldGroup :label="$t('account.name')">
      <UInput 
        v-model="formData.name" 
        :placeholder="$t('account.name')"
        class="flex-1"
        :ui="{  base: 'ring-input! text-center' }" 
      />
    </InputFieldGroup>

    <!-- Form Fields - Currency -->
    <InputFieldGroup :label="$t('account.currency')">
      <UButton
        variant="soft"
        :block="true"
        :label="selectedCurrency"
        class="flex-1 cursor-pointer"
        :ui="{  base: 'ring-input!' }" 
        @click="showCurrencySelector = true"
      />
    </InputFieldGroup>

    <!-- Form Fields - Initial Balance -->
    <InputFieldGroup :label="$t('account.initial_balance')">
      <UButton
        variant="soft"
        :block="true"
        :label="formatDecimal({
          value: formData.initialBalance ?? 0,
          minimumFractionDigits: 0,
          maximumFractionDigits: 10
        })"
        class="flex-1 overflow-x-auto"
        :ui="{  base: 'ring-input!' }" 
        @click="showKeyboardModal = true"
      />
    </InputFieldGroup>

    <!-- Form Fields - Bill Closing Day -->
    <InputFieldGroup :label="$t('account.bill_closing_day')">
      <USelect 
        :items="days"
        :placeholder="$t('account.bill_closing_day')"
        class="flex-1"
        :ui="{  base: 'ring-input!', value: 'flex-1' }" 
        :model-value="formData.billClosingDay?.toString()"
        @update:model-value="formData.billClosingDay = $event ? parseInt($event as string) : null"
      />
    </InputFieldGroup>

    <!-- Form Fields - Payment Due Day -->
    <InputFieldGroup :label="$t('account.payment_due_day')">
      <USelect 
        :items="days"
        :placeholder="$t('account.payment_due_day')"
        class="flex-1"
        :ui="{  base: 'ring-input!', value: 'flex-1' }" 
        :model-value="formData.paymentDueDay?.toString()"
        @update:model-value="formData.paymentDueDay = $event ? parseInt($event as string) : null"
      />
    </InputFieldGroup>

    <!-- Form Fields - To Be Counted -->
    <div>
      <UTabs
        :ui="{ list: 'py-0.5' }"
        :content="false"
        :items="toBeCounteds"
        :model-value="formData.toBeCounted ? 'true' : 'false'"
        @update:model-value="formData.toBeCounted = $event === 'true'"
      >
        <template #content="{ item }">
          <div class="hidden"> {{ item.label }} </div>
        </template>
      </UTabs>
    </div>

    <!-- Form Fields - To Be Shown -->
    <div>
      <UTabs
        :ui="{ list: 'py-0.5' }"
        :content="false"
        :items="toBeShowns"
        :model-value="formData.toBeShown ? 'true' : 'false'"
        @update:model-value="formData.toBeShown = $event === 'true'"
      >
        <template #content="{ item }">
          <div class="hidden"> {{ item.label }} </div>
        </template>
      </UTabs>
    </div>

    <!-- Spacing Skeleton -->
    <div class="bottom-inner-nav-spacing" />
  </div>

  <ChoiceCurrencyModal
    v-if="showCurrencySelector"
    :model-value="formData.currency ?? undefined"
    @update:model-value="formData.currency = ($event as string)"
    @close="showCurrencySelector = false"
  />

  <KeyboardModal
    v-if="showKeyboardModal"
    :initial-value="formData.initialBalance ?? 0"
    @close="showKeyboardModal = false"
    @confirm="formData.initialBalance = $event"
  />
</template>

<script lang="ts" setup>
import type { TabsItem } from '@nuxt/ui'
import type { Account } from '~/database/schemas'

const { locale, t: $t } = useI18n()
const { getAtMomentBalance } = useAccounts()

// ---------- Properties ----------
interface Props {
  modelValue: Partial<Account>
  date: Date
}

const props = withDefaults(defineProps<Props>(), {})
const emit = defineEmits<{
  'update:modelValue': [modelValue: Partial<Account>]
}>();

// ---------- Data ----------
// 是否顯示貨幣選擇器
const showCurrencySelector = ref(false)
// 是否顯示鍵盤
const showKeyboardModal = ref(false)
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 目前餘額
const currentBalance = computed(() => {
  // 觸發餘額更新
  const _ = formData.value.initialBalance;

  // 如果是新增模式，則使用初始金額
  if (!props.modelValue.id) {
    return formData.value.initialBalance ?? 0
  }
  // 如果是編輯模式，則使用當天的金額
  return getAtMomentBalance(formData.value as Account, props.date).value
})
// 貨幣選擇器選擇的貨幣
const selectedCurrency = computed(() => {
  return currencies.value.find(item => item.value === formData.value.currency)?.label
})

// ---------- Option Data ----------
// 帳戶群組選項
const accountGroups: ComputedRef<ChoiceItem[]> = computed(() =>
  Object.values(ACCOUNT_GROUP_MAP).map((item) => {
    const localeText = locale.value === "en"
      ? item.en : locale.value === "zh-CN"
      ? item.zh_CN : item.zh_TW;
    return {
      value: item.value,
      label: localeText!
    }
  })
)
// 貨幣選擇器選擇的貨幣
const currencies: ComputedRef<ChoiceItem[]> = computed(() =>
  Object.values(CURRENCY_MAP).map((item) => {
    const localeText = locale.value === "en"
      ? item.en : locale.value === "zh-CN"
      ? item.zh_CN : item.zh_TW;
    return {
      value: item.value,
      label: `${item.emoji} ${item.value} - ${localeText}`
    }
  })  
);
// 天數選項
const days: ComputedRef<ChoiceItem[]> = computed(() =>
  DAY_LIST.map((item) => {
    return {
      value: item.toString(),
      label: item.toString()
    }
  })
)
// 是否計入總額
const toBeCounteds: ComputedRef<TabsItem[]> = computed(() =>
  TO_BE_COUNTED_LIST.map((item) => {
    return {
      value: item.value.toString(),
      label: $t(item.label),
      icon: item.value ? 'i-heroicons-check-circle-solid' : 'i-heroicons-x-circle-solid'
    }
  })
)
// 是否顯示
const toBeShowns: ComputedRef<TabsItem[]> = computed(() =>
  TO_BE_SHOWN_LIST.map((item) => {
    return {
      value: item.value.toString(),
      label: $t(item.label),
      icon: item.value ? 'i-heroicons-eye-solid' : 'i-heroicons-eye-slash-solid'
    }
  })
)
</script>
