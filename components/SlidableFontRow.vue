<template>
  <div class="slidable-font">
    <div class="growable-slidable">
      <div class="outer-slidable m-0 p-0">
        <div class="inner-slidable" :class="textStyle">{{ content ?? '' }}</div>
      </div>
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
    // 固定元件為row
    .slidable-font {
      display: flex;

      // 設定元件寬度預設為0，並且可以隨著父元件的寬度成長
      .growable-slidable {
        width: 0;
        display: flex;
        flex-direction: column;
        flex: 1;

        // 設定元件寬度為父元件的寬度，當父元件寬度超過螢幕時，可以滑動
        .outer-slidable {
          width: 100%;
          background-color: transparent;
          overflow-x: auto;

          &::-webkit-scrollbar {
            display: none;
          }

          // 設定元件不換行
          .inner-slidable {
            white-space: nowrap;
          }
        }
      }
    }
  }
}
</style>
