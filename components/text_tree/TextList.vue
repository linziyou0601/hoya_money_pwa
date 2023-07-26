<template>
  <TextTreeTextBlock
    v-for="(child, index) in textItems"
    :key="index"
    :text-item="child"
  />
</template>

<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    textItems: any[];
  }>(),
  {}
);
</script>
