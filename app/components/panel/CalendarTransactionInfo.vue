<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-2 h-full px-2 pb-2 md:px-4 md:pb-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Date Period -->
    <ChoiceCalendar
      v-model:date-value="date"
      v-model:bi-week-value="biWeek"
      :event-count-callback="getEventCount"
    />

    <!-- Transaction List -->
    <div
      class="flex-1 flex flex-col gap-2 min-h-0 overflow-y-auto no-scrollbar"
    >
      <!-- Project List -->
      <div v-if="projects.length > 0" class="flex flex-col gap-2">
        <div class="flex items-center justify-between px-2 text-xs font-semibold text-primary">
          {{ $t('project.in_progress_projects') }}
        </div>

        <SwipeCarousel
            :items="projects.map((_, index) => index)"
          >
          <template #default="{ index }">
            <CardProject
              :project="projects[index]!"
              :date="date"
              :selected="false"
            />
          </template>
        </SwipeCarousel>
      </div>

      <!-- Periodic List -->
      <div v-if="periodics.length > 0" class="flex flex-col gap-2">
        <div class="flex items-center justify-between px-2 text-xs font-semibold text-primary">
          {{ $t('periodic.unrealized_periodics') }}
        </div>

        <CardPeriodic
          v-for="periodic in periodics"
          :key="periodic.id"
          :periodic="periodic"
          :date="date"
          :selected="false"
          class="cursor-pointer"
          @click="selectedPeriodic = periodic"
        />
      </div>

      <!-- Transaction List -->
      <div ref="transactionListEl" class="flex-1 flex flex-col gap-2">
        <div class="flex items-center justify-between px-2 text-xs font-semibold text-primary">
          {{ $t('transaction.today_transactions') }}
        </div>

        <!-- Date Transaction -->
        <CardTransaction
          v-for="txnInfo in transactionStatisticInfo"
          :key="txnInfo.id"
          :transaction-info="txnInfo"
          :selected="false"
          @click="emit('select-transaction', txnInfo.txnHeader.id)"
        />

        <div v-if="transactionStatisticInfo.length === 0" class="flex-1 flex flex-col gap-2 justify-center items-center">
          <UIcon name="i-heroicons-banknotes-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('transaction.no_transactions') }}</p>
        </div>
      </div>

      <!-- Spacing Skeleton -->
      <div class="bottom-inner-nav-spacing" />
    </div>
  </div>

  <TransactionInfoModal
    v-if="selectedPeriodicTransactionInfo"
    :transaction-info="selectedPeriodicTransactionInfo"
    :editable="false"
    realizable
    @close="selectedPeriodic = null"
    @realize="realizePeriodic"
  />
</template>

<script lang="ts" setup>
import type { UseSwipeDirection } from "@vueuse/core"
import { usePointerSwipe, useSwipe } from "@vueuse/core"
import type { Periodic, Project, TxnDetail } from '~/database/schemas'

const { allProjectMap, getGroup: getProjectGroup } = useProjects()
const { allPeriodicMap, getNextExecution } = usePeriodics()
const { allTxnHeaderMap } = useTransactions()
const { getHeaderTransactionStatisticInfo, getTransactionInfo } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  dateValue?: Date;
}

const props = withDefaults(defineProps<Props>(), {
  dateValue: () => new Date(),
})

const emit = defineEmits<{
  'update:dateValue': [dateValue: Date],
  'select-transaction': [transactionId?: string],
  'realize-periodic': [periodic: Periodic, date: Date]
}>()


// ---------- Data ----------
// 日期
const date = computed({
  get: () => props.dateValue,
  set: (value) => {
    emit('update:dateValue', value)
  }
})
// 是否雙週
const biWeek = ref(true)
// 交易統計資訊列表
const transactionStatisticInfo = computed(() => {
  return getHeaderTransactionStatisticInfo(() => true, getStartOfDate(date.value), getEndOfDate(date.value)).value
})

// ---------- Data for Related Card ----------
// 進行中專案
const projects: ComputedRef<Project[]> = computed(() => {
  return Object.values(allProjectMap.value)
    .filter(project => project.toBeShown)
    .filter(project => getProjectGroup(project, date.value) === '進行中')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) ?? []
})
// 待實現週期性
const periodics: ComputedRef<Periodic[]> = computed(() => {
  return Object.values(allPeriodicMap.value)
    // 下一個執行日期為今天
    .filter(periodic => {
      const nextExecution = getNextExecution(periodic, date.value)
      return nextExecution !== null && isSameDate(nextExecution, date.value)
    })
    // 今天的交易沒有相同ID的
    .filter(periodic => {
      return transactionStatisticInfo.value.every(txnInfo => txnInfo.txnHeader.periodicId !== periodic.id)
    })
})
// 選中的週期性
const selectedPeriodic = ref<Periodic | null>(null)
// 選中的週期性交易資訊
const selectedPeriodicTransactionInfo = computed(() => {
  if (!selectedPeriodic.value) return null
  const fullTxn: StatisticFullTransaction = {
    ...selectedPeriodic.value.savedTxnHeader,
    datetime: date.value,
    details: selectedPeriodic.value.savedTxnHeader.txnDetails.map(detail => ({ ...detail })) as TxnDetail[]
  }
  return getTransactionInfo(fullTxn).value
})

// ---------- Function ----------
/**
 * 取得事件數量
 * @param date 日期
 * @returns 事件數量
 */
const getEventCount = (date: Date) => {
  return Object.values(allTxnHeaderMap.value).filter(txnHeader => isSameDate(txnHeader.datetime, date)).length
}

const realizePeriodic = () => {
  if (!selectedPeriodic.value) return
  const finalDate = isSameDate(new Date(), date.value)
    ? new Date() // 如果今天，則取目前時間
    : date.value // 如果非今天，則取選中的日期(通常是當日00:00:00)
  emit('realize-periodic', selectedPeriodic.value, finalDate)
  selectedPeriodic.value = null
}

// -------------------- Swiper --------------------
// 取得 transactionList 元素
const transactionListEl = ref();
// 是否正在 swipe
const swipeEventStart = ref(false);
// 處理 swipe 事件
const onSwipeTransactionList = (e: Event, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    date.value = getDateAddDays(date.value, 1)
  } else if (direction === "right") {
    date.value = getDateAddDays(date.value, -1)
  }
  // 200ms 後重置 swipeEventStart
  requestAnimationFrame(() => {
    swipeEventStart.value = false;
  });
};
// 處理 pointer swipe 事件
usePointerSwipe(transactionListEl, {
  onSwipeEnd: onSwipeTransactionList,
});
// 處理 swipe 事件
useSwipe(transactionListEl, {
  onSwipeEnd: onSwipeTransactionList,
});
</script>
