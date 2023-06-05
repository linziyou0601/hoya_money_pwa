<template>
  <div id="account-icon" :style="`background-color: ${backgroundColor}; width: ${size}; height: ${size}`">
    <img
      :src="`/${iconPath}`"
      alt="icon_image"
    />
  </div>
</template>

<script lang="ts" setup>
const props = defineProps({
  backgroundColor: {
    type: String,
    default: "bg-primary",
  },
  iconPath: {
    type: String,
    default: "",
  },
  size: {
    type: String,
    default: "90px",
  },
});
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
