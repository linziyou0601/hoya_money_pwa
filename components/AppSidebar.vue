<template>
  <div id="sidebar" class="container d-flex flex-column h-100 bg-shadow" style="width: 280px">
    <div class="row pt-3">
      <NuxtLink
        to="/"
        class="d-flex justify-content-center align-items-center text-decoration-none text-primary"
        aria-current="page"
      >
        <img :src="JsonDataBundle.imageMap['assets/icon.png']" class="mx-2" height="30" />
        <span class="fs-4 fw-700 mx-2">{{ t("app_name") }}</span>
      </NuxtLink>
    </div>
    <hr />

    <div class="row flex-grow-1">
      <ul class="nav nav-pills flex-column px-3">
        <li class="nav-item" v-for="page in pages" :key="page.i18n">
          <NuxtLink
            :to="page.path"
            class="nav-link mb-2"
            :class="classByRouteName(page.routeName)"
            aria-current="page"
          >
            <div>
              <span>
                <client-only>
                  <font-awesome-icon class="me-3" :icon="page.icon" />
                </client-only>
              </span>
              <span v-text="t(page.i18n)" />
            </div>
          </NuxtLink>
        </li>
      </ul>
    </div>
    <hr />

    <div class="row pb-3">
      <div class="dropdown">
        <a
          href="#"
          class="d-flex align-items-center link-dark text-decoration-none dropdown-toggle"
          id="dropdownUser2"
          data-bs-toggle="dropdown"
          aria-expanded="false"
        >
          <img
            src="https://github.com/mdo.png"
            alt=""
            width="32"
            height="32"
            class="rounded-circle me-2"
          />
          <strong>mdo</strong>
        </a>
        <ul
          class="dropdown-menu text-small shadow"
          aria-labelledby="dropdownUser2"
        >
          <li><a class="dropdown-item" href="#">New project...</a></li>
          <li><a class="dropdown-item" href="#">Settings</a></li>
          <li><a class="dropdown-item" href="#">Profile</a></li>
          <li><hr class="dropdown-divider" /></li>
          <li><a class="dropdown-item" href="#">Sign out</a></li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const route = useRoute();

const classByRouteName = (routeName: string) => {
  return route.name === routeName ? "active" : "text-primary";
};

const pages = ref(JsonDataBundle.sideMenus);
</script>
