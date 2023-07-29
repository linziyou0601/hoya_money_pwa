<template>
  <TemplateModal :top-modal="true" :modal-data="modalData">
    <div class="col m-0">
      <div class="d-flex justify-content-center">
        <span class="announce-type">{{ announcement.type }}</span>
        <span class="announce-level" :class="announcement.level.toLowerCase()">{{ announcement.level }}</span>
      </div>

      <div class="d-flex justify-content-center mt-2">
        <span class="announce-date">
          {{ Utils.yyyyMMddTextFilter(announcement.startDate) }}
          -
          {{ Utils.yyyyMMddTextFilter(announcement.endDate) }}
        </span>
      </div>

      <div class="d-flex justify-content-center">
        <div class="col-10"><hr /></div>
      </div>

      <div class="d-flex">
        <div class="announce-content">
          {{ announcement.content ?? "" }}
        </div>
      </div>
    </div>
  </TemplateModal>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import ModalData from "~/models/modal_data";
import Announcement from "~/models/db/eo/Announcement";

const props = withDefaults(
  defineProps<{
    announcement: Announcement;
    onClose: () => void;
  }>(),
  {}
);

const modalData = computed(() =>
  new ModalData()
    .withTitle(props.announcement.title ?? "")
    .withOnModalClose(props.onClose)
);
</script>

<style lang="scss" scoped>
.about-text {
  word-wrap: break-word;
  word-break: break-word;
  white-space: pre-wrap;
}
</style>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {

    .announce-type {
      padding: 0.1rem 0.75rem;
      font-size: 0.75rem;
      font-weight: 500;
      color: map-get($colors, fg-content) !important;
      border-radius: 0.75rem;

      background-color: map-get($colors, announce-type-bg) !important;
      border: 1px solid map-get($colors, announce-type-bg) !important;
    }

    .announce-level {
      margin-left: 0.5rem;
      padding: 0.1rem 0.75rem;
      font-size: 0.75rem;
      font-weight: 500;
      border-radius: 0.75rem;

      @each $level in ("normal", "moderate", "high", "critical") {
        &.#{$level} {
          color: map-get($colors, announce-level-#{$level});
          border: 1px solid map-get($colors, announce-level-#{$level});
        }
      }
    }

    .announce-date {
      margin-left: 0.25rem;
      font-size: 0.75rem;
      font-weight: 500;
      color: map-get($colors, fg-gray) !important;
    }

    .announce-content {
      padding: 0 0.75rem;
      word-wrap: break-word;
      word-break: break-word;
      white-space: pre-wrap;
    }
  }
}
</style>
