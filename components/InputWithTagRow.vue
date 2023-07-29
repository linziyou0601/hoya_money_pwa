<template>
  <div class="input-group">
    <div v-if="tag" id="tag" class="col-auto" :class="onTagClick ? 'cursor-pointer' : ''">
      <div :class="tagStyle" @click="() => onTagClick?.() ?? {}">{{ tag }}</div>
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
const props = withDefaults(
  defineProps<{
    tag?: string;
    tagStyle?: string;
    clearBtn?: boolean;
    onClear?: () => void;
    onTagClick?: () => void;
  }>(),
  {
    clearBtn: false,
    onClear: () => {},
  }
);
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Component - TagInputGroup ------------------
    .input-group {
      display: flex;
      flex-direction: row;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: center;
      border-radius: 1.25rem;
      border: none;
      padding: 0.25rem;
      background-color: map-get($colors, bg-secondary) !important;
  
      :deep(.common-sliding-segmented-control) {
        padding: 0;
      }

      :deep(input:not(.common-sliding-segmented-control input)) {
        height: 100%;
        width: 100%;
        text-align: center;
        font-size: 1rem;
        font-weight: 500;
        line-height: normal;
        border-radius: 1.25rem;
        border: none;
        padding: 0.25rem 0.5rem;
        background-color: transparent !important;
        color: map-get($colors, fg-content) !important;

        &:focus {
          outline: none;
        }
      }

      :deep(.slidable-font) {
        text-align: center;
        font-size: 1rem;
        font-weight: 500;
        line-height: normal;
        padding: 0.35rem 0.5rem;
        background-color: transparent !important;
        color: map-get($colors, fg-content) !important;
      }

      #tag ~ div :deep(.slidable-font) {
        padding: 0.1rem 0.5rem;
      }

      #tag > div {
        align-items: center;
        min-width: 7rem !important;
        text-align: center;
        font-size: 1rem;
        font-weight: 500;
        border-radius: 1rem;
        padding: 0.1rem 0.5rem;
        margin-right: 0.5rem;
        background-color: map-get($colors, bg-neutral);
        color: map-get($colors, fg-content);
      }
    }
  }
}
</style>
