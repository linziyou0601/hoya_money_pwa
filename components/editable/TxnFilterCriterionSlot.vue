<template>
  <div class="col-12 mx-0">
    <!-- Input - IsRange -->
    <SlidingSegmentedRow
      class="mb-2"
      :current-value="txnFilterCriterion?.isRange"
      :children="isRangeSegmentedItems"
      :on-value-changed="onIsRangeChanged"
    />

    <!-- Input - DayRange -->
    <InputWithTagRow
      v-if="!!txnFilterCriterion.isRange"
      class="mb-2" :tag="t('title.filter.in_days')"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="`${txnFilterCriterion.dayRange ?? 0}`"
        @click="bindingKeyboardModalDayRange"
      />
    </InputWithTagRow>

    <!-- Input - StartDate -->
    <InputWithTagRow
      v-if="!txnFilterCriterion.isRange"
      class="mb-2"
      :tag="t('title.filter.start_date')"
      :clear-btn="!!txnFilterCriterion.startDate"
      :on-clear="() => (txnFilterCriterion.startDate = null)"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="startDateText"
        @click="openStartDatePickerModal"
      />
    </InputWithTagRow>

    <!-- Input - EndDate -->
    <InputWithTagRow
      v-if="!txnFilterCriterion.isRange"
      class="mb-2"
      :tag="t('title.filter.end_date')"
      :clear-btn="!!txnFilterCriterion.endDate"
      :on-clear="() => (txnFilterCriterion.endDate = null)"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="endDateText"
        @click="openEndDatePickerModal"
      />
    </InputWithTagRow>

    <!-- Input - Accounts -->
    <InputWithTagRow
      class="mb-2"
      :tag="t('title.filter.account')"
      :clear-btn="txnFilterCriterion.accountIds.length > 0"
      :on-clear="() => (txnFilterCriterion.accountIds.length = 0)"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="selectedNTextFilter(txnFilterCriterion.accountIds)"
        @click="openChooseAccountModal"
      />
    </InputWithTagRow>

    <!-- Input - Categories -->
    <InputWithTagRow
      class="mb-2"
      :tag="t('title.filter.category')"
      :clear-btn="txnFilterCriterion.categoryIds.length > 0"
      :on-clear="() => (txnFilterCriterion.categoryIds.length = 0)"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="selectedNTextFilter(txnFilterCriterion.categoryIds)"
        @click="openChooseCategoryModal"
      />
    </InputWithTagRow>

    <!-- Input - projects -->
    <InputWithTagRow
      class="mb-2"
      :tag="t('title.filter.project')"
      :clear-btn="txnFilterCriterion.projectIds.length > 0"
      :on-clear="() => (txnFilterCriterion.projectIds.length = 0)"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="selectedNTextFilter(txnFilterCriterion.projectIds)"
        @click="openChooseProjectModal"
      />
    </InputWithTagRow>

    <!-- Input - LowerBound -->
    <InputWithTagRow
      class="mb-2"
      :tag="t('title.filter.lower_bound')"
      :clear-btn="!!txnFilterCriterion.lowerBound"
      :on-clear="() => (txnFilterCriterion.lowerBound = null)"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="`${amountBoundTextFilter(txnFilterCriterion.lowerBound)}`"
        @click="bindingKeyboardModalLowerBound"
      />
    </InputWithTagRow>

    <!-- Input - UpperBound -->
    <InputWithTagRow
      class="mb-2"
      :tag="t('title.filter.upper_bound')"
      :clear-btn="!!txnFilterCriterion.upperBound"
      :on-clear="() => (txnFilterCriterion.upperBound = null)"
    >
      <SlidableFontRow
        :text-style="'cursor-pointer'"
        :content="`${amountBoundTextFilter(txnFilterCriterion.upperBound)}`"
        @click="bindingKeyboardModalUpperBound"
      />
    </InputWithTagRow>
  </div>

  <!-- ------------------------------ Modal Area ------------------------------ -->
  <!-- PickerModal - DatePicker-->
  <PickerDateModal
    v-if="showDatePickerModal"
    :data="datePickerData"
    :cancel="() => (showDatePickerModal = false)"
  />

  <!-- ModelModal - Account -->
  <ChoiceMultiAccountModal
    v-if="showChooseAccountModal"
    :selected-account-ids="txnFilterCriterion.accountIds"
    :on-confirmed="onConfirmMultiAccount"
    :on-close="() => (showChooseAccountModal = false)"
  />

  <!-- ModelModal - Category -->
  <ChoiceMultiCategoryModal
    v-if="showChooseCategoryModal"
    :selected-category-ids="txnFilterCriterion.categoryIds"
    :on-confirmed="onConfirmMultiCategory"
    :on-close="() => (showChooseCategoryModal = false)"
  />

  <!-- ModelModal - Project -->
  <ChoiceMultiProjectModal
    v-if="showChooseProjectModal"
    :selected-project-ids="txnFilterCriterion.projectIds"
    :on-confirmed="onConfirmMultiProject"
    :on-close="() => (showChooseProjectModal = false)"
  />
</template>
      
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import TxnFilterCriterion from "~/models/db/txn_filter_criterion";
import ChoiceItem from "~/models/choice_item";
import DatePickerData from "~/models/date_picker_data";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const props = withDefaults(
  defineProps<{
    txnFilterCriterion: TxnFilterCriterion;
  }>(),
  {}
);

// -------------------- Segemented Data --------------------
const isRangeSegmentedItems: ChoiceItem[] = [
  { value: false, text: t("segmented_option.in_spc_date") },
  { value: true, text: t("segmented_option.in_range") },
];
const onIsRangeChanged = (isRange: boolean) => {
  props.txnFilterCriterion.isRange = isRange;
  if (isRange) {
    props.txnFilterCriterion.startDate = null;
    props.txnFilterCriterion.endDate = null;
  } else {
    props.txnFilterCriterion.dayRange = 0;
  }
};

// -------------------- 鍵盤送出後 --------------------
const bindingKeyboardModalDayRange = () => {
  keyboardData.value.initialize(props.txnFilterCriterion.dayRange, (dayRange) => {
    props.txnFilterCriterion.dayRange = Math.round((dayRange < 0) ? 0 : dayRange);
  });
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalLowerBound = () => {
  keyboardData.value.initialize(props.txnFilterCriterion.lowerBound ?? 0, (amount) => {
    props.txnFilterCriterion.lowerBound = amount;
  });
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalUpperBound = () => {
  keyboardData.value.initialize(props.txnFilterCriterion.upperBound ?? 0, (amount) => {
    props.txnFilterCriterion.upperBound = amount;
  });
  keyboardData.value.switchShowKeyboardModal();
};

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));

// -------------------- Open Picker Modal --------------------
const openStartDatePickerModal = () => {
  const date: Date = props.txnFilterCriterion.startDate ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      props.txnFilterCriterion.startDate = Utils.getStartOfDate(
        new Date(value.year, value.month, value.day)
      );
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};
const openEndDatePickerModal = () => {
  const date: Date = props.txnFilterCriterion.endDate ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      props.txnFilterCriterion.endDate = Utils.getEndOfDate(
        new Date(value.year, value.month, value.day)
      );
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};

// -------------------- Open Choose Modal --------------------
// Account
const showChooseAccountModal = ref(false);
const openChooseAccountModal = () => {
  showChooseAccountModal.value = true;
};
const onConfirmMultiAccount = (accountIds: string[]) => {
  showChooseAccountModal.value = false;
  props.txnFilterCriterion.accountIds.length = 0;
  props.txnFilterCriterion.accountIds.push(...accountIds);
};

// Category
const showChooseCategoryModal = ref(false);
const openChooseCategoryModal = () => {
  showChooseCategoryModal.value = true;
};
const onConfirmMultiCategory = (categoryIds: string[]) => {
  showChooseCategoryModal.value = false;
  props.txnFilterCriterion.categoryIds.length = 0;
  props.txnFilterCriterion.categoryIds.push(...categoryIds);
};

// Project
const showChooseProjectModal = ref(false);
const openChooseProjectModal = () => {
  showChooseProjectModal.value = true;
};
const onConfirmMultiProject = (projectIds: string[]) => {
  showChooseProjectModal.value = false;
  props.txnFilterCriterion.projectIds.length = 0;
  props.txnFilterCriterion.projectIds.push(...projectIds);
};

// -------------------- Text Formatter --------------------
const startDateText = computed(() => {
  return props.txnFilterCriterion.startDate
      ? Utils.yyyyMMddTextFilter(props.txnFilterCriterion.startDate)
      : t('title.filter.infinity');
});
const endDateText = computed(() => {
  return props.txnFilterCriterion.endDate
      ? Utils.yyyyMMddTextFilter(props.txnFilterCriterion.endDate)
      : t('title.filter.infinity');
});
const selectedNTextFilter = (list: string[]) => {
  return list.length > 0 ? t('title.filter.selected_n', {count: list.length}) : t('title.filter.all');
};
const amountBoundTextFilter = (amount?: number | null) => {
  return amount ? amount : t('title.filter.no_bound');
};
</script>

  