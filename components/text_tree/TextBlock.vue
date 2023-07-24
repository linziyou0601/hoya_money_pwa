<template>
  <div class="text-block">
    <div class="text-main" :class="textItem.type">
      <div v-if="textItem.type === 'list'" class="indicator"></div>
      <div class="content">
        {{ textItem.content }}
      </div>
    </div>
    <div v-if="textItem?.children?.length > 0" class="text-child">
      <TextTreeTextList :text-items="textItem.children" />
    </div>
  </div>
</template>

<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    textItem: any;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .text-block {
      margin: 0.5rem 0;
      display: flex;
      flex-direction: column;

      .text-main {
        display: flex;
        text-align: justify;

        &.headline {
          font-size: 1.25rem;
          font-weight: bold;
          color: map-get($colors, fg-content) !important;
        }

        &.paragraph {
          text-indent: 4ch;
          font-size: 1rem;
          color: map-get($colors, fg-primary) !important;
        }

        &.list {
          font-size: 1rem;
          color: map-get($colors, fg-primary) !important;
        }

        .indicator {
          width: 5px;
          height: 5px;
          margin: calc(6px + 0.25rem) calc(2ch - 2.5px) 0 calc(2ch - 2.5px);
          flex: none;
          border-radius: 50%;
          background-color: map-get($colors, fg-content) !important;
        }

        .content {
          flex: auto;
          word-wrap: break-word;
          word-break: break-word;
        }
      }

      .text-child {
        margin-left: 4ch;
      }
    }
  }
}
</style>
