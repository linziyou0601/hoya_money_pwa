<template>
    <div class="input-group">
        <div class="col-auto">
          <div class="tag">{{ tag }}</div>
        </div>
        <div class="col">
          <slot />
        </div>
    </div>
</template>

<script lang="ts" setup>
const props = defineProps({
  tag: {
    type: String,
    required: false,
  },
});
</script>
