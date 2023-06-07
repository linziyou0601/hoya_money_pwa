<template>
  <div id="account-icon" :style="`background-color: ${backgroundColor}; width: ${size ?? defaultSize}; height: ${size ?? defaultSize}`">
    <img
      :src="`/${iconPath}`"
      alt="icon_image"
    />
  </div>
</template>

<script lang="ts" setup>
const props = withDefaults(defineProps<{
  backgroundColor: string,
  iconPath: string,
  size?: string
}>(), {
  backgroundColor: "bg-primary",
  iconPath: "",
});
const defaultSize = '90px'
</script>

<style lang="scss" scoped>
#account-icon {
  display: flex;
  margin: 0 auto;
  border-radius: 50%;

  img {
    border-radius: 50%;
  }
}
</style>
