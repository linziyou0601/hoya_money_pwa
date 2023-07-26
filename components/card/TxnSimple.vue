<template>
  <div class="card-layout">
    <div class="card-slot-layout">
      <div class="col p-0 mx-2">
        <SlidableFontRow
          :text-style="'text-content fs-h5 lh-3 fw-700 cursor-pointer'"
          :content="Utils.yyyyMMddTextFilter(txnHeader.datetime)"
        />
      </div>
      <div class="col p-0 mx-2">
        <SlidableFontRow
          :text-style="`text-end df-h5 lh-3 fw-700 ${txnHeader.getAmountColor()}`"
          :content="txnHeader.getCurrencyWithAmount()"
        />
      </div>
    </div>
  </div>
</template>
  
<script lang="ts" setup>
import Utils from "~/models/utils";

import TxnHeader from "~/models/db/eo/txn_header";

const props = withDefaults(
  defineProps<{
    txnHeader: TxnHeader;
  }>(),
  {}
);
</script>
