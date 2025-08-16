<template>
  <TemplateModal
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => emit('close')
      }
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2 py-4">
        <!-- Header Icon -->
        <div class="flex justify-center items-center">
          <ColorableIcon
            :editable="isIconEditable"
            :size="14"
            :rounded="2.75"
            :icon-color-value="txnHeader.iconColor!"
            :icon-path-value="txnHeader.iconPath!"
            @update:icon-color-value="updateIconColor"
            @update:icon-path-value="updateIconPath"
          />
        </div>

        <!-- Header Name -->
        <div class="flex justify-center items-center gap-2 py-2">
          <UInput 
            :disabled="!isIconEditable"
            :placeholder="$t('category.name')"
            class="flex-1"
            :ui="{  base: `ring-input! text-xl font-bold text-center ${txnHeader.iconColor} ${!isIconEditable ? 'ring-0! bg-transparent!' : ''}` }" 
            :model-value="txnHeader.name"
            @update:model-value="updateName"
          />
        </div>

        <!-- Settlement Currency -->
        <InputFieldGroup :label="$t('transaction.settlement_currency')">
          <UButton
            variant="soft"
            :block="true"
            :label="settlementCurrencyLabel"
            class="flex-1 cursor-pointer"
            :ui="{  base: 'ring-input!' }" 
            @click="showCurrencySelector = true"
          />
        </InputFieldGroup>

        <!-- Seperator -->
        <div v-if="exRateExcludeSameKeys.length > 0" class="flex justify-center items-center pt-2">
          <div class="text-sm text-muted">
            {{ $t('transaction.ex_rate') }}
          </div>
        </div>

        <!-- Ex Rate Map -->
        <div v-if="exRateExcludeSameKeys.length > 0" class="flex flex-col gap-2 glass rounded-lg py-2 px-4">
          <div
            v-for="item in exRateExcludeSameKeys"
            :key="item.from + item.to"
            class="col-span-2 flex items-center gap-2"
          >
            <div class="text-sm font-bold">{{ item.from }} </div>
            <div class="text-sm"> = </div>
            <UInput
              :placeholder="$t('transaction.ex_rate')"
              class="flex-1"
              :ui="{  base: 'ring-input!' }" 
              type="number"
              :model-value="item.exRate"
              @update:model-value="updateExRate(item.from, item.to, $event)"
            />
            <div class="text-sm font-bold">  {{ item.to }}</div>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>

  <ChoiceCurrencyModal
    v-if="showCurrencySelector"
    :limit-currencies="currencyList"
    :model-value="formData.settlementCurrency ?? undefined"
    @update:model-value="formData.settlementCurrency = ($event as string | undefined)"
    @close="showCurrencySelector = false"
  />
</template>

<script lang="ts" setup>
import { ColorableIcon } from '#components';

const { getCurrency } = useProfile()
const { getTransactionAmountInfo, getTransactionAmountWithType } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  modelValue: UpsertFullTransaction,
  isIconEditable: boolean,
  exRateMap: { [key: string]: number }
}

const props = withDefaults(defineProps<Props>(), {});
const emit = defineEmits<{
  'update:modelValue': [modelValue: UpsertFullTransaction],
  'update:ex-rate': [from: string, to: string, spcExRate?: number],
  'close': []
}>();

// ---------- Data ----------
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 匯率列表
const exRateList = computed(() => {
  return Object.entries(props.exRateMap ?? {}).map(([key, value]) => {
    const from = key.substring(0, 3)
    const to = key.substring(3, 6)
    return {
      from: from,
      to: to,
      exRate: value
    }
  })
})
// 該交易的所有貨幣
const currencyList = computed(() => {
  return [...new Set(exRateList.value.map(item => [item.from, item.to]).flat())]
})
// 排除相同貨幣的匯率
const exRateExcludeSameKeys = computed(() => {
  return exRateList.value.filter(item => item.from !== item.to)
})
// 快取的交易表頭資料
const txnHeader = computed(() => {
  // 計算金流方向
  const transactionAmountInfo = getTransactionAmountInfo(formData.value as StatisticFullTransaction);
  const {
    amount,
    amountType,
  } = getTransactionAmountWithType(transactionAmountInfo);

  return {
    iconColor: formData.value.iconColor ?? '#454545',
    iconPath: formData.value.iconPath ?? 'mdi:cart',
    name: formData.value.name,
    amount: amount,
    amountType: amountType,
    currency: formData.value.settlementCurrency ?? getCurrency.value
  }
})
// 貨幣選擇器選擇的貨幣
const settlementCurrencyLabel = computed(() => {
  return currencies.value.find(item => item.value === formData.value.settlementCurrency)?.label
})
// 是否顯示貨幣選擇器
const showCurrencySelector = ref(false)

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

// ---------- Function ----------
/**
 * 更新圖示顏色
 * @param iconColor 圖示顏色
 */
const updateIconColor = (iconColor: string | null) => {
  formData.value.iconColor = iconColor ?? '#454545'
}
/**
 * 更新圖示路徑
 * @param iconPath 圖示路徑
 */
const updateIconPath = (iconPath: string | null) => {
  formData.value.iconPath = iconPath ?? 'mdi:cart'
}
/**
 * 更新名稱
 * @param name 名稱
 */
const updateName = (name: string | null) => {
  formData.value.name = name
}
/**
 * 更新匯率
 * @param currencyFrom 來源貨幣
 * @param currencyTo 目標貨幣
 * @param exRate 匯率
 */
 const updateExRate = (currencyFrom: string, currencyTo: string, exRate?: number) => {
  emit('update:ex-rate', currencyFrom, currencyTo, exRate)
}

// ---------- Life Cycle ----------
// 當結算貨幣變化時檢查匯率是否需要全域更新
watch(() => formData.value.settlementCurrency, () => {
  for (const detail of formData.value.details ?? []) {
    updateExRate(detail.currency!, formData.value.settlementCurrency!)
  }
})
</script>
