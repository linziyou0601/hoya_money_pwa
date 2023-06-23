<template>
  <div id="colorable-icon" :style="`background-color: ${backgroundColor} !important; width: ${size ?? defaultSize}; height: ${size ?? defaultSize}`">
    <img
      :src="JsonDataBundle.imageMap[iconPath]"
      alt="icon_image"
    />
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

const props = withDefaults(defineProps<{
  backgroundColor?: string,
  iconPath: string,
  size?: string
}>(), {
  backgroundColor: "",
  iconPath: "",
});
const defaultSize = '90px'
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    #colorable-icon {
      display: flex;
      margin: 0 auto;
      border-radius: 50%;
      background-color: map-get($colors, bg-neutral) !important;

      img {
        border-radius: 50%;
      }
    }
  }
}
</style>
