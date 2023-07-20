<template>
  <div class="report-unit-card-wrapper" :class="currentReportUnit.colorType">
    <!-- 主卡片 -->
    <div
      class="report-unit-card"
      @click.stop="onClick"
    >
      <!-- 顯示卡片資訊 -->
      <div class="report-unit-card-info">
        <div class="amount-area">
          <div class="inner-slidable">{{ Utils.thousandTextFilter(currentReportUnit.amount) }}</div>
        </div>
        <div class="name-area">
          <div class="inner-slidable">{{ mainLabel }}</div>
        </div>
      </div>
      <!-- 顯示返回按鈕 -->
      <div
        v-if="reportUnitPositions.length === 0 && copyClick"
        class="report-unit-card-acton"
        @click.stop="copyClick"
      >
        <client-only>
          <font-awesome-icon :icon="['fas', 'copy']" />
        </client-only>
      </div>
      <!-- 顯示返回按鈕 -->
      <div
        v-if="reportUnitPositions.length > 0"
        class="report-unit-card-acton"
        @click.stop="clickBack"
      >
        <client-only>
          <font-awesome-icon :icon="['fas', 'chevron-up']" />
        </client-only>
      </div>
    </div>

    <!-- 子卡片 -->
    <div class="report-child-area">
      <div
        v-for="(child, index) in currentReportUnit.children"
        :key="index"
        class="report-child-card"
        :class="child.colorType"
        @click="clickChild(index)"
      >
        <div class="name-area">
          <div class="inner-slidable">{{ child.name }}</div>
        </div>
        <div class="amount-area">
          <div class="inner-slidable">{{ Utils.thousandTextFilter(child.amount) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";
import ReportGroupData from "~/models/db/report_group_data";

const props = withDefaults(
  defineProps<{
    reportUnit: ReportGroupData;
    reportUnitPositions: number[];
    labelTitle: string;
    label: string;
    editClick?: () => void;
    copyClick?: () => void;
  }>(),
  {}
);

// 目前的報表 / 父報表歷史路徑
const currentReportUnit = computed(() => {
  let result = props.reportUnit;
  props.reportUnitPositions.forEach((position) => {
    result = result.children[position];
  });
  return result;
});

const mainLabel = computed(() => {
  return `${currentReportUnit.value.name} - ${props.labelTitle}/${props.label}`;
});
const onClick = () => {
  if (props.reportUnitPositions.length === 0 && props.editClick) {
    props.editClick();
  }
};
const clickBack = () => {
  if (props.reportUnitPositions.length === 0) return;
  props.reportUnitPositions.pop();
};
const clickChild = (childIndex: number) => {
  props.reportUnitPositions.push(childIndex);
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    @each $color in (green, red, blue, yellow) {
      .#{$color} {
        &.report-unit-card-wrapper {
          padding: 0;
          border-radius: 1rem;
          background-color: rgba(
            map-get($colors, table-#{$color}-bg-name),
            30%
          );

          .report-unit-card {
            padding: 1.25rem;
            display: flex;
            align-items: center;
            border-radius: 1rem;
            background-color: map-get($colors, table-#{$color}-bg-name);
            border: solid 1px rgba(map-get($colors, table-#{$color}-fg-total), 50%);

            .report-unit-card-info {
              width: 0;
              display: flex;
              flex-direction: column;
              flex: 1;

              .amount-area {
                display: flex;
                font-size: 2rem;
                font-weight: bold;
                overflow-x: auto;

                &::-webkit-scrollbar {
                  display: none;
                }

                .inner-slidable {
                  color: map-get($colors, table-#{$color}-fg-amount);
                  white-space: nowrap;
                }
              }

              .name-area {
                display: flex;
                font-size: 1rem;
                font-weight: bold;
                overflow-x: auto;

                &::-webkit-scrollbar {
                  display: none;
                }

                .inner-slidable {
                  color: map-get($colors, table-#{$color}-fg-name);
                  white-space: nowrap;
                }
              }
            }

            .report-unit-card-acton {
              width: 50px;
              height: 50px;
              margin-left: 0.5rem;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              color: map-get($colors, table-#{$color}-fg-name);
              border-radius: 50%;
              background-color: rgba(map-get($colors, table-#{$color}-fg-name), 20%);
              cursor: pointer;
            }
          }

          .report-child-area {
            padding: 0.5rem;
            display: flex;
            flex-wrap: wrap;
          }
        }

        &.report-child-card {
          padding: 0.75rem 1rem;
          margin: 0.25rem;
          display: flex;
          align-items: baseline;
          width: calc(100% - 0.5rem);
          border: solid 0.5px rgba(map-get($colors, table-#{$color}-fg-total), 50%);
          border-radius: 0.75rem;
          background-color: map-get($colors, table-#{$color}-bg-name);

          .name-area {
            padding-right: 0.75rem;
            display: flex;
            font-size: 0.8rem;
            font-weight: bold;
            overflow-x: auto;

            &::-webkit-scrollbar {
              display: none;
            }

            .inner-slidable {
              color: map-get($colors, table-#{$color}-fg-name);
              white-space: nowrap;
            }
          }

          .amount-area {
            padding-right: 0.75rem;
            font-size: 1.5rem;
            font-weight: bold;
            overflow-x: auto;

            &::-webkit-scrollbar {
              display: none;
            }

            .inner-slidable {
              color: map-get($colors, table-#{$color}-fg-amount);
              white-space: nowrap;
            }
          }
        }
      }
    }
  }
}
</style>