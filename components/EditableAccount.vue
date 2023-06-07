<template>
  <div class="container-fluid">
    <!-- Account Icon -->
    <div class="row mb-3">
      <div id="account-icon-warpper">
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
    <div class="row flex-nowrap mb-3 align-items-center justify-content-center">
      <div class="col-auto px-1">
        <div class="fs-h6 lh-5 fw-500">{{ t("title.balance") }}</div>
        <div
          class="fs-h5 lh-5 fw-700 cursor-pointer"
          @click="openChooseCurrencyModal"
        >
          {{ account.currency }}
        </div>
      </div>
      <div class="col-auto px-1">
        <DynamicFontDiv class="df-h2 lh-2 fw-700">
          {{ amountTextFilter(account.initialBalance) }}
        </DynamicFontDiv>
      </div>
    </div>

    <!-- Comment -->
    <div class="row mb-3">
      <textarea
        ref="commentInputEl"
        id="account-comment"
        class="fs-h5 lh-5 text-gray"
        v-model="account.comment"
        @input="adjustHeight"
        :placeholder="t('title.input_comment_here')"
        rows="1"
      />
    </div>

    <!-- Input - Group -->
    <div class="row mb-2">
      <InputWithTag :tag="t('title.group')">
        <div
          type="text"
          class="readonly-field cursor-pointer"
          @click="openChooseAccountGroupModal"
        >
          {{ accountGroupTextFilter(account.group) }}
        </div>
      </InputWithTag>
    </div>

    <!-- Input - Name -->
    <div class="row mb-2">
      <InputWithTag :tag="t('title.name')">
        <input
          type="text"
          :placeholder="t('title.name')"
          v-model="account.name"
        />
      </InputWithTag>
    </div>

    <!-- Input - Currency -->
    <div class="row mb-2">
      <InputWithTag :tag="t('title.currency')">
        <div
          type="text"
          class="readonly-field cursor-pointer"
          @click="openChooseCurrencyModal"
        >
          {{ currencyTextFilter(account.currency) }}
        </div>
      </InputWithTag>
    </div>

    <!-- Input - InitialBalance -->
    <div class="row mb-2">
      <InputWithTag :tag="t('title.initial_balance')">
        <div
          type="text"
          class="readonly-field cursor-pointer"
          @click="bindingKeyboardModalSubmitInitialBalance"
        >
          {{ amountTextFilter(account.initialBalance) }}
        </div>
      </InputWithTag>
    </div>

    <!-- Input - BillClosingDay -->
    <div class="row mb-2">
      <InputWithTag :tag="t('title.bill_closing_day')">
        <div
          type="text"
          class="readonly-field cursor-pointer"
          @click="openChooseBillClosingDayModal"
        >
          {{ account.billClosingDay }}
        </div>
      </InputWithTag>
    </div>

    <!-- Input - PaymentDueDay -->
    <div class="row mb-2">
      <InputWithTag
        :tag="t('title.payment_due_day')"
        :clear-btn="!!account.paymentDueDay"
        :on-clear="() => (account.paymentDueDay = null)"
      >
        <div
          type="text"
          class="readonly-field cursor-pointer"
          @click="openChoosePaymentDueDayModal"
        >
          {{ account.paymentDueDay ?? t("title.none") }}
        </div>
      </InputWithTag>
    </div>

    <!-- Input - ToBeCounted -->
    <div class="row mb-2">
      <SlidingSegmented
        :current-value="account.toBeCounted"
        :children="toBeCountedItems"
        :on-value-changed="
          (val) => (account.toBeCounted = val ?? account.toBeCounted)
        "
      />
    </div>

    <!-- Input - ToBeShown -->
    <div class="row mb-2">
      <SlidingSegmented
        :current-value="account.toBeShown"
        :children="toBeShownItems"
        :on-value-changed="
          (val) => (account.toBeShown = val ?? account.toBeShown)
        "
      />
    </div>


    <!-- ChooseIconModal -->
    <ChoiceIconModal
      v-if="showChooseIconModal"
      :modalData="choiceIconModalData"
      :backgroundColor="account.iconColor"
    />

    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modalData="choiceModalData" />
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import Account from "~/models/account";
import ChoiceModalData from "~/models/choice_modal_data";
import ChoiceItem from "~/models/choice_item";
import AccountGroupItem from "~/models/account_group_item";
import CurrencyItem from "~/models/currency_item";
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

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
};
const bindingKeyboardModalSubmitInitialBalance = () => {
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
const accountGroupItems: AccountGroupItem[] = Object.entries(
  JsonDataBundle.accountGroupMap
)
  .map(([key, value]) => new AccountGroupItem(key, value, locale.value))
  .filter((item) => !item.sysType);
const currencyItems: CurrencyItem[] = Object.entries(
  JsonDataBundle.currencyMap
).map(([key, value]) => new CurrencyItem(key, value, locale.value));
const dayItems: ChoiceItem[] = JsonDataBundle.dayList.map((item) => {
  return { value: item, text: item };
});

// -------------------- Text Formatter --------------------
const accountGroupTextFilter: (value: string) => string = (value: string) => {
  const found = accountGroupItems.find((item) => item.value === value);
  return found?.text ?? "";
};
const currencyTextFilter: (value: string) => string = (value: string) => {
  const found = currencyItems.find((item) => item.value === value);
  return `${found?.emoji ?? ""} ${found?.value ?? ""}`;
};
const amountTextFilter: (value: number) => number = (value: number) => {
  return parseFloat(value.toFixed(2));
};

// -------------------- Choose Modal --------------------
// iconPath
const choiceIconModalData = reactive(new ChoiceModalData());
const showChooseIconModal = ref(false);
const closeChooseIconModal = () => {
  showChooseIconModal.value = false;
};
const onIconSelected = (item: ChoiceItem) => {
  props.account.iconPath = item.value ?? props.account.iconPath;
  showChooseIconModal.value = false;
};
// others
const choiceModalData = reactive(new ChoiceModalData());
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
const openChooseIconModal = () => {
  choiceIconModalData.icon = ["fas", "marker"];
  choiceIconModalData.title = t("dialog_title.choose_icon");
  choiceIconModalData.onItemSelected = onIconSelected;
  choiceIconModalData.onModalClose = closeChooseIconModal;
  choiceIconModalData.searches = "";
  showChooseIconModal.value = true;
};
const openChooseAccountGroupModal = () => {
  choiceModalData.icon = ["fas", "layer-group"];
  choiceModalData.title = t("dialog_title.choose_group");
  choiceModalData.items = accountGroupItems;
  choiceModalData.onItemSelected = onAccountGroupSelected;
  choiceModalData.onModalClose = closeChooseModal;
  choiceModalData.searches = "";
  choiceModalData.showSearch = true;
  showChooseModal.value = true;
};
const openChooseCurrencyModal = () => {
  choiceModalData.icon = ["fas", "dollar-sign"];
  choiceModalData.title = t("dialog_title.choose_currency");
  choiceModalData.items = currencyItems;
  choiceModalData.onItemSelected = onCurrencySelected;
  choiceModalData.onModalClose = closeChooseModal;
  choiceModalData.searches = "";
  choiceModalData.showSearch = true;
  showChooseModal.value = true;
};
const openChooseBillClosingDayModal = () => {
  choiceModalData.icon = ["fas", "calendar-check"];
  choiceModalData.title = t("dialog_title.choose_bill_closing_day");
  choiceModalData.items = dayItems;
  choiceModalData.onItemSelected = onBillClosingDaySelected;
  choiceModalData.onModalClose = closeChooseModal;
  choiceModalData.searches = "";
  choiceModalData.showSearch = false;
  showChooseModal.value = true;
};
const openChoosePaymentDueDayModal = () => {
  choiceModalData.icon = ["fas", "calendar-check"];
  choiceModalData.title = t("dialog_title.choose_payment_due_day");
  choiceModalData.items = dayItems;
  choiceModalData.onItemSelected = onPaymentDueDaySelected;
  choiceModalData.onModalClose = closeChooseModal;
  choiceModalData.searches = "";
  choiceModalData.showSearch = false;
  showChooseModal.value = true;
};
</script>

<style lang="scss" scoped>
#account-icon-warpper {
  position: relative;
}

.icon-color-picker {
  position: absolute;
  margin-top: -90px;
  left: calc(50% - 45px);
  // 左測 = (100% - accountIcon.width) / 2 = accountIcon的最左側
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
