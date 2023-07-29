<template>
  <div ref="calendarEl" class="container-fluid d-flex flex-column h-100">
    <!-- Header -->
    <div class="row justify-content-center align-items-center mb-1 mx-0">
      <div class="col-auto text-start cursor-pointer" @click="previousMonth">
        <client-only>
          <font-awesome-icon :icon="['fas', 'chevron-left']" />
        </client-only>
      </div>
      <div class="col fs-h5 fw-700 text-content text-center cursor-pointer">
        <div @click="openDatePickerModal">
          {{ Utils.yyyyMMddTextFilter(currentDateOfMonth) }}
        </div>
      </div>
      <div class="col-auto cursor-pointer" @click="nextMonth">
        <client-only>
          <font-awesome-icon :icon="['fas', 'chevron-right']" />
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
    <div class="row flex-grow-1">
      <div
        v-for="(dateOfMonth, index) in datesOfMonth"
        :key="index"
        class="date"
        :class="{
          today: Utils.isSameDate(new Date(), dateOfMonth.date),
          selected: Utils.isSameDate(props.selectedDate, dateOfMonth.date),
          notThisMonth: !dateOfMonth.isMonth,
        }"
        @click="() => onSelectedDate(dateOfMonth.date)"
      >
        <div class="date-text">{{ dateOfMonth.date.getDate() }}</div>
        <div class="event-count">
          <div v-for="i in Math.min(5, dateOfMonth.eventCount)" :key="i" class="event-count-indocator" ></div>
        </div>
      </div>
    </div>

    <!-- BiWeek -->
    <div class="row">
      <div class="col-12 text-center">
        <div class="d-block d-lg-none rounded-bar" @click="onBiWeekChanged?.(!biWeek)" />
        <div class="d-none d-lg-block switch-view-btn" @click="onBiWeekChanged?.(!biWeek)">
          {{ biWeek ? t("title.view_bi_week") : t("title.view_month") }}
        </div>
      </div>
    </div>

    <!-- PickerModal - DatePicker-->
    <PickerDateModal
      v-if="showDatePickerModal"
      :data="datePickerData"
      :cancel="() => showDatePickerModal = false"
    />
  </div>
</template>
  
<script lang="ts" setup>
import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import DatePickerData from "~/models/date_picker_data";

interface DateOfMonth {
  date: Date;
  isMonth: boolean;
  isToday: boolean;
  eventCount: number;
}

const props = withDefaults(
  defineProps<{
    biWeek?: boolean;
    selectedDate?: Date;
    onBiWeekChanged?: (biWeek: boolean) => void;
    onSelectedDateChanged?: (date: Date) => void;
  }>(),
  {}
);

const currentDateOfMonth = ref(props.selectedDate ?? new Date());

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
  if (props.biWeek) {
    const startOfDate_CurrentDateOfMonth = Utils.getStartOfDate(currentDateOfMonth.value);
    const dayOfWeekOfCurrentDate = currentDateOfMonth.value.getDay();
    // 0: -7, 1: -8, 2: -9, 3: -10, 4: -11, 5: -12, 6: -13
    firstDay = Utils.getDateAddDays(
      startOfDate_CurrentDateOfMonth,
      -(dayOfWeekOfCurrentDate + 7)
    );
    // 0: +6, 1: +5, 2: +4, 3: +3, 4: +2, 5: +1, 6: +0
    lastDay = Utils.getDateAddDays(
      startOfDate_CurrentDateOfMonth,
      6 - dayOfWeekOfCurrentDate
    );
  }

  // 前一個月
  if (firstDay.getDay() !== 0) {
    firstDay = Utils.getDateAddDays(firstDay, -firstDay.getDay());
  }

  // 下一個月
  if (lastDay.getDay() !== 6) {
    lastDay = Utils.getDateAddDays(lastDay, 6 - lastDay.getDay());
  }

  // 填入日期
  for (let d = firstDay; d <= lastDay; d = Utils.getDateAddDays(d, 1)) {
    days.push({
      date: d,
      isMonth: Utils.isSameMonth(currentDateOfMonth.value, d),
      isToday: Utils.isSameDate(today, d),
      eventCount: db.value.txnDao.getByDate(Utils.yyyyMMddTextFilter(d))?.length ?? 0,
    });
  }

  return days;
});

// -------------------- Function --------------------
const previousMonth: () => void = () => {
  if (props.biWeek) {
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
  if (props.biWeek) {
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
  currentDateOfMonth.value = date;
  props.onSelectedDateChanged?.(Utils.isSameDate(new Date(), date) ? new Date() : date);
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
    props.onBiWeekChanged?.(true);
  } else if (direction === "down") {
    props.onBiWeekChanged?.(false);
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
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));

// -------------------- Open Picker Modal --------------------
const openDatePickerModal = () => {
  const date: Date = currentDateOfMonth.value ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      onSelectedDate(new Date(value.year, value.month, value.day));
      showDatePickerModal.value = false;
    });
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

      @media screen and (min-width: 992px) {
        font-size: 1rem;
        height: 80px;
      }
    }

    .date {
      display: flex;
      flex-direction: column;
      width: calc(1 / 7 * 100% - 0.4rem);
      padding: 0.1rem 0;
      margin: 0.2rem;
      justify-content: center;
      align-items: center;
      color: map-get($colors, fg-content) !important;
      cursor: pointer;

      .date-text {
        font-size: 0.85rem;
        font-weight: 500;
        line-height: 1rem;

        @media screen and (min-width: 992px) {
          font-size: 1rem;
        }
      }

      .event-count {
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 5px;
        justify-content: center;
        align-items: center;

        @media screen and (min-width: 992px) {
          height: 30px;
        }

        .event-count-indocator {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background-color: map-get($colors, fg-primary) !important;
          margin: 0 0.5px;

          @media screen and (min-width: 992px) {
            width: 6px;
            height: 6px;
            margin: 0 1px;
          }
        }
      }

      &.notThisMonth {
        color: map-get($colors, fg-gray) !important;
      }

      &.today {
        border-radius: 1rem;
        background-color: map-get($colors, calendar-bg-today) !important;
        color: map-get($colors, calendar-fg-active) !important;

        .event-count-indocator {
          background-color: map-get($colors, fg-warning) !important;
        }
      }

      &.selected {
        border-radius: 1rem;
        background-color: map-get($colors, calendar-bg-selected) !important;
        color: map-get($colors, calendar-fg-active) !important;

        .event-count-indocator {
          background-color: map-get($colors, calendar-fg-active) !important;
        }
      }
    }

    .rounded-bar {
      width: 5rem;
      height: 0.25rem;
      border-radius: 0.125rem;
      background-color: map-get($colors, fg-gray) !important;
      margin: 0.2rem auto;
      cursor: pointer;
    }

    .switch-view-btn {
      width: 10rem;
      padding: 0.5rem 1rem;
      margin: 0.2rem auto;
      color: map-get($colors, fg-content) !important;
      background-color: map-get($colors, bg-neutral) !important;
      border-radius: 1rem;
      cursor: pointer;
    }
  }
}
</style>