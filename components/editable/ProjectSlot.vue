<template>
  <div class="container-fluid px-0">
    <!-- Page -->
    <div class="row mb-3">
      <div class="col-12">
        <SlidingSegmentedRow
          :current-value="pageSegmented"
          :children="pageSegmentedItems"
          :on-value-changed="(val) => (pageSegmented = val ?? pageSegmented)"
        />
      </div>
    </div>

    <!-- ============================== ↓ 專案資訊 ↓ ============================== -->
    <div class="row p-0 m-0" v-if="pageSegmented === 0">
      <div class="col-12 p-0 m-0 justify-content-center align-items-center">
        <!-- Project Icon -->
        <div class="row mb-3">
          <div class="position-relative">
            <ColorableIcon
              class="cursor-pointer"
              :iconPath="project.iconPath"
              :backgroundColor="project.iconColor"
              @click="openChooseIconModal"
            />
            <div class="icon-color-picker">
              <input type="color" v-model="project.iconColor" />
            </div>
          </div>
        </div>

        <!-- Input - Name -->
        <InputWithTagRow class="mb-4">
          <input
            type="text"
            :placeholder="t('title.project.name')"
            v-model="project.name"
          />
        </InputWithTagRow>

        <!-- Input - Periodic -->
        <SlidingSegmentedRow
          class="mb-2"
          :current-value="project.periodic.type"
          :children="projectPeriodicItems"
          :on-value-changed="onPeriodicChanged"
        />

        <!-- Input - Currency -->
        <InputWithTagRow class="mb-2" :tag="t('title.project.currency')">
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="currencyTextFilter(project.currency)"
            @click="openChooseCurrencyModal"
          />
        </InputWithTagRow>

        <!-- Input - StartDay -->
        <InputWithTagRow
          v-if="project.periodic.type === '每月'"
          class="mb-2"
          :tag="t('title.project.start_day')"
        >
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="`${project.periodic.startDay}`"
            @click="openChooseStartDayModal"
          />
        </InputWithTagRow>

        <!-- Input - StartDate -->
        <InputWithTagRow
          v-if="project.periodic.type !== '每月'"
          class="mb-2"
          :tag="t('title.project.start_date')"
        >
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="Utils.yyyyMMddTextFilter(project.periodic.start)"
            @click="openStartDatePickerModal"
          />
        </InputWithTagRow>

        <!-- Input - EndDate -->
        <InputWithTagRow
          v-if="project.periodic.type === '一次'"
          class="mb-2"
          :tag="t('title.project.end_date')"
        >
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="Utils.yyyyMMddTextFilter(project.periodic.end)"
            @click="openEndDatePickerModal"
          />
        </InputWithTagRow>

        <!-- Input - TotalBudget -->
        <InputWithTagRow class="mb-2" :tag="t('title.project.total_budget')">
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="`${Utils.thousandTextFilter(project.totalBudget)}`"
            @click="bindingKeyboardModalTotalBudget"
          />
        </InputWithTagRow>

        <!-- Input - BalanceAlert -->
        <div class="row mx-0 mb-2">
          <div class="col p-0 m-0">
            <InputWithTagRow :tag="t('title.project.balance_alert')">
              <SlidableFontRow
                :text-style="'cursor-pointer'"
                :content="`${Utils.percentageTextFilter(project.threshold)}`"
                @click="bindingKeyboardModalThreshold"
              />
            </InputWithTagRow>
          </div>
          <div
            class="col-auto p-0 ms-2 me-1 my-0 d-flex justify-content-center align-items-center"
          >
            <span class="fs-h5 fw-700">%</span>
          </div>
        </div>

        <!-- Input - DailyBudget -->
        <InputWithTagRow class="mb-2" :tag="t('title.project.daily_budget')">
          <SlidingSegmentedRow
            :current-value="project.avgPerDay"
            :children="dailyBudgetItems"
            :on-value-changed="
              (val) => (project.avgPerDay = val ?? project.avgPerDay)
            "
            :has-padding="false"
          />
        </InputWithTagRow>

        <!-- Input - ToBeShown -->
        <SlidingSegmentedRow
          class="mb-2"
          :current-value="project.toBeShown"
          :children="toBeShownItems"
          :on-value-changed="
            (val) => (project.toBeShown = val ?? project.toBeShown)
          "
        />
      </div>
    </div>
    <!-- ============================== ↑ 專案資訊 ↑ ============================== -->

    <!-- ============================== ↓ 類別預算 ↓ ============================== -->
    <div class="row p-0 m-0 list-view" v-else>
      <div class="col-12 p-0 m-0 justify-content-center align-items-center">
        <!-- Card - Budget Card -->
        <div class="row mx-0 mb-3">
          <div class="col-12 card-layout p-3 frosted-glass alpha-50">
            <div class="fs-h6 fw-500 text-primary">
              {{ t("title.project.rest_budget") }}
            </div>
            <SlidableFontRow
              class="col-12 mb-1"
              :text-style="'text-primary fs-h2 fw-900'"
              :content="Utils.currencyWithAmountTextFilter(project.currency, projectInfo.balance)"
            />
            <div>
              <SlidableFontRow
                class="col-12 mb-1"
                :text-style="'text-gray fs-h6 lh-5 fw-500'"
                :content="`${t(
                  'title.project.total_budget'
                )} ${project.getCurrencyWithTotalBudget()}`"
              />
            </div>
            <div>
              <SlidableFontRow
                class="col-12 mb-1"
                :text-style="'text-gray fs-h6 lh-5 fw-500'"
                :content="`${t(
                  'title.project.sum_of_category_budget'
                )} ${project.getCurrencyWithSumCategoriesBudget()}`"
              />
            </div>
          </div>
        </div>

        <!-- ListView - CategoryBudgets -->
        <div class="row mx-0">
          <div class="col text-center text-secondary fs-h6 fw-500 p-0 mb-2">
            {{ t("title.project.rest_budgets_of_category") }}
          </div>
          <div class="col-12 p-0 m-0 h-100">
            <CardCategoryBudget
              v-for="(element, index) in db.categoryDao.getGrouped()['支出']"
              :key="index"
              class="cursor-pointer mb-2 frosted-glass alpha-50"
              :category="element"
              :budget-total="project.typeBudgets[element.id ?? ''] ?? 0"
              :budget-used="0"
              @click="
                () =>
                  openCategoryBudgetEditModal(
                    element.id,
                    project.typeBudgets[element.id ?? ''] ?? 0
                  )
              "
            />
          </div>
        </div>
      </div>
    </div>
    <!-- ============================== ↑ 類別預算 ↑ ============================== -->

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseIconModal -->
    <ChoiceIconModal
      v-if="showChooseIconModal"
      :modal-data="choiceIconModalData"
      :background-color="project.iconColor"
    />

    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />

    <!-- PickerModal - DatePicker-->
    <PickerDateModal
      v-if="showDatePickerModal"
      :data="datePickerData"
      :cancel="() => (showDatePickerModal = false)"
    />

    <!-- SubCategoryInputModal -->
    <TemplateModal
      v-if="showCategoryBudgetEditModal"
      :modal-data="subCategoryEditableModalData"
    >
      <div class="col text-center">
        <!-- Input - TotalBudget -->
        <div class="row mx-0 mb-2">
          <div class="col p-0 m-0">
            <InputWithTagRow :tag="t('title.project.percentage')">
              <SlidableFontRow
                :text-style="'cursor-pointer'"
                :content="`${Utils.percentageTextFilter(
                  categoryBudgetAmountPercentage
                )}`"
                @click="bindingKeyboardModalCategoryBudgetAmountPercentage"
              />
            </InputWithTagRow>
          </div>
          <div
            class="col-auto p-0 ms-2 me-1 my-0 d-flex justify-content-center align-items-center"
          >
            <span class="fs-h5 fw-700">%</span>
          </div>
        </div>

        <!-- Input - TotalBudget -->
        <InputWithTagRow :tag="t('title.project.total')">
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="`${Utils.thousandTextFilter(categoryBudgetAmount)}`"
            @click="bindingKeyboardModalCategoryBudgetAmount"
          />
        </InputWithTagRow>
      </div>
    </TemplateModal>
  </div>
</template>
  
<script lang="ts" setup>
import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import ModalData from "~/models/modal_data";
import ProjectInfoInterface from "~/models/db/project_info_interface";
import Project from "~/models/db/eo/project";
import ChoiceItem from "~/models/choice_item";
import CurrencyItem from "~/models/currency_item";
import DatePickerData from "~/models/date_picker_data";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const pageSegmented = ref(0);
const props = withDefaults(
  defineProps<{
    project: Project;
  }>(),
  {}
);

const projectInfo: ComputedRef<ProjectInfoInterface> = computed(() => {
  return props.project.getProjectInfo(new Date());
});

// -------------------- CategoryBudgetEdit --------------------
const categoryBudgetId = ref<string | null>(null);
const categoryBudgetAmount = ref<number>(0);
const categoryBudgetAmountPercentage = computed(() => {
  return props.project.totalBudget > 0
    ? categoryBudgetAmount.value / props.project.totalBudget
    : 0;
});
const showCategoryBudgetEditModal = ref(false);
const closeCategoryBudgetEditModal = () => {
  showCategoryBudgetEditModal.value = false;
};
const openCategoryBudgetEditModal = (
  id: string | null,
  totalBudget: number
) => {
  if (id === null) return;
  categoryBudgetId.value = id;
  categoryBudgetAmount.value = totalBudget;
  showCategoryBudgetEditModal.value = true;
};
const submitCategoryBudget = () => {
  if (categoryBudgetId.value === null) return;
  props.project.typeBudgets[categoryBudgetId.value] =
    categoryBudgetAmount.value;
  categoryBudgetId.value = null;
  categoryBudgetAmount.value = 0;
  closeCategoryBudgetEditModal();
};
const subCategoryEditableModalData = reactive(
  new ModalData()
    .withTitle(t("title.project.category_budget"))
    .withIcon(["fas", "marker"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: closeCategoryBudgetEditModal,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: submitCategoryBudget,
      },
    ])
);

// -------------------- 鍵盤送出後 --------------------
const onSubmitTotalBudget = (amount: number) => {
  props.project.totalBudget = amount;
};
const onSubmitThreshold = (amount: number) => {
  const percentage = amount > 100 ? 1 : amount < 0 ? 0 : amount / 100;
  props.project.threshold = percentage;
};
const onSubmitCategoryBudgetAmountPercentage = (amount: number) => {
  const percentage = amount > 100 ? 1 : amount < 0 ? 0 : amount / 100;
  categoryBudgetAmount.value =
    percentage * (props.project.totalBudget ?? 0) ?? 0;
};
const onSubmitCategoryBudgetAmount = (amount: number) => {
  categoryBudgetAmount.value = amount;
};
const bindingKeyboardModalTotalBudget = () => {
  keyboardData.value.initialize(props.project.totalBudget, onSubmitTotalBudget);
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalThreshold = () => {
  keyboardData.value.initialize(
    props.project.threshold * 100,
    onSubmitThreshold
  );
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalCategoryBudgetAmountPercentage = () => {
  keyboardData.value.initialize(
    categoryBudgetAmountPercentage.value * 100,
    onSubmitCategoryBudgetAmountPercentage
  );
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalCategoryBudgetAmount = () => {
  keyboardData.value.initialize(
    categoryBudgetAmount.value,
    onSubmitCategoryBudgetAmount
  );
  keyboardData.value.switchShowKeyboardModal();
};

// -------------------- Segmented Data List --------------------
const pageSegmentedItems: ChoiceItem[] = [
  { value: 0, text: t("segmented_option.project_info") },
  { value: 1, text: t("segmented_option.category_budget") },
];
const toBeShownItems: ChoiceItem[] = JsonDataBundle.toBeShownList.map(
  (item) => {
    return { value: item.value, text: t(item.text) };
  }
);
const projectPeriodicItems: ChoiceItem[] =
  JsonDataBundle.projectPeriodicList.map((item) => {
    return { value: item.value, text: t(item.text) };
  });
const dailyBudgetItems: ChoiceItem[] = JsonDataBundle.dailyBudgetList.map(
  (item) => {
    return { value: item.value, text: t(item.text) };
  }
);
const onPeriodicChanged = (value: any) => {
  if (value === "一次") {
    props.project.periodic = {
      type: "一次",
      start: Utils.getStartOfDate(),
      end: Utils.getDateAddDays(Utils.getEndOfDate(), 5),
    };
  } else if (value === "每月") {
    props.project.periodic = {
      type: "每月",
      startDay: 1,
    };
  } else if (value === "每年") {
    props.project.periodic = {
      type: "每年",
      start: Utils.getStartOfDate(),
    };
  }
};

// -------------------- Choose Data List --------------------
const currencyItems: ComputedRef<CurrencyItem[]> = computed(() =>
  Object.values(JsonDataBundle.currencyItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);
const dayItems: ChoiceItem[] = JsonDataBundle.dayList.map((item) => {
  return { value: item, text: item };
});

// -------------------- Choose Modal --------------------
//  ----- iconPath -----
const choiceIconModalData = reactive(new ModalData());
const showChooseIconModal = ref(false);
const onIconSelected = (item: ChoiceItem) => {
  props.project.iconPath = item.value ?? props.project.iconPath;
  showChooseIconModal.value = false;
};
// ----- others -----
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};
const onCurrencySelected = (item: ChoiceItem) => {
  props.project.currency = item.value ?? props.project.currency;
  showChooseModal.value = false;
};
const onStartDaySelected = (item: ChoiceItem) => {
  props.project.periodic.startDay =
    parseInt(item.value) ?? props.project.periodic.startDay;
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
//  ----- iconPath -----
const openChooseIconModal = () => {
  choiceIconModalData
    .withIcon(["fas", "marker"])
    .withTitle(t("dialog_title.choose_icon"))
    .withOnItemSelected(onIconSelected)
    .withOnModalClose(() => (showChooseIconModal.value = false));
  showChooseIconModal.value = true;
};
// ----- others -----
const openChooseCurrencyModal = () => {
  choiceModalData
    .withIcon(["fas", "dollar-sign"])
    .withTitle(t("dialog_title.choose_currency"))
    .withItems(currencyItems.value)
    .withOnItemSelected(onCurrencySelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const openChooseStartDayModal = () => {
  choiceModalData
    .withIcon(["fas", "calendar-check"])
    .withTitle(t("dialog_title.choose_start_day"))
    .withItems(dayItems)
    .withOnItemSelected(onStartDaySelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));

// -------------------- Open Picker Modal --------------------
const openStartDatePickerModal = () => {
  const date: Date = props.project.periodic.start ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      props.project.periodic.start = Utils.getStartOfDate(
        new Date(value.year, value.month, value.day)
      );
      if (
        Utils.isAfter(
          props.project.periodic.start!,
          props.project.periodic.end!
        )
      ) {
        props.project.periodic.end = Utils.getEndOfDate(
          props.project.periodic.start!
        );
      }
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};
const openEndDatePickerModal = () => {
  const date: Date = props.project.periodic.end ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      props.project.periodic.end = Utils.getEndOfDate(
        new Date(value.year, value.month, value.day)
      );
      if (
        Utils.isBefore(
          props.project.periodic.end!,
          props.project.periodic.start!
        )
      ) {
        props.project.periodic.start = Utils.getStartOfDate(
          props.project.periodic.end!
        );
      }
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};

// -------------------- Text Formatter --------------------
const currencyTextFilter: (value: string) => string = (value: string) => {
  return Utils.currencyTextFilter(currencyItems.value, value);
};
</script>

<style lang="scss" scoped>
.icon-color-picker {
  position: absolute;
  margin-top: -90px;
  left: calc(50% - 45px);
  // 左測 = (100% - Icon.width) / 2 = Icon的最左側
}
.list-view {
  max-height: calc(100dvh - 200px);
  overflow-y: auto;

  @media screen and (max-width: 768px) {
    max-height: calc(100dvh - 150px);
  }
}
</style>
  