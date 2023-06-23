<template>
  <div
    id="txn-detail-info-area"
    class="row flex-nowrap p-0 mx-0 justify-content-center align-items-center"
  >
    <!-- --------- TxnHeader Info --------- -->
    <div
      v-if="txnHeader.txnDetails.length > 1"
      id="txn-header-col"
      class="col-auto"
    >
      <div
        class="icon-wrapper d-flex align-items-center justify-content-center"
        @click="onTouchTxnHeader"
      >
        <!-- 圖示 -->
        <ColorableIcon
          class="cursor-pointer"
          :iconPath="txnHeader.iconPath ?? 'assets/touch.png'"
          :backgroundColor="txnHeader?.iconColor"
          :size="'50px'"
        />
      </div>
      <!-- 類別名稱 -->
      <div class="col-12 pt-1">
        <SlidableFontRow
          :text-style="'fs-h7 lh-7 fw-500 text-content text-center'"
          :content="txnHeader.name || t('title.record.no_category')"
        />
      </div>
      <!-- 金額 -->
      <div class="col-12 pt-1">
        <SlidableFontRow
          :text-style="`fs-h7 lh-7 fw-700 text-center ${Utils.getAmountColorByAmount(
            txnHeader.getTotalBalance()
          )}`"
          :content="txnHeader.getCurrencyWithAmount()"
        />
      </div>
    </div>

    <!-- --------- TxnDetails Info --------- -->
    <div id="txn-detail-col" class="col p-0 m-0 overflow-hidden">
      <div
        v-if="
          txnHeader.txnDetails.length > 1 ||
          txnHeader.txnDetails[0].category !== null
        "
        class="txn-detail-grid-container"
      >
        <div
          v-for="(item, index) in [
            ...txnHeader.txnDetails,
            placeholderTxnDetail,
          ]"
          :key="index"
        >
          <!-- 圖示 -->
          <div
            class="icon-wrapper d-flex align-items-center justify-content-center"
            :style="{
              'background-color':
                index === txnDetailIndex
                  ? `${item.category?.iconColor ?? '#5E5E5E'}7F`
                  : 'transparent',
            }"
          >
            <div
              v-if="txnHeader.txnDetails.length > 1 && item.id !== 'new'"
              class="removable"
              @click="() => onRemoveTxnDetail(index)"
            >
              <client-only>
                <font-awesome-icon :icon="['fas', 'times']" />
              </client-only>
            </div>
            <ColorableIconFont
              v-if="item.id === 'new'"
              class="cursor-pointer"
              :icon="['fas', 'plus']"
              :size="'50px'"
              @click="() => onTouchTxnDetail(index)"
            />
            <ColorableIconFont
              v-else-if="item.category === null"
              class="cursor-pointer"
              :icon="['fas', 'shapes']"
              :size="'50px'"
              @click="() => onTouchTxnDetail(index)"
            />
            <ColorableIcon
              v-else
              class="cursor-pointer"
              :iconPath="item.category?.iconPath ?? 'assets/touch.png'"
              :backgroundColor="item.category?.iconColor"
              :size="'50px'"
              @click="() => onTouchTxnDetail(index)"
            />
          </div>
          <!-- 類別名稱 -->
          <div class="col-12 pt-1">
            <SlidableFontRow
              v-if="item.id !== 'new'"
              :text-style="'fs-h7 lh-7 fw-500 text-content text-center'"
              :content="item.category?.name ?? t('title.record.no_category')"
            />
          </div>
          <!-- 金額 -->
          <div class="col-12 pt-1">
            <SlidableFontRow
              v-if="item.id !== 'new'"
              :text-style="`fs-h7 lh-7 fw-700 text-center ${Utils.getAmountColorByGroup(
                item.category?.group ?? '轉移'
              )}`"
              :content="item.getCurrencyWithAmount()"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import TxnHeader from "~/models/txn_header";
import TxnDetail from "~/models/txn_detail";

const props = withDefaults(
  defineProps<{
    txnHeader: TxnHeader;
    txnDetailIndex: number;
    onTouchTxnDetail: (index: number) => void;
    onRemoveTxnDetail: (index: number) => void;
    onTouchTxnHeader: () => void;
  }>(),
  {}
);

const placeholderTxnDetail = new TxnDetail().putId("new");
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    #txn-detail-info-area {
      border-radius: 1.25rem;
      background-color: rgba(map-get($colors, card-bg), 0.4) !important;
    }
    #txn-header-col {
      width: 80px;
      height: calc(90px + 1.5rem);
      padding: 0.75rem 0.5rem;
      border-right: 1px
        solid
        rgba(map-get($colors, fg-primary), 0.1) !important;
    }
    #txn-detail-col {
      .txn-detail-grid-container {
        display: grid;
        grid-template-rows: repeat(1, 90px); /* Two rows each sized at 50px */
        grid-auto-columns: 65px; /* Fixed column width at 70px */
        grid-auto-flow: column; /* Place items in a column layout */
        overflow-x: auto; /* Enable horizontal scrolling */
        grid-gap: 10px 0;
        padding: 0.75rem 0.5rem;

        &::-webkit-scrollbar {
          @media screen and (max-width: 768px) {
            display: none;
          }
        }
      }
    }

    .icon-wrapper {
      position: relative;
      width: 55px;
      height: 55px;
      border-radius: 50%;
      margin: 0 auto;

      & .removable {
        position: absolute;
        top: 0;
        left: 0;
        display: flex;
        justify-content: center;
        align-items: center;
        width: 15px;
        height: 15px;
        font-size: 10px;
        border-radius: 50%;
        background-color: rgba(map-get($colors, fg-primary), 0.5);
        color: rgba(map-get($colors, bg-primary), 0.8);
        cursor: pointer;
      }
    }
  }
}
</style>
