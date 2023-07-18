<template>
  <TemplateModal :modal-data="modalData">
    <div class="col text-center">
      <!-- Input - Interval / Frequency -->
      <div class="row p-0 mx-0 mb-2 justify-content-center align-items-center">
        <div class="col-auto ps-0 pe-1 m-0 fs-h5 fw-700 text-content">
          {{ t("title.record.periodic.every") }}
        </div>
        <div class="col px-1 m-0">
          <!-- Input - Interval -->
          <InputWithTagRow>
            <SlidableFontRow
              :text-style="'cursor-pointer'"
              :content="`${interval}`"
              @click="bindingKeyboardModalInterval"
            />
          </InputWithTagRow>
        </div>
        <div class="col ps-1 pe-0 m-0">
          <!-- Input - Frequence -->
          <InputWithTagRow>
            <SlidableFontRow
              :text-style="'cursor-pointer'"
              :content="frequencyText"
              @click="openChooseFrequencyModal"
            />
          </InputWithTagRow>
        </div>
      </div>

      <!-- Input - WeekDays -->
      <div
        v-if="frequency === Frequency.WEEKLY"
        class="row p-0 mx-0 mb-2 justify-content-center align-items-center"
      >
        <div
          v-for="(item, index) in weekDayItems"
          :key="index"
          class="col weekday-option"
          :class="{ active: weekDays.includes(item.value) }"
          @click="onToggleWeekDay(item.value)"
        >
          {{ item.text }}
        </div>
      </div>

      <!-- Input - Monthly Day -->
      <div
        v-if="frequency === Frequency.MONTHLY"
        class="row p-0 mx-0 mb-2 justify-content-center align-items-center"
      >
        <div class="col-auto ps-0 pe-1 m-0 fs-h5 fw-700 text-content">
          {{ t("title.record.periodic.the") }}
        </div>
        <div class="col px-1 my-0 mx-3">
          <!-- Input - Monthly Day -->
          <InputWithTagRow>
            <SlidableFontRow
              :text-style="'cursor-pointer'"
              :content="monthlyDayText"
              @click="openChooseMonthlyDayModal"
            />
          </InputWithTagRow>
        </div>
        <div class="col-auto ps-1 pe-0 m-0 fs-h5 fw-700 text-content">
          {{ t("title.record.periodic.day_of_month") }}
        </div>
      </div>

      <!-- Input - Until -->
      <div class="row p-0 mx-0 mb-2 justify-content-center align-items-center">
        <div class="col-auto ps-0 pe-1 m-0 fs-h5 fw-700 text-content">
          {{ t("title.record.periodic.until") }}
        </div>
        <div class="col ps-1 pe-0 m-0">
          <!-- Input - Datetime: Time -->
          <InputWithTagRow
            :clear-btn="untilDate !== null"
            :on-clear="() => (untilDate = null)"
          >
            <SlidableFontRow
              :text-style="'cursor-pointer'"
              :content="untilDateText"
              @click="openDatePickerModal"
            />
          </InputWithTagRow>
        </div>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />

    <!-- PickerModal - DatePicker-->
    <PickerDateModal
      v-if="showDatePickerModal"
      :data="datePickerData"
      :cancel="() => (showDatePickerModal = false)"
    />
  </TemplateModal>
</template>
    
<script lang="ts" setup>
import { datetime, Frequency, RRule, Weekday } from "rrule";

import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";
import DatePickerData from "~/models/date_picker_data";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const props = withDefaults(
  defineProps<{
    initRRuleString: string | null;
    onCancel: () => void;
    onSubmit: (val: string | null) => void;
  }>(),
  {}
);

// -------------------- Choose Data List --------------------
const weekDayMapping: (weekday: number) => Weekday = (weekday) => {
  if (weekday === 0) return RRule.MO;
  if (weekday === 1) return RRule.TU;
  if (weekday === 2) return RRule.WE;
  if (weekday === 3) return RRule.TH;
  if (weekday === 4) return RRule.FR;
  if (weekday === 5) return RRule.SA;
  if (weekday === 6) return RRule.SU;
  return RRule.MO;
};

// -------------------- Init Periodic Data --------------------
const initRRule: RRule | null =
  !!!props.initRRuleString
    ? null
    : RRule.fromString(props.initRRuleString);
const initInterval: number | undefined = initRRule?.options.interval;
const initFrequency: Frequency | undefined = initRRule?.options.freq ;
const initWeekDays: number[] | undefined = initRRule?.options.byweekday;
const initMonthlyPosDay: number | undefined = initRRule?.options.bymonthday[0] ?? undefined;
const initMonthlyNegDay: number | undefined = initRRule?.options.bynmonthday[0] ?? undefined;
const initMonthlyDay: number | undefined = initMonthlyPosDay ?? initMonthlyNegDay;
const initUntilDate: Date | null | undefined = initRRule?.options.until;

// -------------------- Periodic Data --------------------
const interval: Ref<number> = ref(initInterval ?? 1);
const frequency: Ref<Frequency> = ref(initFrequency ?? Frequency.DAILY);
const weekDays = reactive<Weekday[]>((frequency.value === Frequency.WEEKLY ? (initWeekDays ?? []) : []).map(weekDayMapping));
const monthlyDay: Ref<number> = ref(frequency.value === Frequency.MONTHLY ? (initMonthlyDay ?? 1) : 1);
const untilDate: Ref<Date | null> = ref((!!!initUntilDate) ? null : Utils.getDateWithoutTZ(initUntilDate));

// -------------------- 鍵盤送出後 --------------------
const bindingKeyboardModalInterval: () => void = () => {
  keyboardData.value.initialize(interval.value, (amount) => {
    const valueRoundToInt = Math.round(amount);
    interval.value = valueRoundToInt > 0 ? valueRoundToInt : 1;
  });
  keyboardData.value.switchShowKeyboardModal();
};

// -------------------- Toggle --------------------
const onToggleWeekDay = (weekday: Weekday) => {
  const index = weekDays.indexOf(weekday);
  if (index === -1) {
    weekDays.push(weekday);
  } else {
    weekDays.splice(index, 1);
  }
};

// -------------------- Choose Data List --------------------
const frequencyItems: ChoiceItem[] = [
  {
    value: Frequency.DAILY,
    text: t("title.record.periodic.day"),
  },
  {
    value: Frequency.WEEKLY,
    text: t("title.record.periodic.week"),
  },
  {
    value: Frequency.MONTHLY,
    text: t("title.record.periodic.month"),
  },
  {
    value: Frequency.YEARLY,
    text: t("title.record.periodic.year"),
  },
];
const weekDayItems: ChoiceItem[] = [
  {
    value: RRule.SU,
    text: t("title.record.periodic.dow_d0"),
  },
  {
    value: RRule.MO,
    text: t("title.record.periodic.dow_d1"),
  },
  {
    value: RRule.TU,
    text: t("title.record.periodic.dow_d2"),
  },
  {
    value: RRule.WE,
    text: t("title.record.periodic.dow_d3"),
  },
  {
    value: RRule.TH,
    text: t("title.record.periodic.dow_d4"),
  },
  {
    value: RRule.FR,
    text: t("title.record.periodic.dow_d5"),
  },
  {
    value: RRule.SA,
    text: t("title.record.periodic.dow_d6"),
  },
];
const dayItems: ChoiceItem[] = [
  ...JsonDataBundle.dayList.map((item) => {
    return { value: Number(item), text: item };
  }),
  {
    value: -1,
    text: t("title.record.periodic.last_day_of_month"),
  },
];

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const openChooseFrequencyModal = () => {
  choiceModalData
    .withIcon(["fas", "hourglass-start"])
    .withTitle(t("dialog_title.choose_frequency"))
    .withItems(frequencyItems)
    .withOnItemSelected((item: ChoiceItem) => {
      frequency.value = item.value;
      showChooseModal.value = false;
    })
    .withOnModalClose(closeChooseModal);
  showChooseModal.value = true;
};
const openChooseMonthlyDayModal = () => {
  choiceModalData
    .withIcon(["fas", "hourglass-start"])
    .withTitle(t("dialog_title.choose_frequency"))
    .withItems(dayItems)
    .withOnItemSelected((item: ChoiceItem) => {
      monthlyDay.value = item.value;
      showChooseModal.value = false;
    })
    .withOnModalClose(closeChooseModal);
  showChooseModal.value = true;
};

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));

// -------------------- Open Picker Modal --------------------
const openDatePickerModal: () => void = () => {
  const date: Date = untilDate.value ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      const date = new Date(value.year, value.month, value.day);
      untilDate.value = date;
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};

// -------------------- Text Formatter --------------------
const frequencyText: ComputedRef<string> = computed(() => {
  return (
    frequencyItems.find((item) => item.value === frequency.value)?.text ?? ""
  );
});
const monthlyDayText: ComputedRef<string> = computed(() => {
  return dayItems.find((item) => item.value === monthlyDay.value)?.text ?? "";
});
const untilDateText: ComputedRef<string> = computed(() => {
  return untilDate.value === null
    ? t("title.record.periodic.infinity")
    : Utils.yyyyMMddTextFilter(untilDate.value);
});

// -------------------- Generate RRule --------------------
const generateRRule: () => RRule = () => {
  const rrule = new RRule({
    freq: frequency.value,
    interval: interval.value,
    byweekday: frequency.value === Frequency.WEEKLY ? weekDays : undefined,
    bymonthday:
      frequency.value === Frequency.MONTHLY ? monthlyDay.value : undefined,
    until:
      untilDate.value === null ? null : Utils.getDateWithoutTZ(untilDate.value),
  });
  return rrule;
};

// -------------------- Main Modal --------------------
const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.config_periodic"))
    .withIcon(["fas", "arrows-rotate"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: props.onCancel,
      },
      {
        text: t("title.record.periodic.text_once"),
        style: "action-btn-primary",
        onClick: () => {
          props.onSubmit(null);
        },
      },
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => {
          const rrule = generateRRule();
          props.onSubmit(rrule.toString());
        },
      },
    ])
);
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .weekday-option {
      font-weight: 500;
      border-radius: 1rem;
      background-color: map-get($colors, bg-tertiary) !important;
      color: map-get($colors, fg-gray) !important;
      cursor: pointer;

      padding: 0.25rem 0.5rem;
      margin: 0 0.25rem;
      &:first-child {
        margin: 0 0.25rem 0 0;
      }
      &:last-child {
        margin: 0 0 0 0.25rem;
      }

      &.active {
        font-weight: 700;
        background-color: map-get($colors, bg-secondary) !important;
        color: map-get($colors, fg-content) !important;
      }
    }
  }
}
</style>