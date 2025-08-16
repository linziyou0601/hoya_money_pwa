<template>
  <div
    class="glass-sm rounded-lg glass-hoverable p-3 flex items-center justify-between gap-2"
    :class="{
      active: selected,
      'border-2 border-dashed border-primary/30': selected
    }"
  >
    <UButton v-if="moveable" variant="ghost" size="xs">
      <UIcon name="ic:baseline-drag-indicator" class="w-5 h-5 handle" />
    </UButton>
    <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar">
      <p class="font-semibold whitespace-nowrap">{{ subcategory.name }}</p>
    </div>
    <div class="text-right">
      <UButton v-if="editable" variant="ghost" size="xs" @click="emit('edit', subcategory)">
        <UIcon name="i-heroicons-pencil-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="editable" variant="ghost" color="error" size="xs" @click="emit('delete', subcategory)">
        <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
      </UButton>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { Subcategory } from '~/database/schemas'

interface Props {
  subcategory: Subcategory,
  moveable?: boolean,
  editable?: boolean,
  selected: boolean,
}

withDefaults(defineProps<Props>(), {
  moveable: false,
  editable: false,
})

const emit = defineEmits<{
  'edit': [subcategory: Subcategory],
  'delete': [subcategory: Subcategory],
}>()
</script>