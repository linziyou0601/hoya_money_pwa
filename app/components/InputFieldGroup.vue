<template>
  <div class="input-field-group flex justify-between items-center">
    <div class="w-25 flex flex-col">
      <div class="text-sm text-muted">{{ label }}</div>
    </div>
    <slot />
  </div>
</template>

<script lang="ts" setup>
interface Props {
  label: string
}

defineProps<Props>()
</script>
