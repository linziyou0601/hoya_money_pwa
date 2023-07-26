<template>
  <footer class="d-flex justify-content-center pb-4 px-4">
    <div class="floating-nav frosted-glass">
      <template v-for="(page, key) in pages" :key="key">
        <NuxtLink
          v-if="page.type === 'normal'"
          :to="page.path"
          class="bottom-nav-icon-wrapper"
          :class="classByRouteName(page.routeName)"
          aria-current="page"
        >
          <div
            class="bottom-nav-icon"
          >
            <client-only>
              <font-awesome-icon :icon="page.icon" />
            </client-only>
          </div>
        </NuxtLink>
        <div
          v-if="page.type === 'main'"
          class="bottom-nav-main-icon d-flex align-items-center justify-content-center"
          :class="classByRouteName(page.routeName)"
          @click="() => clickHandler(page.routeName, page.path)"
        >
          <client-only>
            <font-awesome-icon :icon="iconOfRecordRoute(page.routeName)" />
          </client-only>
        </div>
      </template>
    </div>
  </footer>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";
const route = useRoute();

const classByRouteName = (routeName: string) => {
  return route.name === routeName ? "active" : "";
};
const iconOfRecordRoute = (routeName: string) => {
  return route.name === routeName
    ? ["fas", "plus"]
    : ["fas", "feather-pointed"];
};
const clickHandler = (routeName: string, defaultPath: string) => {
  if (route.name !== routeName) {
    navigateTo(defaultPath);
  } else {
    props.onClickMain?.();
  }
};

const pages = ref(JsonDataBundle.bottomMenus);

const props = withDefaults(
  defineProps<{
    onClickMain?: () => void;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    // ------------------ Floating Nav ------------------
    .bottom-nav-main-icon {
      height: 3.5rem;
      width: 3.5rem;
      font-size: 1.5rem;
      margin-left: 0.5rem;
      margin-right: 0.5rem;
      margin-top: calc(-0.5rem - 1px);
      border-radius: 50%;
      background-color: map-get($colors, nav-fg-selected) !important;
      color: map-get($colors, action-fg) !important;
    }

    .bottom-nav-selected {
      color: map-get($colors, nav-fg-selected) !important;
      background-color: map-get($colors, nav-bg-selected) !important;
    }

    .bottom-nav-icon-wrapper {
      padding: 0 0.2rem;
      font-size: 1.25rem;
      color: map-get($colors, nav-fg);

      &:first-child {
        padding-left: 0;
      }

      &:last-child {
        padding-right: 0;
      }

      .bottom-nav-icon {
        height: calc(3rem - 0.6rem);
        width: calc(3rem - 0.6rem);
        display: flex;
        justify-content: center;
        align-items: center;
        border-radius: 50%;
      }

      &.active {
        color: map-get($colors, nav-fg-selected) !important;

        .bottom-nav-icon {
          background-color: map-get($colors, nav-bg-selected) !important;
        }
      }
    }
  }
}
</style>
