<template>
  <div class="row flex-nowrap p-0 m-0 justify-content-center align-items-center">
    <div class="col-auto p-0 my-0 ms-0 me-1">
      <div
        class="direction"
        :class="inOutType === 'in' ? 'bg-transp-amount-green' : 'bg-transp-amount-red'"
      >
        <client-only>
          <font-awesome-icon
            :icon="['fas', inOutType === 'out' ? 'arrow-left' : 'arrow-right']"
          />
        </client-only>
      </div>
    </div>

    <div class="col-auto p-0 my-0 mx-2">
      <!-- 圖示 -->
      <ColorableIcon
        v-if="account !== null"
        class="cursor-pointer"
        :iconPath="account.iconPath"
        :backgroundColor="account.iconColor"
        :size="'70px'"
        @click="showChooseAccountModal = true"
      />
      <ColorableIconFont
        v-else
        class="cursor-pointer"
        :icon="['fas', 'building-columns']"
        :size="'70px'"
        :font-size="'1.5rem'"
        @click="showChooseAccountModal = true"
      />
    </div>

    <div class="col p-0 my-0 ms-1 me-0">
      <!-- Input - Name -->
      <InputWithTagRow class="my-2">
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="account?.name ?? '　'"
          @click="showChooseAccountModal = true"
        />
      </InputWithTagRow>

      <!-- Input - ExRate -->
      <InputWithTagRow
        v-if="account !== null && fromCurrency !== account?.currency"
        class="my-2"
        :tag="`${fromCurrency} to ${account?.currency ?? 'TWD'}`"
        :tag-style="inOutType === 'in' ? 'bg-transp-amount-green' : 'bg-transp-amount-red'"
      >
        <SlidableFontRow
          :text-style="'cursor-pointer'"
          :content="`${exRate}`"
          @click="onExRateClicked"
        />
      </InputWithTagRow>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ModelModal - Proejct -->
    <ChoiceAccountModal
      v-if="showChooseAccountModal"
      :selected-date="selectedDate"
      :on-item-selected="onAccountSelected"
      :on-close-modal="() => (showChooseAccountModal = false)"
    />
  </div>
</template>

<script lang="ts" setup>
import Account from "~/models/account";

const props = withDefaults(
  defineProps<{
    selectedDate?: Date;
    inOutType: "in" | "out";
    account: Account | null;
    fromCurrency: string;
    exRate: number;
    onAccountSelected: (account: Account) => void;
    onExRateClicked: () => void;
  }>(),
  {}
);

const showChooseAccountModal = ref(false);
const onAccountSelected = (account: Account) => {
  showChooseAccountModal.value = false;
  props.onAccountSelected(account);
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .direction {
      display: flex;
      justify-content: center;
      align-items: center;
      width: 2rem;
      height: 2rem;
      font-size: 1rem;
      border-radius: 50%;
      color: map-get($colors, fg-content) !important;
    }
  }
}
</style>
