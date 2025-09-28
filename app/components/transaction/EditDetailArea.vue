<template>
  <div class="grid grid-cols-2 gap-2">
    <!-- Form Fields - Account Out -->
    <div v-if="props.categoryGroup === '支出' || props.categoryGroup === '轉移'" class="col-span-2 flex items-center gap-2">
      <div class="w-8 h-8 p-2 text-white bg-secondary/30 rounded-full flex items-center justify-center">
        <UIcon
          name="i-heroicons-arrow-left-solid" 
        />
      </div>
      <ColorableIcon
        :icon-color-value="selectedAccountOut?.iconColor ?? '#C81E4E32'"
        :icon-path-value="selectedAccountOut?.iconPath ?? 'material-symbols:money-off-rounded'" 
        :size="16"
        class="flex-[0_0_auto] cursor-pointer"
        @click="showAccountOutSelector = true"
      />
      <div class="flex-1 flex flex-col gap-2 overflow-hidden">
        <UButton
          variant="soft"
          :block="true"
          :label="selectedAccountOut?.name ?? '&emsp;'"
          class="cursor-pointer"
          @click="showAccountOutSelector = true"
        />
        <div v-if="selectedAccountOut?.currency && formData.currency !== selectedAccountOut?.currency" class="col-span-2 flex items-center gap-2">
          <div class="text-sm font-bold">{{ formData.currency }}</div>
          <div class="text-sm"> = </div>
          <UInput
            :placeholder="$t('transaction.ex_rate')"
            class="flex-1"
            :ui="{  base: 'ring-input!' }" 
            type="number"
            :model-value="exRateMap[`${formData.currency}${selectedAccountOut?.currency}`]"
            @update:model-value="updateExRate(formData.currency!, selectedAccountOut?.currency!, $event)"
          />
          <div class="text-sm font-bold">{{ selectedAccountOut?.currency }}</div>
        </div>
      </div>
    </div>

    <!-- Form Fields - Account In -->
    <div v-if="props.categoryGroup === '收入' || props.categoryGroup === '轉移'" class="col-span-2 flex items-center gap-2">
      <div class="w-8 h-8 p-2 text-white bg-primary/30 rounded-full flex items-center justify-center">
        <UIcon
          name="i-heroicons-arrow-right-solid" 
        />
      </div>
      <ColorableIcon
        :icon-color-value="selectedAccountIn?.iconColor ?? '#143E5A32'"
        :icon-path-value="selectedAccountIn?.iconPath ?? 'material-symbols:money-off-rounded'" 
        :size="16"
        class="flex-[0_0_auto] cursor-pointer"
        @click="showAccountInSelector = true"
      />
      <div class="flex-1 flex flex-col gap-2 overflow-hidden">
        <UButton
          variant="soft"
          :block="true"
          :label="selectedAccountIn?.name ?? '&emsp;'"
          class="cursor-pointer"
          @click="showAccountInSelector = true"
        />
        <div v-if="selectedAccountIn?.currency && formData.currency !== selectedAccountIn?.currency" class="col-span-2 flex items-center gap-2">
          <div class="text-sm font-bold">{{ formData.currency }}</div>
          <div class="text-sm"> = </div>
          <UInput
            :placeholder="$t('transaction.ex_rate')"
            class="flex-1"
            :ui="{  base: 'ring-input!' }" 
            type="number"
            :model-value="exRateMap[`${formData.currency}${selectedAccountIn?.currency}`]"
            @update:model-value="updateExRate(formData.currency!, selectedAccountIn?.currency!, $event)"
          />
          <div class="text-sm font-bold">{{ selectedAccountIn?.currency }}</div>
        </div>
      </div>
    </div>

    <!-- Form Fields - Currency & Amount -->
    <div class="col-span-2 flex gap-2">
      <UButton
        variant="soft"
        :block="true"
        :label="selectedCurrency"
        class="w-20 cursor-pointer"
        @click="showCurrencySelector = true"
      />
      <UButton
        variant="soft"
        :block="true"
        :label="formatDecimal({
          value: formData.amount ?? 0,
          minimumFractionDigits: 0,
          maximumFractionDigits: 10
        })"
        class="flex-1 overflow-x-auto"
        :ui="{  base: 'ring-input!' }" 
        @click="showAmountKeyboardModal = true"
      />
    </div>

    <!-- Form Fields - Project & Caegory -->
    <UButton
      variant="soft"
      :block="true"
      :label="selectedProject?.name ?? $t('transaction.no_project')"
      class="cursor-pointer" 
      @click="showProjectSelector = true"
    />
    <UButton
      variant="soft"
      :block="true"
      :label="selectedSubcategory?.name ?? $t('transaction.no_category')"
      class="cursor-pointer"
      @click="emit('click-subcategory')"
    />

    <!-- Form Fields - To Be Counted -->
    <div class="col-span-2">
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
  </div>

  <KeyboardModal
    v-if="showAmountKeyboardModal"
    :initial-value="formData.amount ?? 0"
    @close="showAmountKeyboardModal = false"
    @confirm="formData.amount = $event"
  />

  <ChoiceAccountModal
    v-if="showAccountOutSelector"
    :date="endOfDate"
    :filtered-category-ids="formData.categoryId ? [formData.categoryId] : []"
    :show-recommended="true"
    :model-value="formData.accountOutId ?? undefined"
    @update:model-value="updateAccountOut($event as string)"
    @close="showAccountOutSelector = false"
  />

  <ChoiceAccountModal
    v-if="showAccountInSelector"
    :date="endOfDate"
    :filtered-category-ids="formData.categoryId ? [formData.categoryId] : []"
    :show-recommended="true"
    :model-value="formData.accountInId ?? undefined"
    @update:model-value="updateAccountIn($event as string)"
    @close="showAccountInSelector = false"
  />

  <ChoiceCurrencyModal
    v-if="showCurrencySelector"
    :model-value="formData.currency ?? undefined"
    @update:model-value="formData.currency = ($event as string)"
    @close="showCurrencySelector = false"
  />

  <ChoiceProjectModal
    v-if="showProjectSelector"
    :model-value="formData.projectId ?? undefined"
    :date="endOfDate"
    @update:model-value="formData.projectId = ($event as string | null)"
    @close="showProjectSelector = false"
  />
</template>

<script lang="ts" setup>
import type { TabsItem } from '@nuxt/ui'
import type { TxnDetail } from '~/database/schemas';
import { UInput } from '#components';

const { t: $t } = useI18n()
const { allAccountMap } = useAccounts()
const { allSubcategoryMap } = useCategories()
const { allProjectMap } = useProjects()

interface Props {
  modelValue: Partial<TxnDetail>,
  datetime: Date,
  categoryGroup: '支出' | '收入' | '轉移',
  exRateMap: { [key: string]: number }
}

const props = withDefaults(defineProps<Props>(), {});
const emit = defineEmits<{
  'update:modelValue': [modelValue: Partial<TxnDetail>]
  'update:ex-rate': [from: string, to: string, spcExRate?: number]
  'click-subcategory': []
}>();

// ---------- Data ----------
// 是否顯示金額鍵盤
const showAmountKeyboardModal = ref(false)
// 是否顯示帳戶選擇器
const showAccountOutSelector = ref(false)
// 是否顯示帳戶選擇器(In)
const showAccountInSelector = ref(false)
// 是否顯示貨幣選擇器
const showCurrencySelector = ref(false)
// 是否顯示專案選擇器
const showProjectSelector = ref(false)
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
const endOfDate = computed(() => getEndOfDate(props.datetime))
// 貨幣選擇器選擇的貨幣
const selectedCurrency = computed(() => {
  return currencies.value.find(item => item.value === (formData.value.currency ?? 'TWD'))?.label
})
// 已選擇的帳戶(Out)
const selectedAccountOut = computed(() => {
  return formData.value.accountOutId ? allAccountMap.value[formData.value.accountOutId] : undefined
})
// 已選擇的帳戶(In)
const selectedAccountIn = computed(() => {
  return formData.value.accountInId ? allAccountMap.value[formData.value.accountInId] : undefined
})
// 已選擇的專案
const selectedProject = computed(() => {
  return formData.value.projectId ? allProjectMap.value[formData.value.projectId] : undefined
})
// 已選擇的子分類
const selectedSubcategory = computed(() => {
  return formData.value.subcategoryId ? allSubcategoryMap.value[formData.value.subcategoryId] : undefined
})

// ---------- Option Data ----------
// 貨幣選擇器選擇的貨幣
const currencies: ComputedRef<ChoiceItem[]> = computed(() =>
  Object.values(CURRENCY_MAP).map((item) => {
    return {
      value: item.value,
      label: `${item.emoji} ${item.value}`
    }
  })  
);
// 是否計入預算
const toBeCounteds: ComputedRef<TabsItem[]> = computed(() =>
  TO_BE_BUDGETED_LIST.map((item) => {
    return {
      value: item.value.toString(),
      label: $t(item.label),
      icon: item.value ? 'i-heroicons-check-circle-solid' : 'i-heroicons-x-circle-solid'
    }
  })
)

// ---------- Function ----------
/**
 * 更新匯率
 * @param currencyFrom 來源貨幣
 * @param currencyTo 目標貨幣
 * @param exRate 匯率
 */
const updateExRate = (currencyFrom: string, currencyTo: string, exRate?: number) => {
  emit('update:ex-rate', currencyFrom, currencyTo, exRate)
}

/**
 * 更新帳戶 Out
 * @param accountOutId 帳戶 Out ID
 */
const updateAccountOut = (accountOutId: string) => {
  formData.value.accountOutId = accountOutId;

  if (!selectedAccountOut.value?.currency) return

  // 如果不是轉帳交易，則更新貨幣
  if (props.categoryGroup !== '轉移') {
    formData.value.currency = selectedAccountOut.value.currency
  }

  // 檢查是否要更新匯率
  updateExRate(formData.value.currency!, selectedAccountOut.value.currency)
}

/**
 * 更新帳戶 In
 * @param accountInId 帳戶 In ID
 */
const updateAccountIn = (accountInId: string) => {
  formData.value.accountInId = accountInId;

  if (!selectedAccountIn.value?.currency) return

  // 如果不是轉帳交易，則更新貨幣
  if (props.categoryGroup !== '轉移') {
    formData.value.currency = selectedAccountIn.value.currency
  }

  // 檢查是否要更新匯率
  updateExRate(formData.value.currency!, selectedAccountIn.value.currency)
}

// ---------- Life Cycle ----------
// 當貨幣變化時檢查 in / out 的匯率是否需要全域更新
watch(() => selectedCurrency.value, () => {
  if (selectedAccountOut.value?.currency) {
    updateExRate(formData.value.currency!, selectedAccountOut.value.currency!)
  }
  if (selectedAccountIn.value?.currency) {
    updateExRate(formData.value.currency!, selectedAccountIn.value.currency!)
  }
})
</script>
