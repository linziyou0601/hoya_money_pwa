<template>
  <TemplateModal
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => close()
      },
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <div class="flex gap-2">
          <UInput 
            v-model="search"
            icon="i-heroicons-magnifying-glass-solid"
            :placeholder="$t('select.search_transaction')"
            class="w-full"
            :autofocus="false"
            tabindex="-1"
            :ui="{
              base: 'ring-input! text-center',
            }"
          />
          <UButton
            variant="soft"
            icon="i-heroicons-funnel-solid"
            @click="showFilter = true"
          />
        </div>

        <div v-if="tags.length > 0" class="flex flex-wrap gap-1">
          <div v-for="tag in tags" :key="tag" class="bg-white/40 dark:bg-neutral-500/20 rounded-md px-3 py-1 text-xs text-primary-600 dark:text-primary-500">
            {{ tag }}
          </div>
        </div>

        <div class="flex-1 flex flex-col gap-2 max-h-[calc(80dvh-4rem)] overflow-y-auto">
          <!-- Transaction List -->
          <div v-if="filteredTransactionStatisticInfo.length > 0" v-bind="containerProps" class="flex-1">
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
                  :key="item.data.txnHeader.id"
                  :transaction-info="item.data"
                  :selected="transactionIds.includes(item.data.txnHeader.id!)"
                  @click="selectTransaction(item.data)"
                />
              </div>
            </div>
          </div>
          <div v-else class="flex flex-col gap-2 justify-center items-center h-full min-h-64">
            <UIcon name="i-heroicons-banknotes-solid" class="w-16 h-16 text-muted" />
            <p class="text-muted">{{ $t('transaction.no_transactions') }}</p>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
  <ChoiceTransactionFilterModal
    v-if="showFilter"
    v-model="filter"
    @close="showFilter = false"
  />
</template>

<script lang="ts" setup>
import { useVirtualList } from '@vueuse/core';
import type { TransactionFilterCriteria, TransactionStatisticInfo } from '~/types/transaction';

const { locale } = useI18n()

const { getHeaderTransactionStatisticInfoByCriteria } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  excludeIds?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  excludeIds: () => []
})

const emit = defineEmits<{
  'select': [string],
  'close': []
}>();

// ---------- Data ----------
// 選擇的交易標頭
const transactionIds = ref<string[]>([])
// 搜尋
const search = ref('')
// 標籤
const tags = computed(() => {
  return extractTags(search.value)
})
// 是否顯示過濾條件
const showFilter = ref(false)
// 過濾條件
const filter = ref<TransactionFilterCriteria>({
    isRange: true,
    dayRange: undefined,
    startDate: null,
    endDate: null,
    accountIds: [],
    categoryIds: [],
    projectIds: []
})
// 開始日期
const startDate = computed(() => {
  return filter.value?.startDate
})
// 結束日期
const endDate = computed(() => {
  return filter.value?.endDate
})
// 過濾後的交易標頭分組
const filteredTransactionStatisticInfo = computed(() => {
  return getHeaderTransactionStatisticInfoByCriteria(
    search.value,
    filter.value,
    startDate.value,
    endDate.value
  ).value.filter(txn => !props.excludeIds.includes(txn.txnHeader.id!))
})
// 交易統計資訊
const { list, containerProps, wrapperProps } = useVirtualList(computed(() => filteredTransactionStatisticInfo.value), {
  itemHeight: 75,
})

// ---------- Function ----------
/**
 * 選擇交易
 * @param transaction 交易
 */
const selectTransaction = (transaction: TransactionStatisticInfo) => {
  emit('select', transaction.txnHeader.id!)
}

/**
 * 關閉
 */
const close = () => {
  emit('close')
}
</script>
