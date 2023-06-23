<template>
  <footer class="d-flex justify-content-center pb-4 px-4">
    <div id="bottom-nav" class="row flex-nowrap">
      <div class="col-auto px-0" v-for="(page, key) in pages" :key="key">
        <NuxtLink
          v-if="page.type === 'normal'"
          :to="page.path"
          class="bottom-nav-icon-wrapper d-flex justify-content-center"
          :class="classByRouteName(page.routeName)"
          aria-current="page"
        >
          <div
            class="bottom-nav-icon d-flex align-items-center justify-content-center"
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
      </div>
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
    // ------------------ Bottom Nav ------------------
    #bottom-nav {
      height: 3rem;
      justify-content: center;
      border-radius: 1.5rem;
      background-color: map-get($colors, nav-bg) !important;
      color: map-get($colors, nav-fg) !important;
      box-shadow: 0px 0px 15px map-get($colors, nav-shadow) !important;

      .bottom-nav-main-icon {
        height: 3.5rem;
        width: 3.5rem;
        font-size: 1.5rem;
        margin-top: calc(-0.5rem / 2);
        margin-left: 0.5rem;
        margin-right: 0.5rem;
        border-radius: 50%;
        background-color: map-get($colors, nav-fg-selected) !important;
        color: map-get($colors, nav-fg-main) !important;
      }

      .bottom-nav-selected {
        background-color: map-get($colors, nav-bg-selected) !important;
        color: map-get($colors, nav-fg-selected) !important;
      }

      .bottom-nav-icon-wrapper {
        height: 3rem;
        width: 3rem;
        font-size: 1.25rem;
        padding: 0.3rem;
        color: map-get($colors, nav-fg);

        &.active {
          color: map-get($colors, nav-fg-selected) !important;

          & > .bottom-nav-icon {
            height: 100%;
            width: 100%;
            border-radius: 50%;
            background-color: map-get($colors, nav-bg-selected) !important;
          }
        }
      }
    }
  }
}
</style>
