<template>
  <TextTreeTextBlock
    v-for="(child, index) in textItems"
    :key="index"
    :text-item="child"
  />
</template>

<script lang="ts" setup>
import type { TextItem } from '~/types/item'

interface Props {
  textItems: TextItem[]
}

defineProps<Props>()
</script>