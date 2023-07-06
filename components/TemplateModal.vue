<template>
  <div
    class="modal fade show"
    :class="`${keyboardData.keybaordModalOffsetClass} ${
      topModal ? 'topModal' : ''
    }`"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content bg-primary frosted-glass alpha-75">
        <div class="modal-body">
          <!-- Header -->
          <div class="row">
            <!-- Avatar Icon -->
            <div v-if="modalData.icon" class="dialog-icon-style">
              <client-only>
                <font-awesome-icon class="mx-auto" :icon="modalData.icon" />
              </client-only>
            </div>

            <!-- Modal Header -->
            <h5
              v-if="modalData.title"
              class="modal-title text-content text-center fw-900 mb-3"
            >
              {{ modalData.title }}
            </h5>

            <!--search input-->
            <div v-if="modalData.showSearch" class="mb-3">
              <input
                type="text"
                class="search-input"
                :placeholder="t('title.search')"
                v-model="modalData.searches"
              />
            </div>
          </div>

          <!-- Modal body -->
          <div id="items-panel" class="row">
            <slot />
          </div>

          <!-- Actions Button -->
          <div v-if="modalData.actions" class="row flex-nowrap mt-4">
            <div
              v-for="(action, index) in modalData.actions"
              :key="index"
              class="col mx-2 btn fw-700"
              :class="action.style"
              @click="action.onClick"
            >
              {{ action.text }}
            </div>
          </div>

          <!-- Null Select Button -->
          <div v-if="modalData.onNullItemSelected" class="row mb-2">
            <div
              class="cursor-pointer mt-3 dialog-btn-no-select"
              @click="modalData.onNullItemSelected"
            >
              {{ t('title.select_none') }}
            </div>
          </div>

          <!-- Close Button -->
          <div v-if="modalData.onModalClose" class="row mb-2">
            <div
              class="cursor-pointer mt-3 dialog-btn-close"
              @click="modalData.onModalClose"
            >
              <client-only>
                <font-awesome-icon
                  class="mx-auto cursor-pointer"
                  :icon="['fas', 'xmark']"
                />
              </client-only>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div
    class="modal-backdrop fade show"
    :class="topModal ? 'topModal' : ''"
  ></div>
</template>
  
  <script lang="ts" setup>
import ModalData from "~/models/modal_data";
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    topModal?: boolean;
    modalData: ModalData;
  }>(),
  {}
);
</script>
  
<style lang="scss" scoped>
#items-panel {
  max-height: 50dvh;
  overflow-y: auto;
}
.dialog-icon-style {
  margin: -3.5rem auto 0.5rem auto;
}
.topModal {
  &.modal {
    z-index: 99999997;
  }
  &.modal-backdrop {
    z-index: 99999996;
  }
}

:deep .modal-dialog .modal-content:has(.modal-body .modal-dialog .modal-body) {
  -webkit-backdrop-filter: unset !important;
  backdrop-filter: unset !important;
}
</style>
