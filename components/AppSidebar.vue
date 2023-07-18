<template>
  <div
    id="sidebar"
    class="container d-flex flex-column bg-shadow"
  >
    <div class="row pt-3 px-0 mx-0">
      <NuxtLink
        to="/"
        class="d-flex justify-content-center align-items-center text-decoration-none text-primary"
        aria-current="page"
      >
        <img
          :src="JsonDataBundle.imageMap['assets/icon.png']"
          class="mx-2"
          height="30"
        />
        <span class="fs-4 fw-700 mx-2">{{ t("app_name") }}</span>
      </NuxtLink>
    </div>
    <hr />

    <div class="row flex-grow-1 p-0 m-0">
      <ul class="nav nav-pills flex-column px-0">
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

    <div class="row pb-3 px-0 m-0">
      <div class="cursor-pointer" @click="showDropdownUser = !showDropdownUser">
        <div class="align-items-center link-dark text-decoration-none">
          <img
            :src="
              firebaseUser?.photoURL ??
              JsonDataBundle.imageMap['assets/user.png']
            "
            alt="user photo"
            width="32"
            height="32"
            class="rounded-circle me-2"
          />
          <strong class="text-primary">{{
            firebaseUser?.displayName ?? t("title.not_sign_in")
          }}</strong>
        </div>
        <ul
          id="sidebar-dropdown-user"
          class="dropdown-menu shadow"
          :class="showDropdownUser ? 'show' : ''"
        >
          <!-- <li><div class="dropdown-item">New project...</div></li>
          <li><hr class="dropdown-divider" /></li> -->
          <li v-if="!firebaseUser" @click="signIn">
            <div class="dropdown-item">{{ t("title.sign_in") }}</div>
          </li>
          <li v-if="firebaseUser" @click="signOut">
            <div class="dropdown-item">{{ t("title.sign_out") }}</div>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

const { signInWithGoogle, signOutUser } = useFirebaseAuth();
const { useFirebaseUser } = useStates();
const firebaseUser = useFirebaseUser();

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const route = useRoute();

const classByRouteName = (routeName: string) => {
  return route.name === routeName ? "active" : "text-primary";
};

const pages = computed(() =>
  Object.values(JsonDataBundle.sideMenus).filter(
    (page) => page.anonymous || firebaseUser.value
  )
);

// -------------------- Dropdown --------------------
const showDropdownUser = ref(false);
const signIn = () => {
  signInWithGoogle();
};

const signOut = () => {
  signOutUser();
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    #sidebar {
      height: 100dvh;
      overflow: auto;
    }

    // ------------------ Sidebar DropdownUser ------------------
    #sidebar-dropdown-user {
      bottom: 5rem;
      border-radius: 0.75rem;
      border: none;
      background-color: lighten(map-get($colors, bg-primary), 4) !important;
      box-shadow: 0 0 1rem #00000050;

      li * {
        font-weight: 500;
        background-color: transparent !important;
        color: map-get($colors, fg-primary) !important;
      }

      hr {
        background-color: rgba(map-get($colors, fg-secondary), 50%) !important;
      }
    }
  }
}
</style>
