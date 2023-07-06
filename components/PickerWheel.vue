<template>
  <div class="picker">
    <div class="picker-body">
      <ul ref="scrollContainerEl">
        <li v-for="(option, index) in pickItems" :key="index">
          {{ option.text }}
        </li>
      </ul>
    </div>
    <div class="current-option"></div>
  </div>
</template>
  
<script lang="ts" setup>
import ChoiceItem from "~/models/choice_item";

const props = withDefaults(
  defineProps<{
    pickItems: ChoiceItem[];
    selected?: any;
    selectedPickItem: (option: ChoiceItem) => void;
  }>(),
  {}
);

const computedSelected = computed(() => {
  if (props.selected) {
    return props.selected;
  } else {
    return props.pickItems[0].value;
  }
});

const scrollContainerEl = ref();
onMounted(() => {
  if (scrollContainerEl.value) {
    // 計算 PickerWheel 的高度
    const ulClientHeight = scrollContainerEl.value.clientHeight;
    const ulComputedStyle = getComputedStyle(scrollContainerEl.value);
    const ulPadding =
      parseFloat(ulComputedStyle.paddingTop) +
      parseFloat(ulComputedStyle.paddingBottom);
    const activeItemHeight = ulClientHeight - ulPadding;
    const liArray: HTMLElement[] = Array.from(
      scrollContainerEl.value.getElementsByTagName("li")
    );

    // 計算 PickerWheel Item 的最小高度
    const minItemHeight = liArray.reduce((prev, curr) => {
      const currHeight = curr.offsetHeight;
      return currHeight < prev ? currHeight : prev;
    }, activeItemHeight);

    // 設定 PickerWheel 的初始值
    if (computedSelected.value) {
      const selectedIndex = props.pickItems.findIndex(
        (item) => item.value === computedSelected.value
      );
      scrollContainerEl.value.scrollTop = selectedIndex * minItemHeight;
    }

    // onComputedSelected.value changed
    watch(computedSelected, (newValue, oldValue) => {
      const selectedIndex = props.pickItems.findIndex(
        (item) => item.value === newValue
      );
      scrollContainerEl.value!.scrollTop = selectedIndex * minItemHeight;
    });

    // 設定 PickerWheel 的滾動事件
    scrollContainerEl.value.addEventListener("scroll", (event: Event) => {
      const scrollTop = (event.target as HTMLUListElement).scrollTop;
      const selectedIndex = Math.round(scrollTop / minItemHeight);
      props.selectedPickItem(props.pickItems[selectedIndex]);
    });
  }
});
</script>
  
        
<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Component - Picker ------------------
    .picker {
      $picker-padding: 2rem;
      $picker-item-height: 1rem;
      $picker-item-padding: 0.5rem;
      $picker-background: map-get($colors, bg-secondary);

      display: grid;
      border-radius: 1rem;
      border: 0.5rem solid $picker-background;
      background: $picker-background;
      position: relative;
      &:before,
      &:after {
        content: "";
        position: absolute;
        width: 100%;
        height: $picker-padding;
        z-index: 2;
      }
      &:before {
        top: 0;
        background: linear-gradient(
          $picker-background,
          rgba($picker-background, 70%)
        );
      }
      &:after {
        bottom: 0;
        background: linear-gradient(
          rgba($picker-background, 70%),
          $picker-background
        );
      }

      .picker-body {
        z-index: 1;
      }

      .current-option {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 100%;
        height: calc($picker-item-height + 2 * $picker-item-padding) !important;
        background: map-get($colors, bg-neutral);
        border-radius: 0.5rem;
      }

      ul {
        height: calc(
          2 * $picker-padding + $picker-item-height + 2 * $picker-item-padding
        ) !important;
        margin: 0;
        padding: $picker-padding 1rem !important;
        overflow-y: scroll;
        scroll-snap-type: y mandatory;
        list-style-type: none;

        -ms-overflow-style: none;
        &::-webkit-scrollbar {
          display: none;
        }
      }

      li {
        text-align: center;
        font-size: 1rem;
        font-weight: 500;
        line-height: $picker-item-height;
        padding-top: $picker-item-padding;
        padding-bottom: $picker-item-padding;
        scroll-snap-align: center;
        color: map-get($colors, fg-primary) !important;

        &.active {
          padding-top: $picker-item-padding;
          padding-bottom: $picker-item-padding;
        }
      }
    }
  }
}
</style>
  