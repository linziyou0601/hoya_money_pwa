<template>
  <div>
    <EditableReportCriterionTree
      v-for="(item, index) in items"
      :key="index"
      :readonly="readonly"
      :report-criterion="reportCriterion"
      :item="item"
      :current-depth="currentDepth"
      :remove-item="() => removeItemByIndex(index)"
    />
  </div>
</template>
  
<script lang="ts" setup>
import ReportCriterion from '~/models/db/eo/report_criterion';

const props = withDefaults(
  defineProps<{
    readonly: boolean;
    reportCriterion: ReportCriterion;
    items: any[];
    // recursive props
    currentDepth: number;
    removeItemByIndex: (index: number) => void;
  }>(),
  {}
);
</script>
  
<style lang="scss" scoped>
</style>
  