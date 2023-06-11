<template>
  <div
    class="modal fade show"
    :class="keyboardData.keybaordModalOffsetClass"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content bg-primary">
        <div class="modal-body">
          <!-- Header -->
          <div class="row">
            <!-- Avatar Icon -->
            <div v-if="modalData.icon" class="avatar-icon dialog-icon-style">
              <client-only>
                <font-awesome-icon class="mx-auto" :icon="modalData.icon" />
              </client-only>
            </div>

            <!-- Modal Header -->
            <h5 class="modal-title text-center fw-900 mb-3">
              {{ modalData.title }}
            </h5>

            <!--search input-->
            <div v-if="modalData.showSearch" class="mb-3">
              <input type="text" class="search-input" :placeholder="t('title.search')" v-model="modalData.searches" />
            </div>
          </div>

          <!-- Modal body -->
          <div id="items-panel" class="row">
            <div
              v-for="item in modalData.filteredItems()"
              :key="item.value"
              class="d-grid gap-2 mb-2"
            >
              <button
                class="btn fw-700 dialog-btn-primary"
                @click="modalData.onItemSelected(item)"
              >
                {{ item.text }}
              </button>
            </div>
          </div>

          <!-- Close Button -->
          <div class="row">
            <div
              class="cursor-pointer mt-3 dialog-btn-close"
              @click="modalData.onModalClose()"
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
  <div class="modal-backdrop fade show"></div>
</template>

<script lang="ts" setup>
import ChoiceModalData from "~/models/choice_modal_data";
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(defineProps<{
  modalData: ChoiceModalData,
}>(), {});
</script>

<style lang="scss" scoped>
#items-panel {
  max-height: 50dvh;
  overflow-y: auto;
}
.dialog-icon-style {
  margin: -3.5rem auto 0.5rem auto;
}
</style>