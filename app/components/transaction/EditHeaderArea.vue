<template>
  <div class="flex gap-2">
    <!-- Header -->
    <div
      v-if="(txnDetailList?.length ?? 0) > 1"
      class="flex flex-col items-center justify-center gap-0.5 pr-3 border-r border-gray-200 dark:border-gray-700"
    >
      <ColorableIcon
        :icon-color-value="txnHeader.iconColor"
        :icon-path-value="txnHeader.iconPath"
        :size="12"
        :rounded="2.5"
        class="cursor-pointer"
        @click="emit('click-header')"
      />
      <div class="text-xs text-center whitespace-nowrap overflow-x-auto no-scrollbar max-w-13">{{ txnHeader.name ?? $t('transaction.no_category') }}</div>
      <div class="text-xs text-center whitespace-nowrap overflow-x-auto no-scrollbar max-w-13" :class="getAmountClass(txnHeader.amountType)">{{
        formatAmount({
          amount: txnHeader.amount,
          currency: txnHeader.currency,
          withSymbol: true,
        })
      }}</div>
    </div>

    <!-- Detail List -->
    <div class="flex gap-4 p-2 overflow-x-auto no-scrollbar">
      <!-- Detail Item -->
      <div
        v-for="item in txnDetailList"
        :key="item.detail.id"
        class="flex flex-col items-center justify-center gap-0.5"
      >
        <UContextMenu
          :items="[
            {
              label: $t('common.delete'),
              icon: 'i-heroicons-trash-solid',
              color: 'error' as const,
              disabled: (txnDetailList?.length ?? 0) <= 1,
              onClick: () => {
                emit('delete-detail', item.detail)
              }
            }
          ]"
        >
          <ColorableIcon
            :icon-color-value="item.iconColor"
            :icon-path-value="item.iconPath"
            :size="12"
            :rounded="2.5"
            :border-width="item.isSelected ? 3 : undefined"
            :border-color="item.isSelected ? `color-mix(in srgb, ${item.iconColor || 'var(--color-primary)'} 50%, transparent)` : undefined"
            class="cursor-pointer"
            @click="emit('select-detail', item.detail)"
          />
        </UContextMenu>
        <div class="text-xs text-center whitespace-nowrap overflow-x-auto no-scrollbar max-w-13">{{ item.name ?? $t('transaction.no_category') }}</div>
        <div class="text-xs text-center whitespace-nowrap overflow-x-auto no-scrollbar max-w-13" :class="getAmountClass(item.amountType)">{{
          formatAmount({
            amount: item.detail.amount,
            currency: item.detail.currency ?? 'TWD',
            withSymbol: true,
          })
        }}</div>
      </div>

      <!-- Virtual Detail Item for Add Detail -->
      <div class="flex flex-col items-center justify-center gap-0.5">
        <ColorableIcon
          :icon-color-value="'#33333316'"
          :icon-path-value="'i-heroicons-plus-solid'"
          :size="12"
          :rounded="2.5"
          class="cursor-pointer"
          @click="emit('select-detail', undefined)"
        />
        <div class="text-xs text-center whitespace-nowrap overflow-x-auto no-scrollbar max-w-13">&emsp;</div>
        <div class="text-xs text-center whitespace-nowrap overflow-x-auto no-scrollbar max-w-13">&emsp;</div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
const { getCurrency } = useProfile()
const { allCategoryMap } = useCategories()
const { getTransactionAmountInfo, getTransactionAmountWithType } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  transaction: UpsertFullTransaction,
  isSelected: (detail: UpsertTxnDetail) => boolean
}

const props = withDefaults(defineProps<Props>(), {});
const emit = defineEmits<{
  'click-header': [],
  'select-detail': [detail?: UpsertTxnDetail],
  'delete-detail': [detail?: UpsertTxnDetail]
}>();

// ---------- Data ----------
// 快取的交易表頭資料
const txnHeader = computed(() => {
  // 計算金流方向
  const transactionAmountInfo = getTransactionAmountInfo(props.transaction as StatisticFullTransaction);
  const {
    amount,
    amountType,
  } = getTransactionAmountWithType(transactionAmountInfo);

  return {
    iconColor: props.transaction.iconColor ?? '#454545',
    iconPath: props.transaction.iconPath ?? 'mdi:cart',
    name: props.transaction.name,
    amount: amount,
    amountType: amountType,
    currency: props.transaction.settlementCurrency ?? getCurrency.value
  }
})
// 快取的交易明細資料
const txnDetailList = computed(() => {
  return props.transaction.details?.map(detail => {
    const category = allCategoryMap.value[detail.categoryId!]
    return {
      detail,
      iconColor: category?.iconColor ?? '#454545',
      iconPath: category?.iconPath ?? 'ic:baseline-touch-app',
      name: category?.name,
      amount: detail.amount,
      amountType: category?.group ?? '支出',
      currency: detail.currency ?? getCurrency.value,
      isSelected: props.isSelected(detail)
    }
  })
})

// ---------- Function ----------
/**
 * 取得金額類型
 * @param amountType 金額類型
 * @returns 金額類型
 */
const getAmountClass = (amountType: string) => {
  return amountType === '支出'
    ? 'text-amount-negative'
    : amountType === '收入'
      ? 'text-amount-success'
      : 'text-amount-primary'
}
</script>
