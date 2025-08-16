<template>
  <div
    class="glass-sm rounded-lg glass-hoverable p-3 flex items-center justify-between gap-2"
    :class="{
      active: selected,
      'border-2 border-dashed border-primary/30': selected
    }"
  >
    <ColorableIcon
      :icon-color-value="transactionInfo.iconColor"
      :icon-path-value="transactionInfo.iconPath"
      :size="10"
      :rounded="2"
    />
    <div class="flex-1 flex flex-col">
      <div class="flex items-center justify-between gap-2">
        <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar">
          <p class="font-semibold whitespace-nowrap">{{ [transactionInfo.categoryName, transactionInfo.subCategoryName].filter(Boolean).join(' - ') }}</p>
        </div>
        <div class="text-right">
          <p
            class="font-semibold whitespace-nowrap"
            :class="amountClass"
          >
            {{ formatAmount({
              amount: transactionInfo.amount,
              currency: transactionInfo.currency!,
              withSymbol: true,
            }) }}
          </p>
        </div>
      </div>

      <div class="min-w-0 overflow-x-auto no-scrollbar">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs text-muted whitespace-nowrap">{{ periodicDescription }}</p>
          <div v-if="nextExecution" class="flex-shrink-0">
            <span class="text-xs px-2 py-1 rounded-full text-warning-800 dark:text-warning-500 bg-warning-500/10 dark:bg-warning-500/10 whitespace-nowrap">
              {{ $t('periodic.frequency_text.next') }} {{ formatYYYYMMDDText(nextExecution) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { ComposerTranslation } from 'vue-i18n'
import type { Periodic, TxnDetail } from '~/database/schemas'
import type { TransactionInfo } from '~/types/transaction'

const { t: $t } = useI18n()
const { getNextExecution, getRRuleDescription } = usePeriodics()
const { getTransactionInfo } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  periodic: Periodic,
  date?: Date,
  selected: boolean,
}

const props = defineProps<Props>()

// ---------- Data ----------
const transactionInfo: ComputedRef<TransactionInfo> = computed(() => {
  const fullTxn: StatisticFullTransaction = {
    ...props.periodic.savedTxnHeader,
    details: props.periodic.savedTxnHeader.txnDetails.map(detail => ({ ...detail })) as TxnDetail[]
  }
  return getTransactionInfo(fullTxn).value
})
const amountClass = computed(() => {
  return transactionInfo.value.amountType === '轉移'
    ? 'text-amount-primary'
    : transactionInfo.value.amountType === '收入'
      ? 'text-amount-success'
      : 'text-amount-negative'
})
const periodicDescription = computed(() => {
  return getRRuleDescription($t as unknown as ComposerTranslation, props.periodic.rrule, true).value
})
const nextExecution = computed(() => {
  return getNextExecution(props.periodic, props.date)
})
</script>