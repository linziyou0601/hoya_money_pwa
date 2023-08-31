<template>
  <div :key="forceUpdate" class="container-fluid px-0">
    <div class="row p-0 m-0">
      <!-- -------------------- Area - TxnDetails -------------------- -->
      <div
        class="col-12 p-0 mx-0 mb-3 justify-content-center align-items-center"
      >
        <EditableRecordTxnInfoArea
          v-if="
            txnHeader.txnDetails.length > 1 ||
            currentTxnDetail.category !== null
          "
          :txn-header="txnHeader"
          :txn-detail-index="txnDetailIndex"
          :on-touch-txn-detail="onTouchTxnDetail"
          :on-remove-txn-detail="onConfirmDeleteTxnDetail"
          :on-touch-txn-header="onOpenTxnHeaderModal"
        />
      </div>

      <!-- -------------------- Area - Data -------------------- -->
      <div class="col-12 p-0 m-0 justify-content-center align-items-center">
        <!-- Input - Category Group -->
        <EditableRecordCategoryArea
          v-if="showCategoryArea || currentTxnDetail.category === null"
          :current-txn-detail="currentTxnDetail"
          :category-group="categoryGroup"
          :on-category-group-changed="onCategoryGroupChanged"
          :on-category-selected="onCategorySelected"
        />

        <!-- Input - Out-Account -->
        <EditableRecordAccountArea
          v-if="categoryGroup !== '收入'"
          class="my-2"
          :selected-date="txnHeader.datetime"
          :in-out-type="'out'"
          :account="currentTxnDetail.outAccount"
          :from-currency="currentTxnDetail.currency"
          :ex-rate="currentTxnDetail.exRateOut"
          :on-account-selected="onOutAccountSelected"
          :on-ex-rate-clicked="bindingKeyboardModalExRateOut"
        />

        <!-- Input - In-Account -->
        <EditableRecordAccountArea
          v-if="categoryGroup !== '支出'"
          class="my-2"
          :selected-date="txnHeader.datetime"
          :in-out-type="'in'"
          :account="currentTxnDetail.inAccount"
          :from-currency="currentTxnDetail.currency"
          :ex-rate="currentTxnDetail.exRateIn"
          :on-account-selected="onInAccountSelected"
          :on-ex-rate-clicked="bindingKeyboardModalExRateIn"
        />

        <!-- Input - Amount -->
        <InputWithTagRow
          class="mb-2 mt-4"
          :tag="currencyTextFilter(currentTxnDetail.currency)"
          :on-tag-click="openChooseCurrencyModal"
        >
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="`${Utils.thousandTextFilter(currentTxnDetail.amount)}`"
            @click="bindingKeyboardModalAmount"
          />
        </InputWithTagRow>

        <!-- Input - Project & SubCategory -->
        <div class="row mb-2">
          <div class="col pe-1 my-0">
            <!-- Input - Project -->
            <InputWithTagRow>
              <SlidableFontRow
                :text-style="'cursor-pointer'"
                :content="
                  currentTxnDetail.project?.name ?? t('title.record.no_project')
                "
                @click="showChooseProjectModal = true"
              />
            </InputWithTagRow>
          </div>
          <div class="col ps-1 m-0">
            <!-- Input - SubCategory -->
            <InputWithTagRow>
              <SlidableFontRow
                :text-style="'cursor-pointer'"
                :content="
                  currentTxnDetail.subCategory?.name ??
                  t('title.record.no_sub_category')
                "
                @click="openChooseSubCategoryModal"
              />
            </InputWithTagRow>
          </div>
        </div>

        <!-- Input - ToBeCounte: Budgeted -->
        <SlidingSegmentedRow
          class="mb-3"
          :current-value="currentTxnDetail.toBeCounted"
          :children="toBeBudgetedItems"
          :on-value-changed="
            (val) =>
              (currentTxnDetail.toBeCounted =
                val ?? currentTxnDetail.toBeCounted)
          "
        />

        <!-- Seperator -->
        <div class="row align-items-center mb-0 mx-1">
          <div class="col"><hr /></div>
          <div
            class="col-auto fs-h6 fw-500 text-secondary text-center text p-0 -m0"
          >
            {{ t("title.record.entire_txn_info") }}
          </div>
          <div class="col"><hr /></div>
        </div>

        <!-- Input - Datetime -->
        <div class="row mb-2">
          <div class="col pe-1 my-0">
            <!-- Input - Datetime: Date -->
            <InputWithTagRow>
              <SlidableFontRow
                :text-style="'cursor-pointer'"
                :content="Utils.yyyyMMddTextFilter(txnHeader.datetime)"
                @click="openDatePickerModal"
              />
            </InputWithTagRow>
          </div>
          <div class="col ps-1 m-0">
            <!-- Input - Datetime: Time -->
            <InputWithTagRow>
              <SlidableFontRow
                :text-style="'cursor-pointer'"
                :content="Utils.HHmmssTextFilter(txnHeader.datetime)"
                @click="openTimePickerModal"
              />
            </InputWithTagRow>
          </div>
        </div>

        <!-- Input - Periodic -->
        <InputWithTagRow class="mb-3">
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="
              txnHeader.periodic?.getText(t) ??
              t('title.record.periodic.text_once')
            "
            @click="showConfigPeriodicModal = true"
          />
        </InputWithTagRow>

        <!-- Input - Comment -->
        <InputWithTagRow class="mb-2 p-0">
          <textarea
            ref="commentDisplayEl"
            class="txn-header-comment cursor-pointer"
            :placeholder="t('title.record.input_comment_here')"
            :value="txnHeader.comment"
            @click="openEditableCommentModal"
            rows="2"
            readonly
          />
        </InputWithTagRow>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />

    <!-- PickerModal - DatePicker-->
    <PickerDateModal
      v-if="showDatePickerModal"
      :data="datePickerData"
      :cancel="closeDatePickerModal"
    />

    <!-- PickerModal - TimePicker-->
    <PickerTimeModal
      v-if="showTimePickerModal"
      :data="timePickerData"
      :cancel="closeTimePickerModal"
    />

    <!-- CommentInputModal -->
    <TemplateModal
      v-if="showEditableCommentModal"
      :modal-data="editableCommentModalData"
    >
      <div class="col text-center">
        <!-- commentSuggestionEl -->
        <div ref="commentSuggestionEl" class="row p-0 m-0 txn-header-comment-suggestion">
          <div
              v-for="(comment, index) in db.txnDao.getCommentSuggestions(currentComment)"
              :key="index"
              class="col-12 px-0 py-2 mx-0 mb-2 bg-primary txn-header-comment-suggestion-item"
              @click="onCommentSuggestionClicked(comment)"
            >
              {{ comment }}
          </div>
        </div>
        <!-- commentInputEl -->
        <div class="row p-0 m-0">
          <textarea
            ref="commentInputEl"
            class="txn-header-comment"
            :placeholder="t('title.record.input_comment_here')"
            v-model="currentComment"
            @input="adjustInputHeight"
            rows="2"
          />
        </div>
      </div>
    </TemplateModal>

    <!-- ModelModal - Proejct -->
    <ChoiceProjectModal
      v-if="showChooseProjectModal"
      :selected-date="txnHeader.datetime"
      :on-item-selected="onProjectSelected"
    />

    <!-- ModelModal - Periodic -->
    <EditableRecordPeriodicModal
      v-if="showConfigPeriodicModal"
      :init-r-rule-string="txnHeader.periodic?.rrule ?? null"
      :on-cancel="() => (showConfigPeriodicModal = false)"
      :on-submit="onSubmitRRule"
    />

    <!-- ModelModal - TxnHeader -->
    <EditableRecordTxnHeaderModal
      v-if="showTxnHeaderModal"
      :txn-header="txnHeader"
      :on-cancel="onCloseTxnHeader"
      :on-submit="onSubmitTxnHeader"
    />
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
import TxnHeader from "~/models/db/eo/txn_header";
import TxnDetail from "~/models/db/eo/txn_detail";
import Category from "~/models/db/eo/category";
import Account from "~/models/db/eo/account";
import Project from "~/models/db/eo/project";
import Periodic from "~/models/db/eo/periodic";
import ChoiceItem from "~/models/choice_item";
import CurrencyItem from "~/models/currency_item";
import DatePickerData from "~/models/date_picker_data";
import TimePickerDate from "~/models/time_picker_data";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");

const forceUpdate = ref(0);
const props = withDefaults(
  defineProps<{
    txnHeader: TxnHeader;
  }>(),
  {}
);

onMounted(() => {
  _setupTxnHeaderAttr();
  adjustDisplayHeight();
  adjustInputHeight();
});

if (props.txnHeader.txnDetails.length === 0) {
  props.txnHeader.txnDetails.push(new TxnDetail());
}

// -------------------- 匯率 --------------------
const exRateCache = reactive<{ [key: string]: number }>({});
const getCachedExRate: (from: string, to: string) => number = (from, to) => {
  if (from === to) {
    return 1;
  }

  exRateCache[`${from}${to}`] ??= Utils.getRate(
    db.value.cachedDao.cacheRateMap,
    from,
    to
  );
  return exRateCache[`${from}${to}`];
};
const updateCachedExRate: (from: string, to: string, amount: number) => void = (
  from,
  to,
  amount
) => {
  exRateCache[`${from}${to}`] = amount;
  _setupTxnDetailAttr();
  _setupTxnHeaderAttr();
};

// -------------------- textarea適應高度 --------------------
const commentDisplayEl = ref();
const commentInputEl = ref();
const commentSuggestionEl = ref();
const adjustDisplayHeight: () => void = () => {
  const el = commentDisplayEl.value;
  if (el) {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }
};
const adjustInputHeight: () => void = () => {
  const el = commentInputEl.value;
  const suggestionEl = commentSuggestionEl.value;
  if (el) {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
    suggestionEl.style['max-height'] = `calc(50dvh - 1rem - ${Math.min(el.scrollHeight, 150)}px)`;
  }
};

// -------------------- 鍵盤送出後 --------------------
const bindingKeyboardModalExRateOut: () => void = () => {
  keyboardData.value.initialize(currentTxnDetail.value.exRateOut, (amount) => {
    const from = currentTxnDetail.value.currency;
    const to = currentTxnDetail.value.outAccount!.currency;
    updateCachedExRate(from, to, amount);
  });
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalExRateIn: () => void = () => {
  keyboardData.value.initialize(currentTxnDetail.value.exRateIn, (amount) => {
    const from = currentTxnDetail.value.currency;
    const to = currentTxnDetail.value.inAccount!.currency;
    updateCachedExRate(from, to, amount);
  });
  keyboardData.value.switchShowKeyboardModal();
};
const bindingKeyboardModalAmount: () => void = () => {
  keyboardData.value.initialize(currentTxnDetail.value.amount, (amount) => {
    currentTxnDetail.value.amount = amount;
    forceUpdate.value++;
  });
  keyboardData.value.switchShowKeyboardModal();
};

// -------------------- txnDetailList and Area --------------------
const txnDetailIndex = ref(0);
const currentTxnDetail = computed(() => {
  return props.txnHeader.txnDetails[txnDetailIndex.value];
});
const onTouchTxnDetail: (index: number) => void = (index) => {
  if (index === props.txnHeader.txnDetails.length) {
    props.txnHeader.txnDetails.push(new TxnDetail());
    txnDetailIndex.value = props.txnHeader.txnDetails.length - 1;
  } else if (index === txnDetailIndex.value) {
    showCategoryArea.value = !showCategoryArea.value;
  } else {
    txnDetailIndex.value = index;
  }
  _setupTxnDetailAttr();
  _setupTxnHeaderAttr();
};

// -------------------- Segmented Data List --------------------
const toBeBudgetedItems: ChoiceItem[] = JsonDataBundle.toBeBudgetedList.map(
  (item) => {
    return { value: item.value, text: t(item.text) };
  }
);

// -------------------- Choose Category Area --------------------
const showCategoryArea = ref(false);
const categoryGroup: Ref<string> = ref(currentTxnDetail.value.category?.group ?? "支出");
const onCategoryGroupChanged: (val: string) => void = (val) => {
  // 設定群組並清空類別
  categoryGroup.value = val;
  currentTxnDetail.value.category_id = null;
  currentTxnDetail.value.sub_category_id = null;
  currentTxnDetail.value.category = null;
  currentTxnDetail.value.subCategory = null;
  // 清空不該存在的帳戶選擇
  if (val === "支出") {
    currentTxnDetail.value.in_account_id = null;
    currentTxnDetail.value.inAccount = null;
  } else if (val === "收入") {
    currentTxnDetail.value.out_account_id = null;
    currentTxnDetail.value.outAccount = null;
  }
  _setupTxnDetailAttr();
  _setupTxnHeaderAttr();
};
const onCategorySelected: (val: Category) => void = (val) => {
  currentTxnDetail.value.category_id = val.id;
  currentTxnDetail.value.category = val;
  showCategoryArea.value = false;
  _setupTxnHeaderAttr();
  openChooseSubCategoryModal();
};

// -------------------- Choose Data List --------------------
const currencyItems: ComputedRef<CurrencyItem[]> = computed(() =>
  Object.values(JsonDataBundle.currencyItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);
const subCategoryItems: ComputedRef<ChoiceItem[]> = computed(() => {
  return currentTxnDetail.value.category?.getSubCategoryWithNoSub(t).map((item) => {
    return {
      value: item.id?.endsWith("_NOSUB") ? null : item.id,
      text: item.name
    };
  }) ?? [];
});

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal: () => void = () => {
  showChooseModal.value = false;
};
const onCurrencyChanged: (item: ChoiceItem) => void = (item) => {
  currentTxnDetail.value.currency =
    item.value ?? currentTxnDetail.value.currency;
  showChooseModal.value = false;
  forceUpdate.value++;
  _setupTxnDetailAttr();
  _setupTxnHeaderAttr();
};

// -------------------- Open Choose Modal --------------------
const openChooseCurrencyModal: () => void = () => {
  choiceModalData
    .withIcon(["fas", "dollar-sign"])
    .withTitle(t("dialog_title.choose_currency"))
    .withItems(currencyItems.value)
    .withOnItemSelected(onCurrencyChanged)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const openChooseSubCategoryModal: () => void = () => {
  if (currentTxnDetail.value.category === null) {
    return;
  }
  choiceModalData
    .withIcon(["fas", "shapes"])
    .withTitle(t("dialog_title.choose_sub_category"))
    .withItems(subCategoryItems.value)
    .withOnItemSelected((item) => {
      if (item.value === null) {
        currentTxnDetail.value.sub_category_id = null;
        currentTxnDetail.value.subCategory = null;
      } else {
        const subCategory = currentTxnDetail.value.category?.subCategories.find(
          (subCategory) => subCategory.id === item.value
        );
        currentTxnDetail.value.sub_category_id = subCategory?.id ?? null;
        currentTxnDetail.value.subCategory = subCategory ?? null;
      }
      showChooseModal.value = false;
    })
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- Open Choose Account Modal --------------------
const onOutAccountSelected: (val: Account) => void = (val) => {
  currentTxnDetail.value.out_account_id = val.id;
  currentTxnDetail.value.outAccount = val;
  // 更新currency時，會觸發_setupTxnDetailAttr和_setupTxnHeaderAttr
  const newCurrency =
    currentTxnDetail.value.inAccount === null
      ? val.currency
      : currentTxnDetail.value.currency;
  onCurrencyChanged({ value: newCurrency, text: newCurrency });
};
const onInAccountSelected: (val: Account) => void = (val) => {
  currentTxnDetail.value.in_account_id = val.id;
  currentTxnDetail.value.inAccount = val;
  // 更新currency時，會觸發_setupTxnDetailAttr和_setupTxnHeaderAttr
  const newCurrency =
    currentTxnDetail.value.outAccount === null
      ? val.currency
      : currentTxnDetail.value.currency;
  onCurrencyChanged({ value: newCurrency, text: newCurrency });
};

// -------------------- Open Choose Project Modal --------------------
const showChooseProjectModal = ref(false);
const onProjectSelected: (val: Project | null) => void = (val) => {
  currentTxnDetail.value.project_id = val?.id ?? null;
  currentTxnDetail.value.project = val;
  showChooseProjectModal.value = false;
};

// -------------------- Open Config Periodic Modal --------------------
const showConfigPeriodicModal = ref(false);
const onSubmitRRule: (rruleString: string | null) => void = (rruleString) => {
  // Periodic狀態 => New: 新增/無連結； Edit: 修改/新增/無連結
  if (rruleString !== null) {
    const periodic = props.txnHeader.periodic ?? new Periodic();
    const editablePeriodic = new Periodic().cloneFrom(periodic);
    editablePeriodic.rrule = rruleString;
    editablePeriodic.startDate = props.txnHeader.datetime;
    props.txnHeader.setPeriodic(editablePeriodic);
    editablePeriodic.savedTxnHeader = props.txnHeader.toJsonForPeriodic();
    editablePeriodic.startDate = props.txnHeader.datetime;
  } else {
    props.txnHeader.setPeriodic(null);
  }
  showConfigPeriodicModal.value = false;
  forceUpdate.value++;
};

// -------------------- Open TxnHeader Modal --------------------
const isTxnHeaderAttrChanged = ref(props.txnHeader.isTxnHeaderAttrChanged(t));
const showTxnHeaderModal = ref(false);
const onCloseTxnHeader: () => void = () => {
  showTxnHeaderModal.value = false;
};
const onOpenTxnHeaderModal: () => void = () => {
  showTxnHeaderModal.value = true;
};
const onSubmitTxnHeader: (txnH: TxnHeader) => void = (txnH) => {
  if (props.txnHeader.name !== txnH.name
      || props.txnHeader.iconPath !== txnH.iconPath
      || props.txnHeader.iconColor !== txnH.iconColor) {
    isTxnHeaderAttrChanged.value = true;
  }
  showLoadingModal!.value = true;
  props.txnHeader.iconColor = txnH.iconColor;
  props.txnHeader.iconPath = txnH.iconPath;
  props.txnHeader.name = txnH.name;
  props.txnHeader.settlementCurrency = txnH.settlementCurrency;
  Object.entries(txnH.exRateMap).forEach(([key, value]) => {
    props.txnHeader.exRateMap[key] = value;
  });
  showTxnHeaderModal.value = false;
  _setupTxnDetailAttr(); // 有修改到部分exRate
  _setupTxnHeaderAttr();
  showLoadingModal!.value = false;
  forceUpdate.value++;
};

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));
const closeDatePickerModal: () => void = () => {
  showDatePickerModal.value = false;
};
const showTimePickerModal = ref(false);
const timePickerData = reactive<TimePickerDate>(new TimePickerDate(0, 0, 0));
const closeTimePickerModal: () => void = () => {
  showTimePickerModal.value = false;
};

// -------------------- Open Picker Modal --------------------
const openDatePickerModal: () => void = () => {
  const date: Date = props.txnHeader.datetime ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      props.txnHeader.datetime.setFullYear(value.year);
      props.txnHeader.datetime.setMonth(value.month);
      props.txnHeader.datetime.setDate(value.day);
      // 若不是今天，則時間設為00:00:00
      if (!Utils.isSameDate(new Date(), props.txnHeader.datetime)) {
        props.txnHeader.datetime.setHours(0);
        props.txnHeader.datetime.setMinutes(0);
        props.txnHeader.datetime.setSeconds(0);
      }
      props.txnHeader.datetime = new Date(props.txnHeader.datetime); // 重建物件
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};
const openTimePickerModal: () => void = () => {
  const date: Date = props.txnHeader.datetime ?? new Date();
  timePickerData
    .withHour(date.getHours())
    .withMinute(date.getMinutes())
    .withSecond(date.getSeconds())
    .withSubmit((value: TimePickerDate) => {
      props.txnHeader.datetime.setHours(value.hour);
      props.txnHeader.datetime.setMinutes(value.minute);
      props.txnHeader.datetime.setSeconds(value.second);
      props.txnHeader.datetime = new Date(props.txnHeader.datetime); // 重建物件
      showTimePickerModal.value = false;
    });
  showTimePickerModal.value = true;
};

// -------------------- Comment Input Modal --------------------
const currentComment = ref("");
const showEditableCommentModal = ref(false);
const closeEditableCommentModal: () => void = () => {
  showEditableCommentModal.value = false;
};
const openEditableCommentModal: () => void = () => {
  currentComment.value = props.txnHeader.comment;
  showEditableCommentModal.value = true;
  setTimeout(adjustInputHeight, 50);
};
const doSubmitEditableComment: () => void = () => {
  props.txnHeader.comment = currentComment.value;
  showEditableCommentModal.value = false;
  setTimeout(adjustDisplayHeight, 50);
};
const editableCommentModalData = reactive(
  new ModalData()
    .withTitle(t("title.record.comment"))
    .withIcon(["fas", "comment"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: closeEditableCommentModal,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: doSubmitEditableComment,
      },
    ])
);
const onCommentSuggestionClicked: (comment: string) => void = (comment) => {
  currentComment.value = comment;
  setTimeout(adjustInputHeight, 50);
};

// -------------------- 確認刪除明細視窗 --------------------
const onConfirmDeleteTxnDetail: (index: number) => void = (index) => {
  onShowConfirmToDoModal?.(t("message.confirm_delete_record_detail"), () => {
    // 刪除明細
    const deleteTxnDetail = props.txnHeader.txnDetails.splice(index, 1)[0];
    if (deleteTxnDetail.id !== null) {
      props.txnHeader.deleteTxnDetails.push(deleteTxnDetail);
    }
    // 切換明細
    if (txnDetailIndex.value >= props.txnHeader.txnDetails.length) {
      txnDetailIndex.value = props.txnHeader.txnDetails.length - 1;
    }
    _setupTxnHeaderAttr();
  });
};

// -------------------- Text Formatter --------------------
const currencyTextFilter: (value: string) => string = (value: string) => {
  return Utils.currencyTextFilter(currencyItems.value, value);
};

// -------------------- SetupTxnDetailAttr --------------------
/*
 * updateCachedExRate (onExRateSubmit) -> 同步更新匯率
 * onTouchTxnDetail -> 切換明細時會影響類別群組
 * onCategoryGroupChanged -> 切換群組時會清空特定帳戶
 * onCurrencyChanged (onAccountSelected) -> 切換貨幣、帳戶時會更新匯率
 */
const _setupTxnDetailAttr: () => void = () => {
  // 更新outAccount的匯率
  let exRateOut;
  if (currentTxnDetail.value.outAccount !== null) {
    const outAccount = currentTxnDetail.value.outAccount;
    exRateOut = getCachedExRate(
      currentTxnDetail.value.currency,
      outAccount.currency
    );
  } else {
    exRateOut = 1;
  }

  // 更新inAccount的匯率
  let exRateIn;
  if (currentTxnDetail.value.inAccount !== null) {
    const inAccount = currentTxnDetail.value.inAccount;
    exRateIn = getCachedExRate(
      currentTxnDetail.value.currency,
      inAccount.currency
    );
  } else {
    exRateIn = 1;
  }

  currentTxnDetail.value.exRateOut = exRateOut;
  currentTxnDetail.value.exRateIn = exRateIn;
  categoryGroup.value =
    currentTxnDetail.value.category?.group ?? categoryGroup.value;
};

// -------------------- SetupTxnHeaderAttr --------------------
/*
 * updateCachedExRate (onExRateSubmit) -> 同步更新匯率
 * onTouchTxnDetail -> 新刪明細時會影響結算貨幣及匯率
 * onDeleteTxnDetail -> 刪除明細時會影響結算貨幣及匯率
 * onCategoryGroupChanged -> 切換群組時會清空類別
 * onCategorySelected -> 以類別計算txnHeader的類別和圖示
 * onCurrencyChanged (onAccountSelected) -> 同步更新貨幣及匯率
 */
const _setupTxnHeaderAttr: () => void = () => {
  // 設定名稱、圖示
  props.txnHeader.setMetaAttr(t, isTxnHeaderAttrChanged.value);

  // 設定結算貨幣 [該交易所有紀錄的的貨幣及使用到的帳戶的貨幣都可以當作結算貨幣]
  // 但如果該交易的結算貨幣不在該交易的貨幣列表中，則設定第一筆紀錄的貨幣為結算貨幣
  if (
    !props.txnHeader
      .getCurrencyList()
      .includes(props.txnHeader.settlementCurrency)
  ) {
    props.txnHeader.settlementCurrency = props.txnHeader.txnDetails[0].currency;
  }

  // 計算結算貨幣比值 [所有紀錄的結算貨幣結算為該交易的結算貨幣]
  const tempExRateMap: Record<string, number> = {};
  for (const txnD of props.txnHeader.txnDetails) {
    const exRateKey = `${txnD.currency}${props.txnHeader.settlementCurrency}`;
    const exRate = getCachedExRate(
      txnD.currency,
      props.txnHeader.settlementCurrency
    );
    tempExRateMap[exRateKey] = exRate;
  }

  // 設定結算貨幣比值表
  props.txnHeader.exRateMap = tempExRateMap;
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .txn-header-comment {
      // transparent bacgrkound textarea
      border: none;
      resize: none;
      outline: none;
      width: 100%;
      border-radius: 1rem;
      padding: 0.5rem 0.75rem !important;
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-content) !important;
    }
    .txn-header-comment-suggestion {
      overflow-y: auto;
      .txn-header-comment-suggestion-item {
        border-radius: 0.75rem;
        cursor: pointer;

        &:hover {
          background-color: darken(map-get($colors, bg-secondary), 5%) !important;
        }
      }
    }
  }
}
</style>
