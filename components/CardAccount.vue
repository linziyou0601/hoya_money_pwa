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
      <div class="col mx-1">
        <SlidableFontRow
          class="mb-1"
          :text-style="'text-content fs-h5 lh-4 fw-700 cursor-pointer'"
          :content="account.name"
        />
        <SlidableFontRow
          v-if="account.comment"
          :text-style="'text-gray fs-h7 lh-6 cursor-pointer'"
          :content="account.comment"
        />
      </div>
      <div class="col mx-2 text-end">
        <SlidableFontRow
          :text-style="'text-primary text-end df-h5 lh-5 fw-700'"
          :content="account.getCurrencyWithTotalAmount(selectedDate)"
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Account from "~/models/account";

const props = withDefaults(
  defineProps<{
    account: Account;
    selectedDate?: Date;
  }>(),
  {}
);
</script>