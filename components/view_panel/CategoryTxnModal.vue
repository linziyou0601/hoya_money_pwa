<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <!---------------------- Txn Info Body ---------------------->
        <div class="modal-body bg-primary frosted-glass alpha-75 mb-3">
          <!-- Header Bar -->
          <div class="row p-0 m-0">
            <!-- left toolbar -->
            <div class="col p-0 mx-0 my-1 text-start">
              <div
                class="d-inline fs-h5 ms-2 me-2 cursor-pointer"
                @click="onClose"
              >
                <client-only>
                  <font-awesome-icon :icon="['fas', 'arrow-left']" />
                </client-only>
              </div>
            </div>

            <!-- Avatar Icon -->
            <div class="col-auto p-0 m-0">
              <div class="txn-icon-style">
                <div class="position-relative">
                  <ColorableIcon
                    class="cursor-pointer"
                    :iconPath="category.iconPath"
                    :backgroundColor="category.iconColor"
                    :size="'80px'"
                  />
                </div>
              </div>
            </div>

            <!-- right toolbar -->
            <div class="col p-0 mx-0 my-1 text-end"></div>
          </div>

          <!-- Title -->
          <div class="row p-0 mx-0 mb-2">
            <h5 class="modal-title text-content text-center fw-700 fs-h4">
              {{ category.name }}
            </h5>
          </div>

          <!-- TxnHeader -->
          <div class="row p-0 m-0 list-view">
            <TxnStatisticList
              :txn-statistic-list="txnStatisticList"
              :on-txn-info-click="
                (txnInfo) => onTxnHeaderClick?.(txnInfo.getTxnHeader())
              "
            />
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="modal-backdrop fade show"></div>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { DynamicScroller, DynamicScrollerItem } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

import { useI18n } from "vue-i18n";
const { locale } = useI18n();
const { useDb } = useStates();
const db = useDb();

import TxnStatistic from "~/models/db/txn_statistic";
import Category from "~/models/db/category";
import TxnHeader from "~/models/db/eo/txn_header";

const props = withDefaults(
  defineProps<{
    category: Category;
    filteredTxnHeaderList: TxnHeader[];
    onClose: () => void;
    onTxnHeaderClick?: (txnHeader: TxnHeader) => void;
  }>(),
  {}
);

const txnStatisticList: ComputedRef<TxnStatistic[]> = computed(() => {
  return props.category.getTxnStatisticList(
    locale.value,
    db.value.userDao.userData.currency,
    db.value.cachedDao.cacheRateMap,
    props.filteredTxnHeaderList
  );
});
</script>
    
<style lang="scss" scoped>
.list-view {
  max-height: 50dvh;
  overflow-y: auto;
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .modal-content {
      padding: 3rem 0;
      margin: 0 1rem;
      background-color: transparent !important;
    }

    .modal-body {
      border: none;
      border-radius: 1.5rem;
    }

    .txn-icon-style {
      margin: -3rem auto 0.5rem auto;

      :deep(#colorable-icon) {
        border: 3px solid map-get($colors, dialog-icon-fg) !important;
      }
    }
  }
}
</style>
  