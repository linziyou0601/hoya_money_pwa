<template>
  <div class="container-fluid px-0">
    <div class="row p-0 m-0">
      <div class="col-12 p-0 m-0 justify-content-center align-items-center">
        <!-- Input - Periodic -->
        <SlidingSegmentedRow
          v-if="!readonly"
          class="mb-2"
          :current-value="reportCriterion.periodType"
          :children="periodicSegmentedItems"
          :on-value-changed="onPeriodicChanged"
        />

        <!-- Input - GroupType -->
        <SlidingSegmentedRow
          v-if="!readonly"
          class="mb-2"
          :current-value="reportCriterion.groupType"
          :children="groupTypeSegmentedItems"
          :on-value-changed="onGroupTypeChanged"
        />

        <!-- View - Readonly -->
        <InputWithTagRow v-if="!!readonly" class="mb-2" :tag="t('title.report.period')">
          <SlidableFontRow
            :content="periodicTextFilter(reportCriterion.periodType)"
          />
        </InputWithTagRow>
        <InputWithTagRow v-if="!!readonly" class="mb-2" :tag="t('title.report.group')">
          <SlidableFontRow
            :content="groupTypeTextFilter(reportCriterion.groupType)"
          />
        </InputWithTagRow>

        <!-- Input - Name -->
        <InputWithTagRow class="mb-2" :tag="t('title.report.name')">
          <input
            v-if="!readonly"
            type="text"
            :placeholder="t('title.report.name')"
            v-model="reportCriterion.hierarchy.name"
          />
          <SlidableFontRow
            v-else
            :content="reportCriterion.hierarchy.name"
          />
        </InputWithTagRow>

        <!-- Input - Selection -->
        <EditableReportCriterionTree
          :readonly="readonly"
          :report-criterion="reportCriterion"
          :item="reportCriterion.hierarchy"
          :current-depth="0"
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();

import ReportGroupInterface from "~/models/db/report_group_interface";
import ReportCriterion from "~/models/db/eo/report_criterion";
import ChoiceItem from "~/models/choice_item";

// -------------------- 頁面全域 --------------------
const props = withDefaults(
  defineProps<{
    reportCriterion: ReportCriterion;
  }>(),
  {}
);

const readonly = computed(() => {
  return props.reportCriterion.id?.startsWith("DEFAULT") ?? false;
});

// -------------------- Segmented Data List --------------------
const periodicSegmentedItems: ChoiceItem[] = [
  { value: "MONTHLY", text: t("segmented_option.monthly") },
  { value: "YEARLY", text: t("segmented_option.yearly") },
];
const groupTypeSegmentedItems: ChoiceItem[] = [
  { value: "ACCOUNT", text: t("segmented_option.account") },
  { value: "CATEGORY", text: t("segmented_option.category") },
];
const onPeriodicChanged = (value: any) => {
  props.reportCriterion.periodType = value;
};
const onGroupTypeChanged = (value: any) => {
  if (props.reportCriterion.groupType === value) return;
  props.reportCriterion.groupType = value;
  props.reportCriterion.hierarchy.children = [];
};

// -------------------- Text Filter --------------------
const periodicTextFilter = (value: string) => {
  return (
    periodicSegmentedItems.find((item) => item.value === value)?.text ?? ""
  );
};
const groupTypeTextFilter = (value: string) => {
  return (
    groupTypeSegmentedItems.find((item) => item.value === value)?.text ?? ""
  );
};
</script>

<style lang="scss" scoped>
</style>
