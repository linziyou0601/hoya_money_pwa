<template>
  <TemplateModal :modal-data="modalData">
    <div class="col-12 mx-0">
      <!-- Input - IsRange -->
      <SlidingSegmentedRow
        class="mb-2"
        :current-value="editableTxnFilterCriterion?.isRange"
        :children="isRangeSegmentedItems"
        :on-value-changed="onIsRangeChanged"
      />

      <!-- Input - DayRange -->
      <InputWithTagRow
        v-if="!!editableTxnFilterCriterion.isRange"
        class="mb-2" :tag="t('title.filter.in_days')"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="`${editableTxnFilterCriterion.dayRange ?? 0}`"
          @click="bindingKeyboardModalDayRange"
        />
      </InputWithTagRow>

      <!-- Input - StartDate -->
      <InputWithTagRow
        v-if="!editableTxnFilterCriterion.isRange"
        class="mb-2"
        :tag="t('title.filter.start_date')"
        :clear-btn="!!editableTxnFilterCriterion.startDate"
        :on-clear="() => (editableTxnFilterCriterion.startDate = null)"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="startDateText"
          @click="openStartDatePickerModal"
        />
      </InputWithTagRow>

      <!-- Input - EndDate -->
      <InputWithTagRow
        v-if="!editableTxnFilterCriterion.isRange"
        class="mb-2"
        :tag="t('title.filter.end_date')"
        :clear-btn="!!editableTxnFilterCriterion.endDate"
        :on-clear="() => (editableTxnFilterCriterion.endDate = null)"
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
        :clear-btn="editableTxnFilterCriterion.accountIds.length > 0"
        :on-clear="() => (editableTxnFilterCriterion.accountIds.length = 0)"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="selectedNTextFilter(editableTxnFilterCriterion.accountIds)"
          @click="openChooseAccountModal"
        />
      </InputWithTagRow>

      <!-- Input - Categories -->
      <InputWithTagRow
        class="mb-2"
        :tag="t('title.filter.category')"
        :clear-btn="editableTxnFilterCriterion.categoryIds.length > 0"
        :on-clear="() => (editableTxnFilterCriterion.categoryIds.length = 0)"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="selectedNTextFilter(editableTxnFilterCriterion.categoryIds)"
          @click="openChooseCategoryModal"
        />
      </InputWithTagRow>

      <!-- Input - projects -->
      <InputWithTagRow
        class="mb-2"
        :tag="t('title.filter.project')"
        :clear-btn="editableTxnFilterCriterion.projectIds.length > 0"
        :on-clear="() => (editableTxnFilterCriterion.projectIds.length = 0)"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="selectedNTextFilter(editableTxnFilterCriterion.projectIds)"
          @click="openChooseProjectModal"
        />
      </InputWithTagRow>

      <!-- Input - LowerBound -->
      <InputWithTagRow
        class="mb-2"
        :tag="t('title.filter.lower_bound')"
        :clear-btn="!!editableTxnFilterCriterion.lowerBound"
        :on-clear="() => (editableTxnFilterCriterion.lowerBound = null)"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="`${amountBoundTextFilter(editableTxnFilterCriterion.lowerBound)}`"
          @click="bindingKeyboardModalLowerBound"
        />
      </InputWithTagRow>

      <!-- Input - UpperBound -->
      <InputWithTagRow
        class="mb-2"
        :tag="t('title.filter.upper_bound')"
        :clear-btn="!!editableTxnFilterCriterion.upperBound"
        :on-clear="() => (editableTxnFilterCriterion.upperBound = null)"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="`${amountBoundTextFilter(editableTxnFilterCriterion.upperBound)}`"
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
      :selected-account-ids="editableTxnFilterCriterion.accountIds"
      :on-confirmed="onConfirmMultiAccount"
      :on-close="() => (showChooseAccountModal = false)"
    />

    <!-- ModelModal - Category -->
    <ChoiceMultiCategoryModal
      v-if="showChooseCategoryModal"
      :selected-category-ids="editableTxnFilterCriterion.categoryIds"
      :on-confirmed="onConfirmMultiCategory"
      :on-close="() => (showChooseCategoryModal = false)"
    />

    <!-- ModelModal - Project -->
    <ChoiceMultiProjectModal
      v-if="showChooseProjectModal"
      :selected-project-ids="editableTxnFilterCriterion.projectIds"
      :on-confirmed="onConfirmMultiProject"
      :on-close="() => (showChooseProjectModal = false)"
    />
  </TemplateModal>
</template>
      
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import TxnFilterCriterion from "~/models/txn_filter_criterion";
import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";
import DatePickerData from "~/models/date_picker_data";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const props = withDefaults(
  defineProps<{
    txnFilterCriterion: TxnFilterCriterion;
    onSubmit: (txnFilterCriterion: TxnFilterCriterion) => void;
    onClose: () => void;
  }>(),
  {}
);

const editableTxnFilterCriterion = reactive<TxnFilterCriterion>(
  TxnFilterCriterion.fromJson(props.txnFilterCriterion.toJson())
);

// -------------------- TxnFilterCriterion --------------------
const isRangeSegmentedItems: ChoiceItem[] = [
  { value: false, text: t("segmented_option.in_spc_date") },
  { value: true, text: t("segmented_option.in_range") },
];
const onIsRangeChanged = (isRange: boolean) => {
  editableTxnFilterCriterion.isRange = isRange;
  if (isRange) {
    editableTxnFilterCriterion.startDate = null;
    editableTxnFilterCriterion.endDate = null;
  } else {
    editableTxnFilterCriterion.dayRange = 0;
  }
};

// -------------------- 鍵盤送出後 --------------------
const bindingKeyboardModalDayRange = () => {
  keyboardData.value.initialize(editableTxnFilterCriterion.dayRange, (dayRange) => {
    editableTxnFilterCriterion.dayRange = Math.round((dayRange < 0) ? 0 : dayRange);
  });
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalLowerBound = () => {
  keyboardData.value.initialize(editableTxnFilterCriterion.lowerBound ?? 0, (amount) => {
    editableTxnFilterCriterion.lowerBound = amount;
  });
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalUpperBound = () => {
  keyboardData.value.initialize(editableTxnFilterCriterion.upperBound ?? 0, (amount) => {
    editableTxnFilterCriterion.upperBound = amount;
  });
  keyboardData.value.switchShowKeyboardModal();
};

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));

// -------------------- Open Picker Modal --------------------
const openStartDatePickerModal = () => {
  const date: Date = editableTxnFilterCriterion.startDate ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      editableTxnFilterCriterion.startDate = Utils.getStartOfDate(
        new Date(value.year, value.month, value.day)
      );
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};
const openEndDatePickerModal = () => {
  const date: Date = editableTxnFilterCriterion.endDate ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      editableTxnFilterCriterion.endDate = Utils.getEndOfDate(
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
  editableTxnFilterCriterion.accountIds.length = 0;
  editableTxnFilterCriterion.accountIds.push(...accountIds);
};

// Category
const showChooseCategoryModal = ref(false);
const openChooseCategoryModal = () => {
  showChooseCategoryModal.value = true;
};
const onConfirmMultiCategory = (categoryIds: string[]) => {
  showChooseCategoryModal.value = false;
  editableTxnFilterCriterion.categoryIds.length = 0;
  editableTxnFilterCriterion.categoryIds.push(...categoryIds);
};

// Project
const showChooseProjectModal = ref(false);
const openChooseProjectModal = () => {
  showChooseProjectModal.value = true;
};
const onConfirmMultiProject = (projectIds: string[]) => {
  showChooseProjectModal.value = false;
  editableTxnFilterCriterion.projectIds.length = 0;
  editableTxnFilterCriterion.projectIds.push(...projectIds);
};

// -------------------- Choose Modal --------------------
const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.filter_criterion"))
    .withIcon(["fas", "filter"])
    .withActions([
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => {
          props.onSubmit(editableTxnFilterCriterion);
        },
      },
    ])
);

// -------------------- Text Formatter --------------------
const startDateText = computed(() => {
  return editableTxnFilterCriterion.startDate
      ? Utils.yyyyMMddTextFilter(editableTxnFilterCriterion.startDate)
      : t('title.filter.infinity');
});
const endDateText = computed(() => {
  return editableTxnFilterCriterion.endDate
      ? Utils.yyyyMMddTextFilter(editableTxnFilterCriterion.endDate)
      : t('title.filter.infinity');
});
const selectedNTextFilter = (list: string[]) => {
  return list.length > 0 ? t('title.filter.selected_n', {count: list.length}) : t('title.filter.all');
};
const amountBoundTextFilter = (amount?: number | null) => {
  return amount ? amount : t('title.filter.no_bound');
};
</script>

  