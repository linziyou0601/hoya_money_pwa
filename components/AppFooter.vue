<template>
  <footer class="d-flex justify-content-center pb-4 px-4">
    <div id="bottom-nav" class="row flex-nowrap">
      <div class="col-auto px-0" v-for="(page, key) in pages" :key="key">
        <NuxtLink
          v-if="page.type==='normal'"
          :to="page.path"
          class="bottom-nav-icon-wrapper d-flex justify-content-center"
          :class="classByRouteName(page.routeName)"
          aria-current="page"
        >
          <div class="bottom-nav-icon d-flex align-items-center justify-content-center">
            <client-only>
              <font-awesome-icon :icon="page.icon" />
            </client-only>
          </div>
        </NuxtLink>
        <NuxtLink
          v-if="page.type==='main'"
          :to="page.path"
          class="bottom-nav-main-icon d-flex align-items-center justify-content-center"
          :class="classByRouteName(page.routeName)"
          aria-current="page"
        >
            <client-only>
              <font-awesome-icon :icon="iconOfHomeRoute(page.routeName)" />
            </client-only>
        </NuxtLink>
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
const iconOfHomeRoute = (routeName: string) => {
  return route.name === routeName ? ["fas", "plus"] : ["fas", "feather-pointed"];
};

const pages = ref(JsonDataBundle.bottomMenus);
</script>
