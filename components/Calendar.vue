<template>
  <div ref="calendarEl" class="container-fluid">
    <!-- Header -->
    <div class="row justify-content-center align-items-center my-2 mx-0">
      <div class="col-auto text-start">
        <client-only>
          <font-awesome-icon
            class="mx-auto cursor-pointer"
            :icon="['fas', 'chevron-left']"
            @click="previousMonth"
          />
        </client-only>
      </div>
      <div class="col fs-h5 fw-700 text-content text-center">
        <div @click="openDatePickerModal">
          {{ Utils.yyyyMMddTextFilter(currentDateOfMonth) }}
        </div>
      </div>
      <div class="col-auto">
        <client-only>
          <font-awesome-icon
            class="mx-auto cursor-pointer"
            :icon="['fas', 'chevron-right']"
            @click="nextMonth"
          />
        </client-only>
      </div>
    </div>

    <!-- DaysOfWeek -->
    <div class="row">
      <div
        v-for="day in daysOfWeek"
        :key="day"
        class="dayOfWeek"
        :class="{ weekend: day === 0 || day === 6 }"
      >
        {{ t(`day_of_week.d${day}`) }}
      </div>
    </div>

    <!-- Date -->
    <div class="row">
      <div
        v-for="(dateOfMonth, index) in datesOfMonth"
        :key="index"
        class="date"
        :class="dateStyle(dateOfMonth)"
        @click="() => onSelectedDate(dateOfMonth.date)"
      >
        {{ dateOfMonth.date.getDate() }}
      </div>
    </div>

    <!-- BiWeek -->
    <div class="row">
      <div class="col-12 text-center">
        <div class="rounded-bar" @click="biWeek = !biWeek" />
      </div>
    </div>

    <!-- PickerModal - DatePicker-->
    <DatePickerModal
      v-if="showDatePickerModal"
      :data="datePickerData"
      :cancel="closeDatePickerModal"
    />
  </div>
</template>
  
<script lang="ts" setup>
import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
import DatePickerInterface from "~/models/date_picker_interface";
const { t } = useI18n();

interface DateOfMonth {
  date: Date;
  isMonth: boolean;
  isToday: boolean;
}

const props = withDefaults(
  defineProps<{
    onSelected?: (date: Date) => void;
  }>(),
  {}
);

const biWeek = ref(false);
const currentDateOfMonth = ref(new Date());
const selectedDate = ref(new Date());

// -------------------- Date Data --------------------
const daysOfWeek: number[] = [0, 1, 2, 3, 4, 5, 6];
const datesOfMonth = computed(() => {
  const today = new Date();
  const year = currentDateOfMonth.value.getFullYear();
  const month = currentDateOfMonth.value.getMonth();
  let firstDay = new Date(year, month, 1);
  let lastDay = new Date(year, month + 1, 0);
  const days: DateOfMonth[] = [];

  // 雙週
  if (biWeek.value) {
    const dayOfWeekOfCurrentDate = currentDateOfMonth.value.getDay();
    // 0: -7, 1: -8, 2: -9, 3: -10, 4: -11, 5: -12, 6: -13
    firstDay = Utils.getDateAddDays(
      currentDateOfMonth.value,
      -(dayOfWeekOfCurrentDate + 7)
    );
    // 0: +6, 1: +5, 2: +4, 3: +3, 4: +2, 5: +1, 6: +0
    lastDay = Utils.getDateAddDays(
      currentDateOfMonth.value,
      6 - dayOfWeekOfCurrentDate
    );
  }

  // 前一個月
  if (firstDay.getDay() !== 0) {
    for (let i = 0; i < firstDay.getDay(); i++) {
      const d = Utils.getDateAddDays(firstDay, -(i + 1));
      days.unshift({
        date: d,
        isMonth: Utils.isSameMonth(currentDateOfMonth.value, d),
        isToday: Utils.isSameDate(today, d),
      });
    }
  }
  // 這個月
  for (let d = firstDay; d <= lastDay; d = Utils.getDateAddDays(d, 1)) {
    days.push({
      date: d,
      isMonth: Utils.isSameMonth(currentDateOfMonth.value, d),
      isToday: Utils.isSameDate(today, d),
    });
  }
  // 下一個月
  if (lastDay.getDay() !== 6) {
    for (let i = 0; i < 6 - lastDay.getDay(); i++) {
      const d = Utils.getDateAddDays(lastDay, i + 1);
      days.push({
        date: Utils.getDateAddDays(lastDay, i + 1),
        isMonth: Utils.isSameMonth(currentDateOfMonth.value, d),
        isToday: Utils.isSameDate(today, d),
      });
    }
  }

  return days;
});

// -------------------- Function --------------------
const dateStyle: (item: DateOfMonth) => any = (item) => {
  return {
    today: Utils.isSameDate(new Date(), item.date),
    selected: Utils.isSameDate(selectedDate.value, item.date),
    notThisMonth: !item.isMonth,
  };
};

const previousMonth: () => void = () => {
  if (biWeek.value) {
    currentDateOfMonth.value = new Date(
      currentDateOfMonth.value.getFullYear(),
      currentDateOfMonth.value.getMonth(),
      currentDateOfMonth.value.getDate() - 14
    );
  } else {
    currentDateOfMonth.value = new Date(
      currentDateOfMonth.value.getFullYear(),
      currentDateOfMonth.value.getMonth() - 1,
      1
    );
  }
};

const nextMonth: () => void = () => {
  if (biWeek.value) {
    currentDateOfMonth.value = new Date(
      currentDateOfMonth.value.getFullYear(),
      currentDateOfMonth.value.getMonth(),
      currentDateOfMonth.value.getDate() + 14
    );
  } else {
    currentDateOfMonth.value = new Date(
      currentDateOfMonth.value.getFullYear(),
      currentDateOfMonth.value.getMonth() + 1,
      1
    );
  }
};

const onSelectedDate = (date: Date) => {
  selectedDate.value = date;
  currentDateOfMonth.value = date;
  props.onSelected?.(Utils.isSameDate(new Date(), date) ? new Date() : date);
};

// -------------------- Swiper --------------------
const calendarEl = ref();
const swipeEventStart = ref(false);
const onSwipeCalendar = (e: any, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    nextMonth();
  } else if (direction === "right") {
    previousMonth();
  } else if (direction === "up") {
    biWeek.value = true;
  } else if (direction === "down") {
    biWeek.value = false;
  }
  setTimeout(() => {
    swipeEventStart.value = false;
  }, 200);
};
usePointerSwipe(calendarEl, {
  onSwipeEnd: onSwipeCalendar,
});
useSwipe(calendarEl, {
  onSwipeEnd: onSwipeCalendar,
});

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData: DatePickerInterface = reactive({
  year: 1970,
  month: 0,
  day: 1,
});
const closeDatePickerModal = () => {
  showDatePickerModal.value = false;
};

// -------------------- Open Picker Modal --------------------
const openDatePickerModal = () => {
  const date: Date = currentDateOfMonth.value ?? new Date();
  datePickerData.year = date.getFullYear();
  datePickerData.month = date.getMonth();
  datePickerData.day = date.getDate();
  datePickerData.submit = (value: DatePickerInterface) => {
    onSelectedDate(new Date(value.year, value.month, value.day));
    showDatePickerModal.value = false;
  };
  showDatePickerModal.value = true;
};
</script>
  
<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .dayOfWeek {
      display: flex;
      flex-direction: column;
      width: calc(1 / 7 * 100% - 0.4rem);
      font-size: 0.85rem;
      font-weight: 500;
      padding: 0;
      margin: 0.2rem;
      justify-content: center;
      align-items: center;
      color: map-get($colors, fg-content) !important;
      cursor: pointer;

      &.weekend {
        color: map-get($colors, fg-accent) !important;
      }
    }

    .date {
      display: flex;
      flex-direction: column;
      width: calc(1 / 7 * 100% - 0.4rem);
      font-size: 0.85rem;
      font-weight: 500;
      padding: 0.1rem 0;
      margin: 0.2rem;
      justify-content: center;
      align-items: center;
      color: map-get($colors, fg-content) !important;
      cursor: pointer;

      &.notThisMonth {
        color: map-get($colors, fg-gray) !important;
      }

      &.selected {
        border-radius: 1rem;
        background-color: map-get($colors, calendar-bg-selected) !important;
        color: map-get($colors, calendar-fg-active) !important;
      }

      &.today {
        border-radius: 1rem;
        background-color: map-get($colors, calendar-bg-today) !important;
        color: map-get($colors, calendar-fg-active) !important;
      }
    }

    .rounded-bar {
      width: 5rem;
      height: 0.25rem;
      border-radius: 0.125rem;
      background-color: map-get($colors, fg-gray) !important;
      margin: 0.2rem auto;
    }
  }
}
</style>