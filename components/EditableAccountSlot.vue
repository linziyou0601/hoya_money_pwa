<template>
  <div :key="forceUpdate" class="container-fluid px-0">
    <div class="row p-0 m-0">
      <div class="col-12 p-0 m-0 justify-content-center align-items-center">
        <!-- Account Icon -->
        <div class="row mb-3">
          <div class="position-relative">
            <ColorableIcon
              class="cursor-pointer"
              :iconPath="account.iconPath"
              :backgroundColor="account.iconColor"
              @click="openChooseIconModal"
            />
            <div class="icon-color-picker">
              <input type="color" v-model="account.iconColor" />
            </div>
          </div>
        </div>

        <!-- Balance -->
        <div
          class="row flex-nowrap mx-0 mb-3 align-items-center justify-content-center"
        >
          <div class="col-auto px-1">
            <div class="fs-h7 lh-5 fw-500">
              {{ t("title.account.balance") }}
            </div>
            <div
              class="fs-h5 lh-5 fw-700 cursor-pointer"
              @click="openChooseCurrencyModal"
            >
              {{ account.currency }}
            </div>
          </div>
          <div class="col-auto px-1">
            <DynamicFontDiv class="df-h2 lh-2 fw-700">
              {{ account.getCurrencyWithTotalAmount() }}
            </DynamicFontDiv>
          </div>
        </div>

        <!-- Comment -->
        <div class="row mx-0 mb-3">
          <textarea
            ref="commentInputEl"
            id="account-comment"
            class="fs-h5 lh-5 text-gray"
            v-model="account.comment"
            @input="adjustHeight"
            :placeholder="t('title.account.input_comment_here')"
            rows="1"
          />
        </div>

        <!-- Input - Group -->
        <InputWithTagRow class="mb-2" :tag="t('title.account.group')">
          <SlidableFontRow
            :text-style="'fw-h5 cursor-pointer'"
            :content="accountGroupTextFilter(account.group)"
            @click="openChooseAccountGroupModal"
          />
        </InputWithTagRow>

        <!-- Input - Name -->
        <InputWithTagRow class="mb-2" :tag="t('title.account.name')">
          <input
            type="text"
            :placeholder="t('title.account.name')"
            v-model="account.name"
          />
        </InputWithTagRow>

        <!-- Input - Currency -->
        <InputWithTagRow class="mb-2" :tag="t('title.account.currency')">
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="currencyTextFilter(account.currency)"
            @click="openChooseCurrencyModal"
          />
        </InputWithTagRow>

        <!-- Input - InitialBalance -->
        <InputWithTagRow class="mb-2" :tag="t('title.account.initial_balance')">
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="`${Utils.thousandTextFilter(account.initialBalance)}`"
            @click="bindingKeyboardModalInitialBalance"
          />
        </InputWithTagRow>

        <!-- Input - BillClosingDay -->
        <InputWithTagRow
          class="mb-2"
          :tag="t('title.account.bill_closing_day')"
        >
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="`${account.billClosingDay}`"
            @click="openChooseBillClosingDayModal"
          />
        </InputWithTagRow>

        <!-- Input - PaymentDueDay -->
        <InputWithTagRow
          class="mb-2"
          :tag="t('title.account.payment_due_day')"
          :clear-btn="!!account.paymentDueDay"
          :on-clear="() => (account.paymentDueDay = null)"
        >
          <SlidableFontRow
            :text-style="'cursor-pointer'"
            :content="`${account.paymentDueDay ?? t('title.none')}`"
            @click="openChoosePaymentDueDayModal"
          />
        </InputWithTagRow>

        <!-- Input - ToBeCounted -->
        <SlidingSegmentedRow
          class="mb-2"
          :current-value="account.toBeCounted"
          :children="toBeCountedItems"
          :on-value-changed="
            (val) => (account.toBeCounted = val ?? account.toBeCounted)
          "
        />

        <!-- Input - ToBeShown -->
        <SlidingSegmentedRow
          class="mb-2"
          :current-value="account.toBeShown"
          :children="toBeShownItems"
          :on-value-changed="
            (val) => (account.toBeShown = val ?? account.toBeShown)
          "
        />
      </div>
    </div>

    <!-- ChooseIconModal -->
    <ChoiceIconModal
      v-if="showChooseIconModal"
      :modal-data="choiceIconModalData"
      :account-icon="true"
      :background-color="account.iconColor"
    />

    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

import ModalData from "~/models/modal_data";
import Account from "~/models/account";
import ChoiceItem from "~/models/choice_item";
import AccountGroupItem from "~/models/account_group_item";
import CurrencyItem from "~/models/currency_item";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const forceUpdate = ref(0);
const props = withDefaults(
  defineProps<{
    account: Account;
  }>(),
  {}
);

// 定義textarea適應高度
const commentInputEl = ref();
const adjustHeight = () => {
  const el = commentInputEl.value;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 300)}px`;
};

// -------------------- 鍵盤送出後 --------------------
const onSubmitInitialBalance = (amount: number) => {
  props.account.initialBalance = amount;
  forceUpdate.value++;
};
const bindingKeyboardModalInitialBalance = () => {
  keyboardData.value.initialize(
    props.account.initialBalance,
    onSubmitInitialBalance
  );
  keyboardData.value.switchShowKeyboardModal();
};

// -------------------- Segmented Data List --------------------
const toBeCountedItems: ChoiceItem[] = JsonDataBundle.toBeCountedList.map(
  (item) => {
    return { value: item.value, text: t(item.text) };
  }
);
const toBeShownItems: ChoiceItem[] = JsonDataBundle.toBeShownList.map(
  (item) => {
    return { value: item.value, text: t(item.text) };
  }
);

// -------------------- Choose Data List --------------------
const accountGroupItems: AccountGroupItem[] = Object.values(
  JsonDataBundle.accountGroupItemMap
)
  .map((item) => item.withLocale(locale.value))
  .filter((item) => !item.sysType);
const currencyItems: CurrencyItem[] = Object.values(
  JsonDataBundle.currencyItemMap
).map((item) => item.withLocale(locale.value));
const dayItems: ChoiceItem[] = JsonDataBundle.dayList.map((item) => {
  return { value: item, text: item };
});

// -------------------- Text Formatter --------------------
const accountGroupTextFilter: (value: string) => string = (value: string) => {
  return Utils.accountGroupTextFilter(accountGroupItems, value);
};
const currencyTextFilter: (value: string) => string = (value: string) => {
  return Utils.currencyTextFilter(currencyItems, value);
};

// -------------------- Choose Modal --------------------
//  ----- iconPath -----
const choiceIconModalData = reactive(new ModalData());
const showChooseIconModal = ref(false);
const onIconSelected = (item: ChoiceItem) => {
  props.account.iconPath = item.value ?? props.account.iconPath;
  showChooseIconModal.value = false;
};
// ----- others -----
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};
const onAccountGroupSelected = (item: ChoiceItem) => {
  props.account.group = item.value ?? props.account.group;
  showChooseModal.value = false;
};
const onCurrencySelected = (item: ChoiceItem) => {
  props.account.currency = item.value ?? props.account.currency;
  showChooseModal.value = false;
};
const onBillClosingDaySelected = (item: ChoiceItem) => {
  props.account.billClosingDay =
    parseInt(item.value) ?? props.account.billClosingDay;
  showChooseModal.value = false;
};
const onPaymentDueDaySelected = (item: ChoiceItem) => {
  props.account.paymentDueDay =
    parseInt(item.value) ?? props.account.paymentDueDay;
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
const openChooseAccountGroupModal = () => {
  choiceModalData
    .withIcon(["fas", "layer-group"])
    .withTitle(t("dialog_title.choose_group"))
    .withItems(accountGroupItems)
    .withOnItemSelected(onAccountGroupSelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const openChooseCurrencyModal = () => {
  choiceModalData
    .withIcon(["fas", "dollar-sign"])
    .withTitle(t("dialog_title.choose_currency"))
    .withItems(currencyItems)
    .withOnItemSelected(onCurrencySelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const openChooseBillClosingDayModal = () => {
  choiceModalData
    .withIcon(["fas", "calendar-check"])
    .withTitle(t("dialog_title.choose_bill_closing_day"))
    .withItems(dayItems)
    .withOnItemSelected(onBillClosingDaySelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
const openChoosePaymentDueDayModal = () => {
  choiceModalData
    .withIcon(["fas", "calendar-check"])
    .withTitle(t("dialog_title.choose_payment_due_day"))
    .withItems(dayItems)
    .withOnItemSelected(onPaymentDueDaySelected)
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};
</script>

<style lang="scss" scoped>
.icon-color-picker {
  position: absolute;
  margin-top: -90px;
  left: calc(50% - 45px);
  // 左測 = (100% - Icon.width) / 2 = Icon的最左側
}

#account-comment {
  // transparent bacgrkound textarea
  background-color: transparent;
  border: none;
  resize: none;
  outline: none;
  width: 100%;
  text-align: center;
}
</style>
