<template>
  <div class="slidable-font m-0 p-0">
    <div class="slidable-text" :class="textStyle" >
      {{ content }}
      </div>
  </div>
</template>
  
<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    content?: string;
    textStyle?: string;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Component - SlidableFontRow ------------------
    .slidable-font {
      width: 100%;
      height: 100%;
      display: flex;
      background-color: transparent;
      overflow: auto;

      & .slidable-text {
        width: 100%;
        height: 100%;
        line-height: normal;
        white-space: nowrap;
        word-break: keep-all;
      }

      &::-webkit-scrollbar {
        display: none;
      }
    }
  }
}
</style>
