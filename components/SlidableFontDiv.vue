<template>
  <div class="slidable-font m-0 p-0">
    <input readonly :class="textStyle" :value="content" />
  </div>
</template>
  
<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    content?: string;
    textStyle?: string;
  }>(),
  {}
);
</script>
  