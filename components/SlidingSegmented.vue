<template>
  <div class="common-sliding-segmented-control">
    <div
      v-for="(child, index) in children"
      :key="index"
      class="common-sliding-segmented-control-item cursor-pointer"
      :class="child.value === currentValue ? 'active' : ''"
      @click="onSegmentedControlItemClick(child.value)"
    >
      {{ child.text }}
    </div>
    <div
      class="common-sliding-segmented-control-thumb"
      :style="{ left: thumbPosition, width: thumbWidth }"
    ></div>

    <!-- <div
      class="common-sliding-segmented-control-thumb"
      style="left: calc(0.25rem + (20% - 0.1rem) * 0); width: calc(20% - 0.1rem);"
    ></div>
    <div
      class="common-sliding-segmented-control-thumb"
      style="left: calc(0.25rem + (20% - 0.1rem) * 1); width: calc(20% - 0.1rem);"
    ></div> -->


    </div>
</template>
  
<script lang="ts" setup>
import ChoiceItem from "~/models/choice_item";

const itemWidth = computed(() => {
  return `(100% - 8px) / ${props.children.length}`
});
const thumbWidth = computed(() => {
  return `calc(${itemWidth.value})`;
});
const thumbPosition = computed(() => {
  const index = props.children.map(child => child.value).indexOf(props.currentValue);
  if (index === -1) {
    return `4px`;
  }
  return `calc(4px + ${itemWidth.value} * ${index})`;
});

const onSegmentedControlItemClick = (value: any) => {
  props.onValueChanged(value);
};

const props = withDefaults(
  defineProps<{
    currentValue: any;
    children: ChoiceItem[];
    onValueChanged: (value: any) => void;
  }>(),
  {
    currentValue: null,
    children: () => [],
    onValueChanged: () => {},
  }
);
console.log(props.children);
</script>
