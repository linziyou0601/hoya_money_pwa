<template>
  <div class="common-sliding-segmented-control">
    <div
      v-for="(child, index) in children"
      :key="index"
      class="common-sliding-segmented-control-item cursor-pointer"
      :class="child.value === currentValue ? 'active' : ''"
      @click="() => onSegmentedControlItemClick(child.value)"
    >
      <input readonly :value="child.text" />
    </div>
    <div
      class="common-sliding-segmented-control-thumb"
      :style="{ left: thumbPosition, width: thumbWidth }"
    ></div>
    </div>
</template>
  
<script lang="ts" setup>
import ChoiceItem from "~/models/choice_item";

const itemWidth = computed(() => {
  return `(100% - ${offsetPadding.value * 2}rem) / ${props.children.length}`
});
const thumbWidth = computed(() => {
  return `calc(${itemWidth.value})`;
});
const thumbPosition = computed(() => {
  const index = props.children.map(child => child.value).indexOf(props.currentValue);
  if (index === -1) {
    return `${offsetPadding.value}rem`;
  }
  return `calc(${offsetPadding.value}rem + ${itemWidth.value} * ${index})`;
});

const onSegmentedControlItemClick = (value: any) => {
  props.onValueChanged(value);
};

const props = withDefaults(
  defineProps<{
    currentValue: any;
    children: ChoiceItem[];
    onValueChanged: (value: any) => void;
    hasPadding?: boolean;
  }>(),
  {
    currentValue: null,
    children: () => [],
    onValueChanged: () => {},
    hasPadding: true,
  }
);

const offsetPadding: ComputedRef<number> = computed(() => {
  return props.hasPadding ? 0.25 : 0;
});
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Component - SlidingSegmented ------------------
    .common-sliding-segmented-control {
      position: relative;
      display: flex;
      align-items: center;
      border-radius: 1.25rem;
      padding: 0.25rem;
      background-color: map-get($colors, bg-secondary) !important;

      .common-sliding-segmented-control-item {
        height: 27px;
        width: 100%;
        display: flex;
        border-radius: 1.25rem;
        padding: 0;
        background-color: transparent;
        z-index: 2;

        input {
          width: 100%;
          border: none;
          font-size: 1rem;
          font-weight: 500;
          text-align: center;
          background-color: transparent;
          color: map-get($colors, fg-primary) !important;
          cursor: pointer;

          &:focus {
            outline: none;
          }
        }

        &.active input {
          color: map-get($colors, bg-secondary) !important;
          transition: color 0.5s ease-in-out;
        }
      }

      .common-sliding-segmented-control-thumb {
        position: absolute;
        height: 28px;
        padding: 0;
        border-radius: 1.25rem;
        background-color: map-get($colors, fg-primary) !important;
        transition: left 0.5s ease-in-out;
        z-index: 1;
      }
    }
  }
}
</style>
