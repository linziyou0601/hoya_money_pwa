<template>
  <div
    id="colorable-icon"
    class="d-flex align-items-center justify-content-center"
    :style="{
      'background-color': `${backgroundColor} !important`,
      width: size ?? defaultSize,
      height: size ?? defaultSize,
      'font-size': fontSize ?? defaultFontSize
    }"
  >
    <client-only>
      <font-awesome-icon :icon="icon" />
    </client-only>
  </div>
</template>

<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    backgroundColor?: string;
    icon: string[];
    size?: string;
    fontSize?: string;
  }>(),
  {
    backgroundColor: "",
    iconPath: "",
  }
);
const defaultSize = "90px";
const defaultFontSize = "1rem";
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    #colorable-icon {
      display: flex;
      margin: 0 auto;
      border-radius: 50%;
      background-color: map-get($colors, bg-neutral) !important;
      color: map-get($colors, fg-primary) !important;

      img {
        border-radius: 50%;
      }
    }
  }
}
</style>
