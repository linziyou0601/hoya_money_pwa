<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content bg-primary frosted-glass alpha-75">
        <div class="modal-body p-4">
          <slot />

          <div v-if="specialAction" class="row mt-3">
            <div
              class="col mx-2 btn action-btn-default-value fw-500"
              @click="specialAction"
            >
              {{ specialActionText }}
            </div>
          </div>

          <div class="row mt-3">
            <div class="col mx-2 btn action-btn-primary fw-700" @click="cancel">
              {{ t("title.cancel") }}
            </div>
            <div
              class="col mx-2 btn action-btn-primary fw-700"
              @click="confirm"
            >
              {{ t("title.confirm") }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="modal-backdrop fade show"></div>
</template>

<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const props = withDefaults(
  defineProps<{
    cancel: () => void;
    confirm: () => void;
    specialAction?: () => void;
    specialActionText?: string;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .action-btn-default-value {
      background-color: map-get($colors, bg-secondary) !important;
      color: map-get($colors, fg-primary) !important;
      border-radius: 0.75rem;
      border: none;
    }
  }
}
</style>
