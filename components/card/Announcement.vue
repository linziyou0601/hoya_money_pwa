<template>
  <div class="card-layout">
    <div class="card-slot-layout">
      <div class="col mx-2 my-1">
        <div class="main-announce-row">
          <div class="announce-type-col">
            <span class="announce-type">{{ announcement.type }}</span>
          </div>
          <div class="announce-title-col">
            <SlidableFontRow
              :text-style="'text-content fs-h5 lh-4 fw-700'"
              :content="announcement.title ?? ''"
            />
          </div>
        </div>

        <div class="secondary-announce-row">
          <span class="announce-date">
            {{ Utils.yyyyMMddTextFilter(announcement.startDate) }}
            -
            {{ Utils.yyyyMMddTextFilter(announcement.endDate) }}
          </span>
          <span class="announce-level" :class="announcement.level.toLowerCase()">{{ announcement.level }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";
import Announcement from "~/models/db/eo/announcement";


const props = withDefaults(
  defineProps<{
    announcement: Announcement;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .main-announce-row {
      margin-bottom: 0.25rem;
      display: flex;
      align-items: center;
      justify-content: center;

      .announce-type-col {
        padding-right: 0.5rem;
        display: flex;
        flex-direction: column;

        .announce-type {
          padding: 0.1rem 0.75rem;
          font-size: 0.75rem;
          font-weight: 500;
          color: map-get($colors, fg-content) !important;
          border-radius: 0.75rem;

          background-color: map-get($colors, announce-type-bg) !important;
          border: 1px solid map-get($colors, announce-type-bg) !important;
        }
      }

      .announce-title-col {
        display: flex;
        flex-direction: column;
        flex-grow: 1;
      }
    }

    .secondary-announce-row {
      display: flex;
      align-items: center;
      font-size: 0.75rem;
      font-weight: 400;

      .announce-date {
        margin-left: 0.25rem;
        color: map-get($colors, fg-gray) !important;
      }

      .announce-level {
        margin-left: 0.5rem;
        padding: 0.1rem 0.75rem;
        border-radius: 0.75rem;

        @each $level in ("normal", "moderate", "high", "critical") {
          &.#{$level} {
            color: map-get($colors, announce-level-#{$level});
            border: 1px solid map-get($colors, announce-level-#{$level});
          }
        }
      }
    }
  }
}
</style>
