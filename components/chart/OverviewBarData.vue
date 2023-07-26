<template>
  <div class="col-12 m-0 p-0">
    <div
      v-for="(bar, index) in barData"
      :key="index"
      class="bar-data-container"
    >
      <div class="label-indicator" :class="`bg-${bar.color}`"></div>
      <div class="label text-content">
        {{ bar.label }}
      </div>
      <div class="bar-wrapper">
        <div class="bar" :class="`bg-${bar.color}`" :style="`width: ${bar.percentage * 100}%`"></div>
      </div>
      <div class="amount">
        <SlidableFontRow
          :text-style="'text-content fs-h6 text-end'"
          :content="Utils.thousandTextFilter(bar.value)"
        />
      </div>
    </div>

    <div class="net-amount-container">
      <div class="sep"><hr /></div>
      <div
        class="net-amount text-content text-center"
      >
        {{ totalNetAmountText }}
      </div>
      <div class="sep"><hr /></div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import TxnStatistic from "~/models/db/txn_statistic";

const props = withDefaults(
  defineProps<{
    txnStatisticList: TxnStatistic[];
  }>(),
  {}
);

// -------------------- 顯示設定 --------------------
const barData = computed(() => {
  const max = Math.max.apply(null, [
    totalExpense.value,
    totalRevenue.value,
    totalTransferIn.value,
    totalTransferOut.value,
  ]);
  return [
    {
      label: t("title.statistic.expense"),
      color: "amount-red",
      value: totalExpense.value,
      percentage: max === 0 ? 0 : totalExpense.value / max,
    },
    {
      label: t("title.statistic.revenue"),
      color: "amount-green",
      value: totalRevenue.value,
      percentage: max === 0 ? 0 : totalRevenue.value / max,
    },
    {
      label: t("title.statistic.transfer_in"),
      color: "amount-blue",
      value: totalTransferIn.value,
      percentage: max === 0 ? 0 : totalTransferIn.value / max,
    },
    {
      label: t("title.statistic.transfer_out"),
      color: "amount-orange",
      value: totalTransferOut.value,
      percentage: max === 0 ? 0 : totalTransferOut.value / max,
    },
  ]
});

// -------------------- 圖表資料 --------------------
// 收支總計
const totalExpense: ComputedRef<number> = computed(() => {
  return props.txnStatisticList.reduce((acc, cur) => {
    return acc + cur.expense;
  }, 0);
});
const totalRevenue: ComputedRef<number> = computed(() => {
  return props.txnStatisticList.reduce((acc, cur) => {
    return acc + cur.revenue;
  }, 0);
});
const totalTransferOut: ComputedRef<number> = computed(() => {
  return props.txnStatisticList.reduce((acc, cur) => {
    return acc + cur.transferOut;
  }, 0);
});
const totalTransferIn: ComputedRef<number> = computed(() => {
  return props.txnStatisticList.reduce((acc, cur) => {
    return acc + cur.transferIn;
  }, 0);
});
const totalNetAmountText: ComputedRef<string> = computed(() => {
  const amount = totalRevenue.value + totalTransferIn.value - totalExpense.value - totalTransferOut.value;
  return `${t("title.statistic.total")} ${Utils.thousandTextFilter(amount)}`;
});
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .bar-data-container {
      display: flex;
      align-items: center;

      .label-indicator {
        width: 0.5rem;
        height: 0.5rem;
        margin: 0 0 0 0.5rem;
        border-radius: 0.25rem;
      }

      .label {
        width: max(4rem, 20%);
        padding: 0 0.5rem;
        font-size: 0.85rem;
        font-weight: 500;
      }

      .bar-wrapper {
        height: 0.5rem;
        flex: auto;
        display: flex;
        
        .bar {
          width: 100%;
          height: 100%;
          border-radius: 0.25rem;
        }
      }

      .amount {
        width: max(6rem, 20%);
        padding: 0 0.5rem;
      }
    }

    .net-amount-container {
      display: flex;
      align-items: center;

      .sep {
        flex: auto;
        margin: 0 0.5rem;
        color: rgba(map-get($colors, fg-secondary), 50%) !important;
      }

      .net-amount {
        padding: 0 1rem;
        font-size: 0.85rem;
        font-weight: 500;
      }
    }
  }
}
</style>
