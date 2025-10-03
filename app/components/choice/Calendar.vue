<template>
  <div ref="calendarEl">
    <div class="flex flex-col gap-2">
      <!-- Header -->
      <div class="flex justify-between items-center gap-3">
        <div class="flex-1 flex justify-start items-center">
          <UButton
            variant="ghost"
            size="sm"
            class="p-2"
            @click="onPrevious"
          >
            <UIcon name="i-heroicons-chevron-left" class="w-5 h-5" />
          </UButton>
        </div>
        <div class="flex justify-between items-center">
          <UPopover class="flex-1">
            <UButton
              variant="soft"
              :block="true"
              class="flex-1 cursor-pointer"
              :ui="{  base: 'ring-input! ring-0! bg-transparent! text-default p-0' }" 
            >
              {{ formatYYYYMMDDText(selectedDate) }}
            </UButton>

            <template #content>
              <UCalendar v-model="selectedCalendarDate" :locale="locale" class="p-2" />
              <div class="flex justify-between pl-2 pr-2 pb-2">
                <UButton variant="soft" :block="true" @click="updateDateToToday">
                  {{ $t('common.today') }}
                </UButton>
              </div>
            </template>
          </UPopover>
        </div>
        <div class="flex-1 flex justify-end items-center">
          <UButton
            variant="ghost"
            size="sm"
            class="p-2"
            @click="biWeek = !biWeek"
          >
            <UIcon :name="biWeek ? 'fluent:calendar-week-start-28-regular' : 'fluent:calendar-month-28-regular'" class="w-5 h-5" />
          </UButton>
          <UButton
            variant="ghost"
            size="sm"
            class="p-2"
            @click="onNext"
          >
            <UIcon name="i-heroicons-chevron-right" class="w-5 h-5" />
          </UButton>
        </div>
      </div>

      <!-- DaysOfWeek -->
      <div class="grid grid-cols-7 gap-1 gap-y-3">
        <div
          v-for="day in daysOfWeek"
          :key="day"
          class="text-center font-bold text-sm"
          :class="{
            'text-secondary': day === 0 || day === 6
          }"
        >
          {{ $t(WEEK_DAY_I18N_KEYS[`d${day}` as keyof typeof WEEK_DAY_I18N_KEYS]) }}
        </div>
      </div>

      <!-- Date -->
      <div class="grid grid-cols-7 gap-1 gap-y-3">
        <div
          v-for="(dateOfMonth, index) in datesOfMonth"
          :key="index"
          class="text-center font-bold text-sm cursor-pointer flex flex-col justify-center items-center gap-0.5 pb-1.5"
          :class="{
            'date-today': isSameDate(new Date(), dateOfMonth.date),
            'date-selected': isSameDate(selectedDate, dateOfMonth.date),
            'text-muted/50': !dateOfMonth.isThisMonth,
          }"
          @click="() => selectedDate = dateOfMonth.date"
        >
          <div class="font-bold">{{ dateOfMonth.date.getDate() }}</div>
          <div class="flex justify-center items-center gap-1">
            <UChip v-for="i in Math.min(5, dateOfMonth.eventCount)" :key="i" color="primary" size="2xs" />
          </div>
        </div>
      </div>
    </div>

    <!-- BiWeek -->
    <div class="flex justify-center items-center py-2">
      <div class="w-30 h-1 rounded-full bg-neutral-400/20 dark:bg-neutral-200/10 cursor-pointer" @click="biWeek = !biWeek" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { CalendarDate } from '@internationalized/date';
import type { UseSwipeDirection } from "@vueuse/core";
import { usePointerSwipe, useSwipe } from "@vueuse/core";

const { locale } = useI18n();

interface DateOfMonth {
  date: Date;
  isThisMonth: boolean;
  isToday: boolean;
  eventCount: number;
}

// ---------- Properties ----------
interface Props {
  dateValue: Date;
  biWeekValue?: boolean;
  eventCountCallback?: (date: Date) => number;
}

const props = withDefaults(defineProps<Props>(), {
  biWeekValue: false,
  eventCountCallback: () => 0,
})

const emit = defineEmits<{
  'update:dateValue': [date: Date],
  'update:biWeekValue': [biWeek: boolean]
}>()

// ---------- Data ----------
// 目前選擇的日期
const selectedDate = computed({
  get: () => props.dateValue,
  set: (value) => {
    emit('update:dateValue', value)
  }
})
// 目前選擇的日期 - for UCalendar
const selectedCalendarDate = computed({
  get: () => {
    const date = selectedDate.value
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => {
    if (!value) return
    selectedDate.value = new Date(value.year, value.month - 1, value.day)
  }
})
// 是否雙週
const biWeek = computed({
  get: () => props.biWeekValue,
  set: (value) => {
    emit('update:biWeekValue', value)
  }
})
// 星期幾
const daysOfWeek: number[] = [0, 1, 2, 3, 4, 5, 6];
// 當月日期列表
const datesOfMonth = computed(() => {
  const today = new Date();
  const year = selectedDate.value.getFullYear();
  const month = selectedDate.value.getMonth();
  let firstDay = new Date(year, month, 1);
  let lastDay = new Date(year, month + 1, 0);
  const days: DateOfMonth[] = [];

  // 雙週模式
  if (biWeek.value) {
    // 計算和年度起始日期相差的天數
    const baseDate = getBiWeeklyBaseDate(selectedDate.value);
    const diffDays = daysBetween(selectedDate.value, baseDate);
    const biWeeklyIndex = Math.floor(diffDays / 14);

    // 每14天為一個雙週，計算今日所在的雙週的起始日期及結束日期
    firstDay = getDateAddDays(baseDate, biWeeklyIndex * 14);
    lastDay = getDateAddDays(firstDay, 13);
  }

  // 前一個月
  if (firstDay.getDay() !== 0) {
    firstDay = getDateAddDays(firstDay, -firstDay.getDay());
  }

  // 下一個月
  if (lastDay.getDay() !== 6) {
    lastDay = getDateAddDays(lastDay, 6 - lastDay.getDay());
  }

  // 填入日期
  for (let d = firstDay; d <= lastDay; d = getDateAddDays(d, 1)) {
    days.push({
      date: d,
      isThisMonth: isSameMonth(selectedDate.value, d),
      isToday: isSameDate(today, d),
      eventCount: props.eventCountCallback?.(d),
    });
  }

  return days;
});
const WEEK_DAY_I18N_KEYS = {
  'd0': 'option.weekdays.sunday',
  'd1': 'option.weekdays.monday',
  'd2': 'option.weekdays.tuesday',
  'd3': 'option.weekdays.wednesday',
  'd4': 'option.weekdays.thursday',
  'd5': 'option.weekdays.friday',
  'd6': 'option.weekdays.saturday'
}

// ---------- Functions ----------
/**
 * 上一個月
 */
const onPrevious = () => {
  if (biWeek.value) {
    selectedDate.value = new Date(
      selectedDate.value.getFullYear(),
      selectedDate.value.getMonth(),
      selectedDate.value.getDate() - 14
    );
  } else {
    selectedDate.value = new Date(
      selectedDate.value.getFullYear(),
      selectedDate.value.getMonth() - 1,
      1
    );
  }
}

/**
 * 下一個月
 */
const onNext = () => {
  if (biWeek.value) {
    selectedDate.value = new Date(
      selectedDate.value.getFullYear(),
      selectedDate.value.getMonth(),
      selectedDate.value.getDate() + 14
    );
  } else {
    selectedDate.value = new Date(
      selectedDate.value.getFullYear(),
      selectedDate.value.getMonth() + 1,
      1
    );
  }
}

/**
 * 更新日期為今天
 */
const updateDateToToday = () => {
  const dt = new Date()
  selectedCalendarDate.value = new CalendarDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}

/**
 * 取得雙週模式的基準日期
 * @param targetDate - 目標日期
 * @returns 基準日期
 */
const getBiWeeklyBaseDate = (targetDate: Date) => {
  // 找到今年1/1所在週的星期日作為基準點
  const year = targetDate.getFullYear();
  const jan1 = new Date(year, 0, 1); // 1月1日
  
  // 找到1/1所在週的星期日（可能在去年）
  const jan1DayOfWeek = jan1.getDay(); // 0=星期日, 1=星期一...
  const baseDate = new Date(jan1);
  baseDate.setDate(jan1.getDate() - jan1DayOfWeek); // 回退到星期日
  return baseDate;
}

// -------------------- Swiper --------------------
// 取得 calendar 元素
const calendarEl = ref();
// 是否正在 swipe
const swipeEventStart = ref(false);
// 處理 swipe 事件
const onSwipeCalendar = (e: Event, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    onNext();
  } else if (direction === "right") {
    onPrevious();
  } else if (direction === "up") {
    biWeek.value = true;
  } else if (direction === "down") {
    biWeek.value = false;
  }
  // 200ms 後重置 swipeEventStart
  requestAnimationFrame(() => {
    swipeEventStart.value = false;
  });
};
// 處理 pointer swipe 事件
usePointerSwipe(calendarEl, {
  onSwipeEnd: onSwipeCalendar,
});
// 處理 swipe 事件
useSwipe(calendarEl, {
  onSwipeEnd: onSwipeCalendar,
});
</script>
  
<style scoped>
@import '~/assets/css/main.css';

.date-today {
  @apply rounded-full;
  @apply bg-primary-600/10 dark:bg-primary-500/10;
}

.date-selected {
  @apply rounded-full;
  @apply bg-warning-500/10 dark:bg-warning-500/10;
  @apply text-warning-800 dark:text-warning-500;
}
</style>