<template>
  <div
    class="modal fade show"
    :class="`${keyboardData.keybaordModalOffsetClass}`"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content bg-primary frosted-glass alpha-75">
        <div class="modal-body">
          <!-- Header -->
          <div class="row mx-0">
            <!-- Avatar Icon -->
            <div class="txn-icon-style">
              <div class="position-relative">
                <ColorableIcon
                  class="cursor-pointer"
                  :iconPath="iconPath"
                  :backgroundColor="iconColor"
                  @click="() => (canChangeIcon ? openChooseIconModal() : {})"
                />
                <div v-if="canChangeIcon" class="icon-color-picker">
                  <input type="color" v-model="iconColor" />
                </div>
              </div>
            </div>

            <!-- Modal Header -->
            <InputWithTagRow v-if="canChangeIcon" class="mt-1 mb-2">
              <input type="text" v-model="name" />
            </InputWithTagRow>

            <SlidableFontRow
              v-else
              :text-style="'text-content text-center fs-h5 fw-500 mt-2 mb-3'"
              :content="name"
            />
          </div>

          <!-- Modal body -->
          <div id="items-panel" class="row mx-0">
            <div
              class="col-12 col-12 p-0 m-0 justify-content-center align-items-center"
            >
              <!-- Input - Currency -->
              <InputWithTagRow class="mb-2" :tag="t('title.record.settlement')">
                <SlidableFontRow
                  :text-style="'cursor-pointer'"
                  :content="currencyTextFilter(settlement)"
                  @click="openChooseCurrencyModal"
                />
              </InputWithTagRow>

              <!-- Seperator -->
              <div
                v-if="exRateExcludeSameKeys.length > 0"
                class="row align-items-center mt-2 mb-0 mx-1"
              >
                <div class="col"><hr /></div>
                <div
                  class="col-auto fs-h6 fw-500 text-secondary text-center text p-0 -m0"
                >
                  {{ t("title.record.rate") }}
                </div>
                <div class="col"><hr /></div>
              </div>

              <!-- Input - ExRate -->
              <div
                v-if="settlement == txnHeader.settlementCurrency"
                class="list-view"
              >
                <InputWithTagRow
                  v-for="(key, index) in exRateExcludeSameKeys"
                  :key="index"
                  :tag="getTagOfExRateKey(key)"
                  class="mb-2"
                >
                  <SlidableFontRow
                    :text-style="'cursor-pointer'"
                    :content="`${exRateMap[key]}`"
                  />
                </InputWithTagRow>
              </div>
              <div v-else class="fs-h6 text-center">
                {{ t("message.save_before_edit_ex_rate") }}
              </div>
            </div>
          </div>

          <!-- Actions Button -->
          <div class="row mt-4">
            <div
              v-for="(action, index) in actions"
              :key="index"
              class="col mx-2 btn fw-700"
              :class="action.style"
              @click="action.onClick"
            >
              {{ action.text }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseIconModal -->
    <ChoiceIconModal
      v-if="showChooseIconModal"
      :modal-data="choiceIconModalData"
      :background-color="iconColor"
    />

    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />
  </div>
  <div class="modal-backdrop fade show"></div>
</template>
  
<script lang="ts" setup>
import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

import ModalData from "~/models/modal_data";
import TxnHeader from "~/models/db/eo/txn_header";
import CurrencyItem from "~/models/currency_item";
import ChoiceItem from "~/models/choice_item";

import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const props = withDefaults(
  defineProps<{
    txnHeader: TxnHeader;
    onCancel: () => void;
    onSubmit: (txnHeader: TxnHeader) => void;
  }>(),
  {}
);

const iconColor: Ref<string> = ref(props.txnHeader.iconColor);
const iconPath: Ref<string> = ref(props.txnHeader.iconPath);
const name: Ref<string> = ref(props.txnHeader.name);
const settlement: Ref<string> = ref(props.txnHeader.settlementCurrency);
const exRateMap = reactive<{ [key: string]: number }>(
  props.txnHeader.exRateMap
);

// -------------------- Editable --------------------
const canChangeIcon = computed(() => {
  return props.txnHeader.getCategoryNameList().length > 1;
});
const exRateExcludeSameKeys = computed(() => {
  const keys = Object.keys(exRateMap);
  return keys.filter((key) => key.slice(0, 3) !== key.slice(3));
});

// -------------------- Choose Data List --------------------
const currencyList = props.txnHeader.getCurrencyList();
const currencyItems: ComputedRef<CurrencyItem[]> = computed(() => {
  return Object.values(JsonDataBundle.currencyItemMap)
    .map((item) => item.withLocale(locale.value))
    .filter((item) => currencyList.includes(item.value));
});

// -------------------- Choose Modal --------------------
//  ----- iconPath -----
const choiceIconModalData = reactive(new ModalData());
const showChooseIconModal = ref(false);
// ----- others -----
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);

// -------------------- Open Choose Modal --------------------
//  ----- iconPath -----
const openChooseIconModal = () => {
  choiceIconModalData
    .withIcon(["fas", "marker"])
    .withTitle(t("dialog_title.choose_icon"))
    .withOnItemSelected((item) => {
      iconPath.value = item.value ?? iconPath.value;
      showChooseIconModal.value = false;
    })
    .withOnModalClose(() => (showChooseIconModal.value = false));
  showChooseIconModal.value = true;
};
// ----- others -----
const openChooseCurrencyModal = () => {
  choiceModalData
    .withIcon(["fas", "dollar-sign"])
    .withTitle(t("dialog_title.choose_currency"))
    .withItems(currencyItems.value)
    .withOnItemSelected((item: ChoiceItem) => {
      settlement.value = item.value ?? settlement.value;
      showChooseModal.value = false;
    })
    .withOnModalClose(() => (showChooseModal.value = false))
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- Action List --------------------
const actions = reactive([
  {
    text: t("title.cancel"),
    style: "action-btn-primary",
    onClick: props.onCancel,
  },
  {
    text: t("title.confirm"),
    style: "action-btn-primary",
    onClick: () => {
      const txnH: TxnHeader = new TxnHeader();
      txnH.iconColor = iconColor.value;
      txnH.iconPath = iconPath.value;
      txnH.name = name.value;
      txnH.settlementCurrency = settlement.value;
      txnH.exRateMap =
        settlement.value == props.txnHeader.settlementCurrency
          ? exRateMap
          : props.txnHeader.exRateMap;
      props.onSubmit(txnH);
    },
  },
]);

// -------------------- Text Formatter --------------------
const currencyTextFilter: (value: string) => string = (value: string) => {
  return Utils.currencyTextFilter(currencyItems.value, value);
};
const getTagOfExRateKey: (value: string) => string = (value: string) => {
  return `${value.slice(0, 3)} to ${value.slice(3)}`;
};
</script>

<style lang="scss" scoped>
.list-view {
  max-height: calc(100dvh - 150px);
  overflow-y: auto;

  @media screen and (max-width: 768px) {
    max-height: calc(100dvh - 100px);
  }
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .txn-icon-style {
      margin: -3.5rem auto 0.5rem auto;

      :deep(#colorable-icon) {
        border: 3px solid map-get($colors, dialog-icon-fg) !important;
      }
    }
    .icon-color-picker {
      position: absolute;
      margin-top: -90px;
      left: calc(50% - 45px);
      // 左測 = (100% - Icon.width) / 2 = Icon的最左側
    }
  }
}
</style>
