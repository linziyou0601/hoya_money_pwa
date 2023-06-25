<template>
  <div class="slidable-row">
    <div
      v-for="(tag, index) in tags"
      :key="index"
      class="tag"
      :class="tag.style"
    >
      <div v-if="tag.type === 'text'" >{{ tag.text }}</div>
      <div v-else-if="tag.type === 'icon'">
        <client-only>
          <font-awesome-icon :icon="tag.icon" />
        </client-only>
      </div>
    </div>
  </div>
</template>
    
<script lang="ts" setup>
import TagTextInterface from "~/models/tag_text_interface";

const props = withDefaults(
  defineProps<{
    tags: TagTextInterface[];
  }>(),
  {}
);
</script>
  
<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .slidable-row {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: row;
      background-color: transparent;
      overflow: auto;

      & .tag {
        flex: 0 0 auto;
        padding: 0.125rem 0.5rem;
        border-radius: 0.5rem;
        margin: 0 0.125rem;
        background-color: rgba(map-get($colors, fg-primary), 0.1);
      }

      &::-webkit-scrollbar {
        display: none;
      }
    }
  }
}
</style>
  