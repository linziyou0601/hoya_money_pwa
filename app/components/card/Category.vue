<template>
  <div
    class="glass-sm rounded-lg p-3 flex items-center justify-between gap-2"
    :class="{
      active: selected,
      'border-2 border-dashed border-primary/30': selected,
      'glass-hoverable cursor-pointer': !isDisabled,
      'opacity-50 cursor-not-allowed': isDisabled
    }"
  >
    <ColorableIcon
      :icon-color-value="category.iconColor!"
      :icon-path-value="category.iconPath!"
      :size="10"
      :rounded="2"
    />
    <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar">
      <p class="font-semibold whitespace-nowrap">{{ category.name }}</p>
    </div>
    <div class="text-right">
      <UButton v-if="mergeable" variant="ghost" size="xs" @click.stop="emit('merge')">
        <UIcon name="ic:baseline-call-merge" class="w-5 h-5" />
      </UButton>
      <UButton v-if="moveable" variant="ghost" size="xs">
        <UIcon name="ic:baseline-drag-indicator" class="w-5 h-5 handle" />
      </UButton>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { Category } from '~/database/schemas'

interface Props {
  category: Category,
  selected: boolean,
  mergeable?: boolean,
  moveable?: boolean,
  isDisabled?: boolean,
}

withDefaults(defineProps<Props>(), {
  mergeable: false,
  moveable: false,
  isDisabled: false,
})

const emit = defineEmits<{
  'merge': [],
}>()
</script>