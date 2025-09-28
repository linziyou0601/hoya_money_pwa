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
      <div class="flex flex-col gap-2">
        <!-- Title -->
        <div class="flex justify-center items-center gap-4 pt-2">
          <div class="flex justify-center items-center">
            <ColorableIcon
              :icon-color-value="categoryStat.color"
              :icon-path-value="categoryStat.icon"
              :size="16"
              :rounded="3"
            />
          </div>

          <div class="flex justify-start items-center">
            <div class="text-xl font-bold">{{ categoryStat.name }}</div>
          </div>
        </div>

        <!-- Transaction List -->
        <div v-if="filteredTransactionStatisticInfo.length > 0" v-bind="containerProps" class="flex-1 flex flex-col">
          <div v-bind="wrapperProps" class="flex-1 flex flex-col gap-2">
            <div v-for="item in list" :key="item.index">
              <!-- Date Header (如不是同一天，則顯示第一筆日期) -->
              <div
                v-if="!isSameDate(item.data.txnHeader.datetime, list[item.index - 1]?.data.txnHeader.datetime)"
                class="flex items-center justify-between px-2 pb-1 text-xs"
              >
                {{ formatYYYYMMDDEEEEText(locale, item.data.txnHeader.datetime) }}
              </div>

              <!-- Date Transaction -->
              <CardTransaction
                :key="item.data.id"
                :transaction-info="item.data"
                :selected="false"
                :show-icon="false"
                @click="emit('select-transaction', item.data.txnHeader.id)"
              />
            </div>
          </div>
        </div>
        <div v-else class="flex flex-col gap-2 justify-center items-center min-h-[12rem] h-full">
          <UIcon name="i-heroicons-banknotes-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('transaction.no_transactions') }}</p>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import { useVirtualList } from '@vueuse/core'
import type { CategoryStat, TransactionStatisticInfo } from '~/types/transaction'

const { locale } = useI18n()

// ---------- Properties ----------
interface Props {
  categoryStat: CategoryStat,
  transactionStatisticInfo: TransactionStatisticInfo[],
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'select-transaction': [transactionId?: string],
  'close': []
}>()

// ---------- Data ----------
// 交易統計資訊
const filteredTransactionStatisticInfo = computed(() => {
  return props.transactionStatisticInfo.filter((info) => {
    // 因為來源是 detail 的統計資訊，所以基本上只有一筆，所以直接用 some 即可
    return info.txnDetails.some((detail) => detail.categoryId === props.categoryStat.id)
  })
})
// 交易統計資訊
const { list, containerProps, wrapperProps } = useVirtualList(computed(() => filteredTransactionStatisticInfo.value), {
  itemHeight: 70,
})

console.log("filteredTransactionStatisticInfo", filteredTransactionStatisticInfo.value)
</script>
