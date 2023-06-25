<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content modal-seperate-content">
        <!---------------------- TxnHeader Info Body ---------------------->
        <div class="modal-body modal-seperate-body bg-primary mb-3">
          <!-- Header Bar -->
          <div class="row p-0 m-0">
            <!-- left toolbar -->
            <div class="col p-0 mx-0 my-1 text-start">
              <div class="d-inline fs-h5 ms-2 me-2">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'arrow-left']"
                    @click="onClose"
                  />
                </client-only>
              </div>
            </div>

            <!-- Avatar Icon -->
            <div class="col-auto p-0 m-0">
              <div class="txn-icon-style">
                <div class="position-relative">
                  <ColorableIcon
                    class="cursor-pointer"
                    :iconPath="txnHeader.iconPath"
                    :backgroundColor="txnHeader.iconColor"
                    :size="'80px'"
                  />
                </div>
              </div>
            </div>

            <!-- right toolbar -->
            <div class="col p-0 mx-0 my-1 text-end">
              <div class="d-inline fs-h5 ms-2 me-2">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'pen-to-square']"
                    @click="onEdit"
                  />
                </client-only>
              </div>
            </div>
          </div>

          <!-- Category -->
          <div class="row p-0 mx-0 mb-2">
            <h5 class="modal-title text-content text-center fw-700 fs-h4">
              {{ txnHeader.getFullCategoryOrNameText(t) }}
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
                {{ txnHeader.settlementCurrency }}
              </div>
            </div>
            <div class="col-auto px-1">
              <DynamicFontDiv
                class="df-h2 lh-2 fw-900"
                :class="txnHeader.getAmountColor()"
              >
                {{
                  Utils.metricPrefixFilter(txnHeader.getTotalAmountAbs())
                }}
              </DynamicFontDiv>
            </div>
          </div>

          <!-- Infomation -->
          <div class="row p-0 m-0 list-view">
            <div class="col-12 p-0 m-0">
              <!-- Date & Time -->
              <div class="row p-0 m-0">
                <!-- Date -->
                <div class="col-6 p-0 m-0">
                  <div class="info-block">
                    <div class="title">
                      {{ t("title.record.info_view.date") }}
                    </div>
                    <div class="content">
                      {{ Utils.yyyyMMddTextFilter(txnHeader.datetime) }}
                    </div>
                  </div>
                </div>
                <!-- Time -->
                <div class="col-6 p-0 m-0">
                  <div class="info-block">
                    <div class="title">
                      {{ t("title.record.info_view.time") }}
                    </div>
                    <div class="content">
                      {{ Utils.HHmmssTextFilter(txnHeader.datetime) }}
                    </div>
                  </div>
                </div>
              </div>

              <!-- Project & Periodic -->
              <div class="row p-0 m-0">
                <!-- Project -->
                <div class="col-6 p-0 m-0">
                  <div class="info-block">
                    <div class="title">
                      {{ t("title.record.info_view.project") }}
                    </div>
                    <div class="content">
                      {{ projectName }}
                    </div>
                  </div>
                </div>
                <!-- Periodic -->
                <div class="col-6 p-0 m-0">
                  <div class="info-block">
                    <div class="title">
                      {{ t("title.record.info_view.periodic") }}
                    </div>
                    <div class="content">
                      {{ periodicText }}
                    </div>
                  </div>
                </div>
              </div>

              <!-- Account -->
              <div class="row p-0 m-0">
                <!-- Account -->
                <div class="col-12 p-0 m-0">
                  <div class="info-block">
                    <div class="title">
                      {{ t("title.record.info_view.account") }}
                    </div>
                    <div class="content">
                      {{ accountName }}
                    </div>
                  </div>
                </div>
              </div>

              <!-- Comment -->
              <div class="row p-0 m-0">
                <!-- Comment -->
                <div class="col-12 p-0 m-0">
                  <div class="info-block">
                    <div class="title">
                      {{ t("title.record.info_view.comment") }}
                    </div>
                    <div class="content">
                      {{ txnHeader.comment === "" ? "　" : txnHeader.comment }}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!---------------------- TxnDetails Info Body ---------------------->
        <div
          v-if="txnHeader.txnDetails.length > 1"
          class="modal-body px-3 py-2 m-0 modal-seperate-body bg-primary"
        >
          <!-- TxnDetails -->
          <div class="row p-0 m-0">
            <div class="col p-0 m-0">
              <CardTxn
                v-for="(txnDetail, index) in txnHeader.txnDetails"
                :key="index"
                :txn-info-interface="txnDetail"
                class="my-2"
                @touchend.stop="() => {}"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="modal-backdrop fade show"></div>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import TxnHeader from "~/models/txn_header";

const props = withDefaults(
  defineProps<{
    txnHeader: TxnHeader;
    onClose: () => void;
    onEdit: () => void;
  }>(),
  {}
);

const projectName = computed(() => {
  if (props.txnHeader.getProjectNameList().length > 1) {
    return t("title.record.info_view.multiple_projects", {
      count: props.txnHeader.getProjectNameList().length,
    });
  } else {
    return props.txnHeader.getProjectNameList()[0];
  }
});

const periodicText = computed(() => {
  return (
    props.txnHeader.periodic?.getText(t) ?? t("title.record.periodic.text_once")
  );
});

const accountName = computed(() => {
  if (
    props.txnHeader.txnDetails.length === 1 &&
    props.txnHeader.txnDetails[0].outAccount !== null &&
    props.txnHeader.txnDetails[0].inAccount !== null
  ) {
    return (
      props.txnHeader.txnDetails[0].outAccount?.name +
      "\n→ " +
      props.txnHeader.txnDetails[0].inAccount?.name
    );
  } else if (props.txnHeader.getAccountNameList().length > 1) {
    return t("title.record.info_view.multiple_accounts", {
      count: props.txnHeader.getAccountNameList().length,
    });
  } else {
    return props.txnHeader.getAccountNameList()[0];
  }
});
</script>
    
<style lang="scss" scoped>
.list-view {
  max-height: 300px;
  overflow-y: auto;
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
      box-shadow: 0 0.5rem 1rem #00000026;
    }

    .txn-icon-style {
      margin: -3rem auto 0.5rem auto;

      :deep #colorable-icon {
        border: 3px solid map-get($colors, dialog-icon-fg) !important;
      }
    }

    .info-block {
      padding: 0.5rem 0.75rem;
      margin: 0.25rem;
      border-radius: 0.75rem;
      background-color: map-get($colors, card-bg) !important;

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
  