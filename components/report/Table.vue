<template>
  <!-- ---------------------------------------- 表格名稱 ---------------------------------------- -->
  <div
    class="row justify-content-center align-items-center fs-5 fw-700 p-0 mx-0 mb-2"
  >
    <!-- -------------------- 左側工具列表 -------------------- -->
    <div class="col p-0 ms-3 me-0">
      <span
        v-if="collapse"
        class="me-2 cursor-pointer"
        @click="() => collapse?.()"
      >
        <client-only>
          <font-awesome-icon :icon="['far', 'square-minus']" />
        </client-only>
      </span>
      <span v-if="expand" class="me-3 cursor-pointer" @click="() => expand?.()">
        <client-only>
          <font-awesome-icon :icon="['far', 'square-plus']" />
        </client-only>
      </span>
      <span
        v-if="previousPeriod"
        class="me-2 cursor-pointer"
        @click="() => previousPeriod?.()"
      >
        <client-only>
          <font-awesome-icon :icon="['fas', 'square-caret-left']" />
        </client-only>
      </span>
      <span
        v-if="nextPeriod"
        class="me-2 cursor-pointer"
        @click="() => nextPeriod?.()"
      >
        <client-only>
          <font-awesome-icon :icon="['fas', 'square-caret-right']" />
        </client-only>
      </span>
    </div>
    <!-- -------------------- 中央工具列表 -------------------- -->
    <div class="col-auto p-0 m-0">
      <span class="text-content cursor-pointer" @click="() => titleClick?.()">
        {{ reportData.rowTitleHierarchy.name }}
      </span>
    </div>
    <!-- -------------------- 右側工具列表 -------------------- -->
    <div class="col p-0 ms-0 me-3 text-end">
      <span
        v-if="editClick"
        class="ms-3 cursor-pointer"
        @click="() => editClick?.()"
      >
        <client-only>
          <font-awesome-icon :icon="['fas', 'edit']" />
        </client-only>
      </span>
      <span
        v-if="copyClick"
        class="ms-3 cursor-pointer"
        @click="() => copyClick?.()"
      >
        <client-only>
          <font-awesome-icon :icon="['fas', 'copy']" />
        </client-only>
      </span>
    </div>
  </div>

  <!-- ---------------------------------------- 表格 ---------------------------------------- -->
  <div class="report-table-container">
    <div class="report-table">
      <!-- -------------------- 表格列標題 -------------------- -->
      <div class="report-table-left-column">
        <div ref="leftColumnContainerEl" class="report-table-content-container">
          <div class="report-table-content-slidable">
            <div class="report-table-content-column">
              <!-- ---------- 列標題上方的標題 ---------- -->
              <div class="cell-header">
                <span>{{ reportData.title }}</span>
              </div>

              <!-- ---------- 列標題內容 ---------- -->
              <div class="d-flex flex-column">
                <ReportTitleTree
                  :item="reportData.rowTitleHierarchy"
                  :max-depth="reportData.showDepth"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- -------------------- 表格內容 -------------------- -->
      <div class="report-table-right-column">
        <div ref="rightColumnContainerEl" class="report-table-content-container">
          <div class="report-table-content-slidable">
            <div
              v-for="(groupData, groupIndex) in reportData.tableData"
              :key="groupIndex"
              class="report-table-content-column"
            >
              <!-- ---------- 表格內容上方的標題 ---------- -->
              <div class="cell-header">
                <span>{{ reportData.labels[groupIndex] }}</span>
              </div>

              <!-- ---------- 表格內容 ---------- -->
              <div
                v-for="(item, rowIndex) in groupData"
                :key="rowIndex"
                class="cell-content"
                :class="`${item.cellType} ${item.cellColor}`"
              >
                <span>{{ Utils.thousandTextFilter(item.amount) }}</span>
              </div>
            </div>
          </div>
        </div>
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

// 當左右兩邊的滾動條同時滾動時，讓左右兩邊的滾動條同步
const leftColumnContainerEl = ref<HTMLElement | null>(null);
const rightColumnContainerEl = ref<HTMLElement | null>(null);
onMounted(() => {
  const leftContainerEl = leftColumnContainerEl.value;
  const rightContainerEl = rightColumnContainerEl.value;
  if (leftContainerEl && rightContainerEl) {
    leftContainerEl.addEventListener("scroll", () => {
      rightContainerEl.scrollTop = leftContainerEl.scrollTop;
    });
    rightContainerEl.addEventListener("scroll", () => {
      leftContainerEl.scrollTop = rightContainerEl.scrollTop;
    });
  }
})

// 計算表格高度
const tableHeightString = computed(() => {
  return `min(calc(100dvh - 150px), ${
    (props.reportData.tableData[0].length + 1) * 2.5
  }rem)`;
});
</script>


<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .report-table-container {
      height: v-bind("tableHeightString");
      display: flex;
      flex-direction: column;

      .report-table {
        height: 100%;
        display: flex;
        overflow: auto;
        border-radius: 1rem;

        .report-table-left-column {
          display: flex;
          flex-direction: column;
        }

        .report-table-right-column {
          width: 0;
          display: flex;
          flex-direction: column;
          flex: 1;
        }

        .report-table-content-container {
          width: 100%;
          overflow: auto;

          &::-webkit-scrollbar {
            display: none;
          }

          .report-table-content-slidable {
            display: flex;

            .report-table-content-column {
              display: flex;
              flex-direction: column;
              flex: auto;
            }
          }
        }

        .cell-header {
          height: 2.5rem;
          width: 100%;
          position: sticky !important;
          top: 0;
          display: flex;
          justify-content: center;
          align-items: center;
          font-weight: 500;
          color: map-get($colors, fg-secondary) !important;
          border: solid 0.5px rgba(map-get($colors, bg-tertiary), 30%);
          background-color: map-get($colors, bg-tertiary) !important;
        }

        :deep(.cell-content) {
          height: 2.5rem;
          width: 100%;
          padding: 0.5rem 0.5rem;
          display: flex;
          justify-content: center;
          text-align: center;
          word-break: keep-all;
          white-space: nowrap;
          border: solid 0.5px rgba(map-get($colors, bg-tertiary), 30%);
          overflow-x: auto;
          overflow-y: hidden;

          &::-webkit-scrollbar {
            display: none;
          }

          &.name-cell {
            font-weight: 500;

            @each $color in ("green", "red", "blue", "yellow") {
              &.#{$color} {
                color: map-get($colors, table-#{$color}-fg-name);
                background-color: map-get($colors, table-#{$color}-bg-name);
              }
            }
          }
          &.amount-cell {
            @each $color in ("green", "red", "blue", "yellow") {
              &.#{$color} {
                color: map-get($colors, table-#{$color}-fg-amount);
                background-color: map-get($colors, table-#{$color}-bg-amount);
              }
            }
          }
          &.total-cell {
            font-weight: 500;

            @each $color in ("green", "red", "blue", "yellow") {
              &.#{$color} {
                color: map-get($colors, table-#{$color}-fg-total);
                background-color: map-get($colors, table-#{$color}-bg-total);
              }
            }
          }
        }
      }
    }
  }
}
</style>
