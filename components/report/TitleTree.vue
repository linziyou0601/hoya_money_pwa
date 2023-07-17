<template>
  <tr class="d-flex">
    <td
      v-if="(currentDepth ?? 0) > 0"
      class="cell-content"
      :class="cellContentClass"
      :colspan="colspan"
    >
      <span>{{ item.name || '　' }}</span>
    </td>
    <ReportTitleList
      v-if="item.children?.length > 0 && (currentDepth ?? 0) < maxDepth"
      :items="item.children"
      :max-depth="maxDepth"
      :current-depth="(currentDepth ?? 0) + 1"
    />
  </tr>
</template>

<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    item: any;
    maxDepth: number;
    currentDepth?: number;
  }>(),
  {}
);

const cellContentClass = computed(() => {
  const colorType = props.item.colorType;
  if (props.item.id === "TOTAL") {
    return `total-cell ${colorType}`;
  } else {
    return `name-cell ${colorType}`;
  }
});

const colspan = computed(() => {
  if (props.item.children?.length === 0) {
    return props.maxDepth - (props.currentDepth ?? 1) + 1;
  }
  return 1;
});

const heightString = computed(() => {
  if (props.item.children?.length > 0 && (props.currentDepth ?? 0) < props.maxDepth) {
    return `100%`;
  }
  return `2.5rem`;
});
const widthString = computed(() => {
  return `${colspan.value * 10}rem`;
});
</script>

<style lang="scss" scoped>
tr,
td {
  padding: 0;
  margin: 0;
}

.cell-content {
  height: v-bind('heightString') !important;
  min-width: v-bind('widthString') !important;
  max-width: v-bind('widthString') !important;
}
</style>
