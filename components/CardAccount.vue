<template>
  <div class="card-layout">
    <div class="card-slot-layout">
      <div class="col-auto mx-2">
        <ColorableIcon
          class="cursor-pointer"
          :iconPath="account.iconPath"
          :backgroundColor="account.iconColor"
          :size="'50px'"
        />
      </div>
      <div class="col mx-3">
        <div class="row">
          <SlidableFontDiv
            class="col-12 mb-1"
            :text-style="'text-primary fs-h5 fw-700 cursor-pointer'"
            :content="account.name"
          />
          <SlidableFontDiv
            v-if="account.comment"
            class="col-12"
            :text-style="'text-gray fs-h7 cursor-pointer'"
            :content="account.comment"
          />
        </div>
      </div>
      <div class="col-auto mx-2 text-end">
        <DynamicFontDiv class="df-h5 lh-5 fw-700 text-nowrap">
          {{ `${JsonDataBundle.currencyItemMap[account.currency]?.symbol_native} ${account.initialBalance}` }}
        </DynamicFontDiv>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import Account from "~/models/account";
import CurrencyItem from "~/models/currency_item";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const props = withDefaults(
  defineProps<{
    account: Account;
  }>(),
  {}
);
</script>