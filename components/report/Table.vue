<template>
  <!-- ---------------------------------------- 表格名稱 ---------------------------------------- -->
  <div
    class="row justify-content-center align-items-center fs-5 fw-700 p-0 mx-0 mb-2"
  >
    <!-- -------------------- 左側工具列表 -------------------- -->
    <div class="col p-0 ms-3 me-0">
      <span v-if="collapse" class="me-2 cursor-pointer" @click="() => collapse?.()">
        <client-only>
          <font-awesome-icon :icon="['far', 'square-minus']" />
        </client-only>
      </span>
      <span v-if="expand" class="me-3 cursor-pointer" @click="() => expand?.()">
        <client-only>
          <font-awesome-icon :icon="['far', 'square-plus']" />
        </client-only>
      </span>
      <span v-if="previousPeriod" class="me-2 cursor-pointer" @click="() => previousPeriod?.()">
        <client-only>
          <font-awesome-icon :icon="['fas', 'square-caret-left']" />
        </client-only>
      </span>
      <span v-if="nextPeriod" class="me-2 cursor-pointer" @click="() => nextPeriod?.()">
        <client-only>
          <font-awesome-icon :icon="['fas', 'square-caret-right']" />
        </client-only>
      </span>
    </div>
    <!-- -------------------- 中央工具列表 -------------------- -->
    <div class="col-auto p-0 m-0">
      <span class="cursor-pointer" @click="() => titleClick?.()">
        {{ reportData.rowTitleHierarchy.name }}
      </span>
    </div>
    <!-- -------------------- 右側工具列表 -------------------- -->
    <div class="col p-0 ms-0 me-3 text-end">
      <span v-if="editClick" class="ms-3 cursor-pointer" @click="() => editClick?.()">
        <client-only>
          <font-awesome-icon :icon="['fas', 'edit']"/>
        </client-only>
      </span>
      <span v-if="copyClick" class="ms-3 cursor-pointer" @click="() => copyClick?.()">
        <client-only>
          <font-awesome-icon :icon="['fas', 'copy']"/>
        </client-only>
      </span>
    </div>
  </div>
  <!-- ---------------------------------------- 表格 ---------------------------------------- -->
  <div class="report-table-container">
    <div class="report-table-wrapper">
      <div class="report-table">
        <template
          v-for="(groupData, groupIndex) in reportData.data"
          :key="groupIndex"
        >
          <!-- -------------------- 表格列標題 -------------------- -->
          <div v-if="groupIndex === 0" class="row-title-column">
            <!-- ---------- 列標題上方的標題 ---------- -->
            <div class="cell-header-wrapper">
              <div class="cell-header">
                <span>{{ reportData.title }}</span>
              </div>
            </div>

            <!-- ---------- 列標題內容 ---------- -->
            <table class="d-flex">
              <ReportTitleTree
                class="sticky-left"
                :item="reportData.rowTitleHierarchy"
                :max-depth="reportData.showDepth"
              />
            </table>
          </div>

          <!-- -------------------- 表格內容 -------------------- -->
          <div class="row-content-column">
            <!-- ---------- 表格內容上方的標題 ---------- -->
            <div class="cell-header-wrapper">
              <div class="cell-header">
                <span>{{ reportData.labels[groupIndex] }}</span>
              </div>
            </div>

            <!-- ---------- 表格內容 ---------- -->
            <div
              v-for="(item, rowIndex) in groupData"
              :key="rowIndex"
              class="d-flex"
            >
              <div
                class="cell-content"
                :class="`${item.cellType} ${item.cellColor}`"
              >
                <span>{{ Utils.thousandTextFilter(item.amount) }}</span>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";
import ReportData from "~/models/db/report_data";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    reportData: ReportData;
    previousPeriod?: () => void;
    nextPeriod?: () => void;
    collapse?: () => void;
    expand?: () => void;
    titleClick?: () => void;
    editClick?: () => void;
    copyClick?: () => void;
  }>(),
  {}
);

const tableHeightString = computed(() => {
  return `min(calc(100% - 80px), ${(props.reportData.data[0].length + 1) * 2.62}rem)`;
});
</script>


<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .report-table-container {
      height: v-bind('tableHeightString');
      position: relative;
      overflow: auto;
      border-radius: 1rem;

      &::-webkit-scrollbar {
        display: none;
      }
      .report-table-wrapper {
        width: 100%;
        position: absolute;

        .report-table {
          display: flex;
          // overflow: auto;

          .row-title-column {
            display: flex;
            flex-direction: column;
            position: sticky !important;
            left: 0;
            z-index: 1;

            @media screen and (max-width: 768px) {
              position: unset;
              left: unset;
              z-index: unset;
            }
          }

          .row-content-column {
            flex: auto;
            display: flex;
            flex-direction: column;
          }

          .cell-header-wrapper {
            height: 2.5rem;
            position: sticky;
            display: flex;
            top: 0;

            .cell-header {
              width: 100%;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              border: solid 0.5px rgba(map-get($colors, bg-tertiary), 30%);
              font-weight: 500;
              color: map-get($colors, fg-secondary) !important;
              background-color: map-get($colors, bg-tertiary) !important;
            }
          }

          :deep(.cell-content) {
            height: 100%;
            width: 100%;
            padding: 0.5rem 0.5rem;
            display: flex;
            flex-direction: column;
            justify-content: center;
            text-align: center;
            border: solid 0.5px rgba(map-get($colors, bg-tertiary), 30%);
            word-break: keep-all;
            white-space: nowrap;
            overflow-x: auto;
            overflow-y: hidden;

            &::-webkit-scrollbar {
              display: none;
            }

            &.name-cell {
              font-weight: 500;
              &.green {
                color: map-get($colors, table-green-fg-name);
                background-color: map-get($colors, table-green-bg-name);
              }
              &.red {
                color: map-get($colors, table-red-fg-name);
                background-color: map-get($colors, table-red-bg-name);
              }
              &.blue {
                color: map-get($colors, table-blue-fg-name);
                background-color: map-get($colors, table-blue-bg-name);
              }
            }
            &.amount-cell {
              &.green {
                color: map-get($colors, table-green-fg-amount);
                background-color: map-get($colors, table-green-bg-amount);
              }
              &.red {
                color: map-get($colors, table-red-fg-amount);
                background-color: map-get($colors, table-red-bg-amount);
              }
              &.blue {
                color: map-get($colors, table-blue-fg-amount);
                background-color: map-get($colors, table-blue-bg-amount);
              }
            }
            &.total-cell {
              font-weight: 500;
              &.green {
                color: map-get($colors, table-green-fg-total);
                background-color: map-get($colors, table-green-bg-total);
              }
              &.red {
                color: map-get($colors, table-red-fg-total);
                background-color: map-get($colors, table-red-bg-total);
              }
              &.blue {
                color: map-get($colors, table-blue-fg-total);
                background-color: map-get($colors, table-blue-bg-total);
              }
            }
            &.net-total-cell {
              font-weight: 500;
              color: map-get($colors, table-fg-net-total);
              background-color: map-get($colors, table-bg-net-total);
            }
          }
        }
      }
    }
  }
}
</style>
