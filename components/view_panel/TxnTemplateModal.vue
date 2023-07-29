<template>
  <div
    class="modal fade show"
    :class="topModal ? 'topModal' : ''"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modal-seperate-content">
        <!---------------------- Txn Info Body ---------------------->
        <div
          class="modal-body modal-seperate-body bg-primary frosted-glass alpha-75 mb-3"
        >
          <!-- Header Bar -->
          <div class="row p-0 m-0">
            <!-- left toolbar -->
            <div class="col p-0 mx-0 my-1 text-start">
              <div class="d-inline fs-h5 ms-2 me-2 cursor-pointer" @click="onClose">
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
                    :iconPath="iconPath"
                    :backgroundColor="iconColor"
                    :size="'80px'"
                  />
                </div>
              </div>
            </div>

            <!-- right toolbar -->
            <div class="col p-0 mx-0 my-1 text-end">
              <div v-if="onDelete" class="d-inline fs-h5 ms-2 me-2 cursor-pointer" @click="onDelete">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'trash-alt']" />
                </client-only>
              </div>
              <div v-if="onEdit" class="d-inline fs-h5 ms-2 me-2 cursor-pointer" @click="onEdit">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'pen-to-square']" />
                </client-only>
              </div>
              <div v-if="onCopy" class="d-inline fs-h5 ms-2 me-2 cursor-pointer" @click="onCopy">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'copy']" />
                </client-only>
              </div>
            </div>
          </div>

          <!-- Title -->
          <div class="row p-0 mx-0 mb-2">
            <h5 class="modal-title text-content text-center fw-700 fs-h4">
              {{ title }}
            </h5>
          </div>

          <!-- Balance -->
          <div
            class="row flex-nowrap mx-0 mb-3 align-items-center justify-content-center"
          >
            <div class="col-auto px-1">
              <div class="text-content fs-h7 lh-5 fw-500">
                {{ t("title.record.info_view.amount") }}
              </div>
              <div class="text-content fs-h5 lh-5 fw-700 cursor-pointer">
                {{ currency }}
              </div>
            </div>
            <div class="col-auto px-1">
              <DynamicFontDiv class="df-h2 lh-2 fw-900" :class="amountColor">
                {{ metricAmountAbs }}
              </DynamicFontDiv>
            </div>
          </div>

          <div class="row p-0 m-0 list-view">
            <!-- Infomation -->
            <div v-if="infomationBlockList" class="col-12 p-0 m-0">
              <!-- Rows -->
              <div
                v-for="(block, indexBlock) in infomationBlockList"
                :key="indexBlock"
                class="row p-0 m-0"
              >
                <!-- Cols -->
                <div
                  v-for="(info, indexInfo) in block"
                  :key="indexInfo"
                  class="col p-0 m-0"
                >
                  <div class="info-block bg-secondary frosted-glass alpha-50">
                    <div class="title">
                      {{ info.title }}
                    </div>
                    <div class="content">
                      {{ info.content }}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- TxnHeaderSimple -->
            <div
              v-if="txnHeaderOrderByDatetimeDesc?.length > 0"
              class="col-12 p-0 m-0"
            >
              <DynamicScroller
                :items="txnHeaderOrderByDatetimeDesc"
                :min-item-size="54"
                page-mode
                class="scroller"
              >
                <template v-slot="{ item, index, active }">
                  <DynamicScrollerItem
                    :item="item"
                    :active="active"
                    :size-dependencies="[item.id]"
                    :data-index="index"
                  >
                    <div class="row p-0 m-0">
                      <div class="col-12 p-0 m-0">
                        <CardTxnSimple
                          :key="index"
                          :txn-header="item"
                          class="mb-2 cursor-pointer frosted-glass alpha-50"
                          @click="() => onTxnHeaderClick?.(item)"
                          @touchend.stop="() => {}"
                        />
                      </div>
                    </div>
                  </DynamicScrollerItem>
                </template>
              </DynamicScroller>
            </div>
          </div>

          <!-- Actions Button -->
          <div
            v-if="actions && actions?.length > 0"
            class="row p-0 m-0 flex-nowrap mt-2"
          >
            <div
              v-for="(action, index) in actions"
              :key="index"
              class="col btn fw-700"
              :class="action.style"
              @click="action.onClick"
            >
              {{ action.text }}
            </div>
          </div>
        </div>

        <!---------------------- TxnDetails Info Body ---------------------->
        <div
          v-if="txnDetails && txnDetails?.length > 1"
          class="modal-body px-3 py-2 m-0 modal-seperate-body bg-primary frosted-glass alpha-75"
        >
          <!-- TxnDetails -->
          <div class="row p-0 m-0">
            <div class="col p-0 m-0">
              <CardTxn
                v-for="(txnDetail, index) in txnDetails"
                :key="index"
                :txn-info-interface="txnDetail"
                class="my-2 frosted-glass alpha-50"
                @touchend.stop="() => {}"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div
    class="modal-backdrop fade show"
    :class="topModal ? 'topModal' : ''"
  ></div>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { DynamicScroller, DynamicScrollerItem } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import ActionItem from "~/models/action_item";
import TxnHeader from "~/models/db/eo/txn_header";
import TxnDetail from "~/models/db/eo/txn_detail";

const props = withDefaults(
  defineProps<{
    topModal?: boolean;
    iconPath: string;
    iconColor: string;
    title: string;
    currency: string;
    amountColor: string;
    metricAmountAbs: string;
    infomationBlockList?: { [key: string]: string }[][];
    txnHeaders?: TxnHeader[];
    txnDetails?: TxnDetail[];
    onClose: () => void;
    onDelete?: () => void;
    onEdit?: () => void;
    onCopy?: () => void;
    onTxnHeaderClick?: (txnHeader: TxnHeader) => void;
    actions?: ActionItem[];
  }>(),
  {}
);

const txnHeaderOrderByDatetimeDesc: ComputedRef<TxnHeader[]> = computed(() => {
  return (
    props.txnHeaders?.sort((a, b) =>
      Utils.isAfter(a.datetime, b.datetime) ? -1 : 1
    ) ?? []
  );
});
</script>
    
<style lang="scss" scoped>
.list-view {
  max-height: 320px;
  overflow-y: auto;
}

.topModal {
  &.modal {
    z-index: 99999989;
  }
  &.modal-backdrop {
    z-index: 99999988;
  }
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .modal-seperate-content {
      padding: 3rem 0;
      margin: 0 1rem;
      background-color: transparent !important;
    }

    .modal-seperate-body {
      border: none;
      border-radius: 1.5rem;
    }

    .txn-icon-style {
      margin: -3rem auto 0.5rem auto;

      :deep(#colorable-icon) {
        border: 3px solid map-get($colors, dialog-icon-fg) !important;
      }
    }

    .info-block {
      padding: 0.75rem 0.75rem 0.75rem 0.75rem;
      margin: 0.25rem;
      border-radius: 0.75rem;

      .title {
        font-size: 0.75rem;
        font-weight: 500;
        color: map-get($colors, dialog-info-title-fg);
        word-break: keep-all;
        white-space: nowrap;
        overflow-x: hidden;
      }

      .content {
        font-size: 1rem;
        font-weight: 700;
        color: map-get($colors, dialog-info-content-fg);
        white-space: pre-wrap;
        overflow-x: hidden;
      }
    }
  }
}
</style>
  