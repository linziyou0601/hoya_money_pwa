<template>
  <td class="d-flex flex-column h-100">
    <ReportTitleTree
      v-for="(item, index) in items"
      :key="index"
      :item="item"
      :max-depth="maxDepth"
      :current-depth="currentDepth"
    />
  </td>
</template>

<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    items: any[];
    maxDepth: number;
    currentDepth: number;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>
tr,
td {
  padding: 0;
  margin: 0;
}
</style>
