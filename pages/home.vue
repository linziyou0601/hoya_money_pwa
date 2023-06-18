<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Calendar -->
    <div class="row m-0">
      <div class="col-12 mt-2">
        <Calendar :on-selected="onSelectedCalendarDate" />
      </div>
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <!-- Carousel Projects -->
      <div class="col-12 p-0 m-0">
        <div class="row mx-3 mb-1">
          <div class="col fs-h6 fw-500 text-secondary p-0">
            {{ t('title.home.ongoing_project') }}
          </div>
        </div>
        <CarouselRow ref="carouselProjectEl" class="mb-1">
          <CardProject
            v-for="(project, index) in carouselProjectList"
            :key="index"
            class="carousel-item cursor-pointer"
            :class="{ active: index === carouselProjectIndex }"
            :project="project"
            :selected-date="currentDate"
            @click="() => {}"
          />
        </CarouselRow>

        <div class="row flex-nowrap justify-content-center p-0 m-0">
          <div
            v-for="(_, index) in carouselProjectList"
            :key="index"
            class="col-auto text-center p-0 my-0"
          >
            <div
              class="carousel-project-indicator"
              :class="{ active: index === carouselProjectIndex }"
            />
          </div>
        </div>
      </div>
      <CardBottomPlaceholder />
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter />
    </div>
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import AppDataBundle from "~/models/app_data_bundle";
import ModalData from "~/models/modal_data";
import HeaderIcon from "~/models/header_icon";
import TxnHeader from "~/models/txn_header";

const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");

const currentDate = ref(new Date());
const onSelectedCalendarDate = (d: Date) => {
  currentDate.value = d;
  if (carouselProjectIndex.value >= carouselProjectList.value.length) {
    carouselProjectIndex.value = carouselProjectList.value.length - 1;
  }
};

// -------------------- 取得所有資料 --------------------
const doGetAllData = async () => {
  appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {})
  );
};

// -------------------- Carousel --------------------
const carouselProjectEl = ref();
const carouselProjectIndex = ref(0);
const carouselProjectList = computed(() => {
  return appDataBundle.value.getGroupedProjects(currentDate.value)["進行中"];
});
const swipeEventStart = ref(false);
const onSwipeCarouselProject = (e: any, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    carouselProjectIndex.value = Math.min(
      carouselProjectIndex.value + 1,
      carouselProjectList.value.length - 1
    );
  } else if (direction === "right") {
    carouselProjectIndex.value = Math.max(carouselProjectIndex.value - 1, 0);
  }
  setTimeout(() => {
    swipeEventStart.value = false;
  }, 200);
};
usePointerSwipe(carouselProjectEl, {
  onSwipeEnd: onSwipeCarouselProject,
});
useSwipe(carouselProjectEl, {
  onSwipeEnd: onSwipeCarouselProject,
});

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doGetAllData,
  },
];
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .carousel-project-indicator {
      width: 5px;
      height: 5px;
      margin: 0 2px;
      border-radius: 0.25rem;
      background-color: rgba(map-get($colors, fg-gray), 40%) !important;

      &.active {
        background-color: map-get($colors, fg-gray) !important;
      }
    }
  }
}
</style>