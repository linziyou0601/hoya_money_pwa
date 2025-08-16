<template>
  <TemplateModal
    :icon="'i-heroicons-arrow-path-solid'"
    :title="$t('transaction.periodic')"
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => emit('close')
      },
      {
        label: $t('periodic.frequency_text.once_interval'),
        icon: 'i-heroicons-clock-solid',
        color: 'blue',
        onClick: () => emit('submit', null)
      },
      {
        label: $t('common.confirm'),
        icon: 'i-heroicons-check-circle-solid',
        color: 'blue',
        onClick: () => {
          const rruleString = getRRuleString()
          emit('submit', rruleString)
        }
      }
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-4 pb-2">
        <!-- 頻率和間隔選擇 -->
        <div class="flex items-center gap-2">
          <div class="text-sm whitespace-nowrap">
            {{ $t("periodic.every") }}
          </div>
          
          <!-- 間隔輸入 -->
          <UInput
            v-model.number="periodicData.interval"
            type="number"
            :min="1"
            class="w-20"
            :ui="{ base: 'ring-input! text-center' }"
          />
          
          <!-- 頻率選擇 -->
          <USelect 
            v-model="periodicData.frequency"
            :items="frequencyOptions"
            class="flex-1 flex items-center justify-center"
            :ui="{ base: 'ring-input!' }"
          />
        </div>

        <!-- 星期選擇 (僅週頻率顯示) -->
        <div v-if="periodicData.frequency === 'weekly'" class="grid grid-cols-7 gap-1">
          <UButton
            v-for="(item, index) in weekDayOptions"
            :key="index"
            :label="item.label.substring(0, 2)"
            :variant="periodicData.weekdays?.includes(index) ? 'solid' : 'soft'"
            class="flex items-center justify-center py-1 px-0"
            @click="onToggleWeekDay(index)"
          />
        </div>

        <!-- 月份日期選擇 (僅月頻率顯示) -->
        <div v-if="periodicData.frequency === 'monthly'" class="flex items-center gap-2">
          <div class="text-sm whitespace-nowrap">
            {{ $t("periodic.frequency_text.on") }}
          </div>
          
          <!-- 第幾天 -->
          <USelect 
            :items="dayOptions"
            class="flex-1 flex items-center justify-center"
            :ui="{ base: 'ring-input!' }"
            :model-value="periodicData.monthday?.toString() || ''"
            @update:model-value="periodicData.monthday = parseInt($event.toString())"
          />

          <div class="text-sm whitespace-nowrap">
            {{ $t("periodic.frequency_text.day") }}
          </div>
        </div>

        <!-- 結束日期選擇 -->
        <div class="flex items-center gap-2">
          <div class="text-sm whitespace-nowrap">
            {{ $t("periodic.frequency_text.until") }}
          </div>

          <UPopover class="flex-1">
            <UButton
              variant="soft"
              :block="true"
              icon="i-heroicons-calendar-solid"
              class="flex-1 cursor-pointer"
              :ui="{ base: 'ring-input!' }"
            >
              {{ periodicData.until ? formatYYYYMMDDText(periodicData.until) : $t('periodic.frequency_text.infinity') }}
            </UButton>

            <template #content>
              <UCalendar v-model="calendarUntilDate" class="p-2" :locale="locale" />
              <div class="flex justify-between pl-2 pr-2 pb-2 gap-2">
                <UButton variant="soft" :block="true" @click="setUntilDateToToday">
                  {{ $t('common.today') }}
                </UButton>
                <UButton 
                  v-if="periodicData.until !== null"
                  variant="soft" 
                  :block="true"
                  color="error"
                  @click="clearUntilDate"
                >
                  {{ $t('periodic.frequency_text.infinity') }}
                </UButton>
              </div>
            </template>
          </UPopover>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import { CalendarDate } from '@internationalized/date'

const { locale, t: $t } = useI18n()
const { createRRuleString, parseRRule, getFrequencyFromRRule } = usePeriodics()

// ---------- Properties ----------
interface Props {
  rruleString?: string | null
}

const props = withDefaults(defineProps<Props>(), {
  rruleString: null
})

const emit = defineEmits<{
  'close': []
  'submit': [val: string | null]
}>()

// ---------- Data ----------
const periodicData = reactive<PeriodicFrequency>({
  frequency: 'daily',
  interval: 1,
  weekdays: [],
  monthday: 1,
  until: null,
  
  // 如果有初始 RRule，覆蓋預設值
  ...(() => {
    if (!props.rruleString) return {}
    const parsed = getFrequencyFromRRule(parseRRule(props.rruleString))
    return {
      frequency: parsed.frequency,
      interval: parsed.interval || 1,
      weekdays: parsed.weekdays || [],
      monthday: parsed.monthday || 1,
      until: parsed.until || null
    }
  })()
})

// 本頁面使用的的結束日期變數
const calendarUntilDate = computed({
  get: () => {
    const date = getDateFromIsoString(periodicData.until)
    if (!date) return undefined
    const endOfDate = getEndOfDate(date)
    return new CalendarDate(endOfDate.getFullYear(), endOfDate.getMonth() + 1, endOfDate.getDate())
  },
  set: (value) => {
    const date = value ? new Date(value.year, value.month - 1, value.day) : null
    if (!date) {
      periodicData.until = null
    } else {
      periodicData.until = getEndOfDate(date)
    }
  }
})

// ---------- Options ----------
// 頻率選擇
const frequencyOptions: ComputedRef<ChoiceItem[]> = computed(() => [
  { value: 'daily', label: $t("option.frequency.day") },
  { value: 'weekly', label: $t("option.frequency.week") },
  { value: 'monthly', label: $t("option.frequency.month") },
  { value: 'yearly', label: $t("option.frequency.year") }
])
// 星期選擇
const weekDayOptions: ComputedRef<ChoiceItem[]> = computed(() => [
  { value: '0', label: $t("option.weekdays.monday") }, // 週一
  { value: '1', label: $t("option.weekdays.tuesday") }, // 週二
  { value: '2', label: $t("option.weekdays.wednesday") }, // 週三
  { value: '3', label: $t("option.weekdays.thursday") }, // 週四
  { value: '4', label: $t("option.weekdays.friday") }, // 週五
  { value: '5', label: $t("option.weekdays.saturday") }, // 週六
  { value: '6', label: $t("option.weekdays.sunday") }  // 週日
])
// 月份日期選擇
const dayOptions: ComputedRef<ChoiceItem[]> = computed(() => [
  ...Array.from({ length: 31 }, (_, i) => ({
    value: (i + 1).toString(),
    label: (i + 1).toString()
  })),
  {
    value: '-1',
    label: $t("periodic.frequency_text.last_day")
  }
])

// ---------- Functions ----------
/**
 * 切換星期選擇
 * 
 * @param dayIndex - 星期索引
 */
const onToggleWeekDay = (dayIndex: number) => {
  const weekdays = periodicData.weekdays || []
  const index = weekdays.indexOf(dayIndex)
  if (index === -1) {
    weekdays.push(dayIndex)
  } else {
    weekdays.splice(index, 1)
  }
  periodicData.weekdays = weekdays
}

/**
 * 設置結束日期為今天
 */
const setUntilDateToToday = () => {
  const today = new Date()
  periodicData.until = today
}

/**
 * 清除結束日期
 */
const clearUntilDate = () => {
  periodicData.until = null
}

/**
 * 取得rrule字串
 * 
 * @returns rrule字串
 */
const getRRuleString = (): string => {
  // 根據頻率類型處理不同的資料
  if (periodicData.frequency === 'weekly' && (!periodicData.weekdays || periodicData.weekdays.length === 0)) {
    // 如果是週頻率但沒選擇星期，預設選擇今天
    const today = new Date().getDay()
    const mondayBasedDay = today === 0 ? 6 : today - 1 // 轉換為週一為0的索引
    periodicData.weekdays = [mondayBasedDay]
  }
  
  if (periodicData.frequency === 'monthly' && !periodicData.monthday) {
    periodicData.monthday = 1
  }

  return createRRuleString(periodicData)
}

// ---------- Lifecycle ----------
// 當頻率改變時清空不相關的資料
watch(() => periodicData.frequency, (newFreq) => {
  if (newFreq !== 'weekly') {
    periodicData.weekdays = []
  }
  if (newFreq !== 'monthly') {
    periodicData.monthday = undefined
  }
  if (newFreq === 'monthly' && !periodicData.monthday) {
    periodicData.monthday = 1
  }
})

// 將 monthday 轉換為數字類型
watch(() => periodicData.monthday, (newDay) => {
  if (typeof newDay === 'string') {
    periodicData.monthday = parseInt(newDay)
  }
})
</script>