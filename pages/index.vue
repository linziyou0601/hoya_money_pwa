<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppFloatingHeader />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 px-4 m-0">
      <div class="main-area">
        <div class="mb-4">
          <div>
            <img
              :src="JsonDataBundle.imageMap['assets/icon.png']"
              class="mx-2"
              height="100"
            />
          </div>
        </div>

        <div class="mt-4 mb-2">
          <span class="fs-h2 fw-700 text-content">{{ t("app_name") }}</span>
        </div>

        <div class="mt-2 mb-4">
          <span class="text-slogen fs-h5 fw-400 text-content">{{ t("message.home_page_slogen") }}</span>
        </div>

        <div class="my-4">
          <button class="btn button action-button" @click="signIn" v-if="!firebaseUser">
            {{ t("title.sign_in") }}
          </button>
          <button class="btn button action-button" @click="startToUse" v-if="firebaseUser">
            {{ t("title.starting_to_use") }}
          </button>
        </div>
      </div>
    </div>

    <CopyrightFooter />
  </div>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";

const { signInWithGoogle } = useFirebaseAuth();
const { useFirebaseUser } = useStates();
const firebaseUser = useFirebaseUser();

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const signIn = () => {
  signInWithGoogle();
};
const startToUse = () => {
  navigateTo("/overview");
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .main-area {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }

    .text-slogen {
      text-align: justify;
      word-wrap: break-word;
      word-break: break-word;
    }

    .action-button {
      height: 2.5rem;
      padding: 0 1.5rem;
      border-radius: 1.25rem;
      border: 1px solid map-get($colors, fg-primary) !important;
      color: map-get($colors, fg-primary) !important;
    }
  }
}
</style>
