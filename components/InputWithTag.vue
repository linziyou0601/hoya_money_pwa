<template>
    <div class="input-group">
        <div v-if="tag" class="col-auto">
          <div class="tag">{{ tag }}</div>
        </div>
        <div class="col">
          <slot />
        </div>
        <div v-if="clearBtn" class="col-auto pe-2 cursor-pointer" @click="onClear">
          ×
        </div>
    </div>
</template>

<script lang="ts" setup>
const props = withDefaults(defineProps<{
  tag?: string,
  clearBtn?: boolean,
  onClear?: () => void,
}>(), {
  clearBtn: false,
  onClear: () => {},
});
</script>
