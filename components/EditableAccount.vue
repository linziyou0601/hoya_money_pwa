<template>
  <div class="container-fluid">
    <!-- Account Icon -->
    <div class="row mb-3">
      <div id="account-icon-warpper">
        <div
          id="account-icon"
          :style="`background-color: ${account.iconColor}`"
        >
          <img
            :src="'/' + ('assets/colorables/accounting.png' ?? account.iconPath)"
            class="cursor-pointer"
            alt="account_image"
          />
        </div>
        <div id="icon-color-picker">
          <input type="color" v-model="account.iconColor" />
        </div>
      </div>
    </div>

    <!-- Balance -->
    <div class="row mb-3 align-items-center justify-content-center">
      <div class="col-auto px-1">
        <div class="fs-h6 lh-5 fw-500">{{ $t("title.balance") }}</div>
        <div class="fs-h5 lh-5 fw-700 cursor-pointer" @click="showChooseCurrencyModal">
          {{ account.currency }}
        </div>
      </div>
      <div class="col-auto px-1">
        <div class="fs-h2 lh-2 fw-700">{{ account.initialBalance }}</div>
      </div>
    </div>

    <!-- Comment -->
    <div class="row mb-3">
      <textarea
        ref="commentInputEl"
        id="account-comment"
        class="fs-h5 lh-5"
        v-model="account.comment"
        @input="adjustHeight"
        :placeholder="$t('title.input_comment_here')"
      />
    </div>

  
    <!-- ChooseModal -->
    <div v-if="showChooseModal">
      <ChoiceModal :modalData="choiceModalData" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import currencyMap from "~/assets/currencies.json";

import Account from "~/models/account";
import ChoiceModalData from "~/models/choice_modal_data";
import ChoiceItem from "~/models/choice_item";
import CurrencyItem from "~/models/currency_item";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const props = defineProps({
  account: {
    type: Account,
    required: true,
  },
});

// 定義textarea適應高度
const commentInputEl = ref();
const adjustHeight = () => {
  console.log();
  const el = commentInputEl.value;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 300)}px`;
};

// -------------------- Choose Data List --------------------
const currencyItems: CurrencyItem[] = Object.entries(currencyMap).map(
  ([key, value]) => {
    const currencyI18n = locale.value === "en" 
        ? value.en : locale.value === "zh-CN"
        ? value.zh_CN : value.zh_TW; 
    return {
      text: `${value.emoji} ${key} - ${currencyI18n}`,
      value: key,
      symbol: value.symbol,
      symbol_native: value.symbol_native,
      code: value.code,
      emoji: value.emoji,
      en: value.en,
      zh_CN: value.zh_CN,
      zh_TW: value.zh_TW,
    };
  }
);

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ChoiceModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};
const onCurrencySelected = (item: ChoiceItem) => {
  props.account.currency = item.value ?? props.account.currency;
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const showChooseCurrencyModal = () => {
  choiceModalData.icon = ["fas", "dollar-sign"];
  choiceModalData.title = t("dialog_title.choose_currency");
  choiceModalData.items = currencyItems;
  choiceModalData.onItemSelected = onCurrencySelected;
  choiceModalData.onModalClose = closeChooseModal;
  choiceModalData.searches = "";
  showChooseModal.value = true;
}
</script>

<style lang="scss" scoped>
#account-icon-warpper {
  position: relative;
}

#account-icon {
  display: flex;
  margin: 0 auto;
  border-radius: 50%;
  width: 90px;
  height: 90px;
}

#icon-color-picker {
  position: absolute;
  margin-top: -90px;
  left: calc(
    50% - 45px
  ); // 左測 = (100% - accountIcon.width) / 2 = accountIcon的最左側
  width: 25px;
  height: 25px;

  input {
    -webkit-appearance: none;
    -moz-appearance: none;
    appearance: none;
    width: 25px;
    height: 25px;
    border-radius: 10px;
    border: 1px solid #ffffff;
    cursor: pointer;
    padding: 0;
    box-shadow: 0 0 5px 2px rgba(0, 0, 0, 0.5);

    &::-webkit-color-swatch {
      border-radius: 10px;
      border: none;
    }
    &::-moz-color-swatch {
      border-radius: 10px;
      border: none;
    }
  }
}

#account-comment {
  // transparent bacgrkound textarea
  background-color: transparent;
  border: none;
  resize: none;
  outline: none;
  width: 100%;
  color: #999;
  text-align: center;
}
</style>
