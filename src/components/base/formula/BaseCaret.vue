<script setup lang="ts">
/** 游標：一條和字一樣高的強調色細線，一閃一閃；系統要求減少動態時不閃 */
</script>

<template>
  <i
    aria-hidden="true"
    class="min-h-lh w-(--stroke-line) animate-caret self-stretch bg-accent motion-reduce:animate-none"
    data-ui="caret"
  />
</template>
