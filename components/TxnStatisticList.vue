<template>
  <DynamicScroller
    :items="txnStatisticList"
    :min-item-size="54"
    page-mode
    class="scroller p-0 m-0"
  >
    <template v-slot="{ item, index, active }">
      <DynamicScrollerItem :item="item" :active="active" :data-index="index">
        <!-- 日期與金額 -->
        <div v-if="item.dateText" class="row mx-3 mb-1">
          <div class="col-8 p-0">
            <SlidableFontRow
              :text-style="`text-content fs-h6 fw-500`"
              :content="item.dateText"
            />
          </div>
          <div v-if="showBalance" class="col-4 p-0">
            <SlidableFontRow
              :text-style="`text-end text-content fs-h6 fw-500`"
              :content="`${item.currencySymbol} ${Utils.thousandTextFilter(
                item.balance
              )}`"
            />
          </div>
        </div>

        <!-- 記帳紀錄 -->
        <div class="row mx-0">
          <div class="col-12 p-0 m-0">
            <CardTxn
              :txn-info-interface="item.txnInfo"
              class="mb-2 cursor-pointer frosted-glass alpha-50"
              @click="onTxnInfoClick?.(item.txnInfo)"
            />
          </div>
        </div>
      </DynamicScrollerItem>
    </template>
  </DynamicScroller>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { DynamicScroller, DynamicScrollerItem } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

import TxnStatistic from "~/models/db/txn_statistic";
import TxnInfoInterface from "~/models/db/txn_info_interface";

const props = withDefaults(
  defineProps<{
    txnStatisticList: TxnStatistic[];
    showBalance?: boolean;
    onTxnInfoClick?: (txnInfo: TxnInfoInterface) => void;
  }>(),
  {}
);
</script>
