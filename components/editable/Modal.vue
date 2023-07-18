<template>
  <div
    class="topModal modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered modal-fullscreen-sm-down">
      <div class="modal-content bg-primary frosted-glass alpha-75">
        <div class="modal-body" :class="keyboardData.keybaordModalOffsetClass">
          <!-- Modal Header -->
          <div class="row justify-content-center align-items-center mb-3">
            <!-- left toolbar -->
            <div class="col p-0 m-0 text-start">
              <div class="d-inline fs-h4 ms-3 me-2 cursor-pointer" @click="onClose">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'arrow-left']"  />
                </client-only>
              </div>
            </div>

            <!-- center title -->
            <div class="col-auto p-0 m-0">
              <h5 class="modal-title text-content text-center fw-700 fs-h4">
                {{ title }}
              </h5>
            </div>

            <!-- right toolbar -->
            <div class="col p-0 m-0 text-end">
              <div v-if="onDelete" class="d-inline fs-h4 ms-2 me-3 cursor-pointer" @click="onDelete">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'trash']" @click="onDelete" />
                </client-only>
              </div>
              <div v-if="onSubmit" class="d-inline fs-h4 ms-2 me-3 cursor-pointer" @click="onSubmit">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'check']" />
                </client-only>
              </div>
            </div>
          </div>

          <!-- Modal body -->
          <div>
            <slot />
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="topModal modal-backdrop fade show"></div>
</template>

<script lang="ts" setup>
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const props = withDefaults(
  defineProps<{
    title: string;
    onSubmit?: () => void;
    onDelete?: () => void;
    onClose: () => void;
  }>(),
  {}
);
</script>

<style lang="scss" scoped>
.topModal {
  &.modal {
    z-index: 99999991;
  }
  &.modal-backdrop {
    z-index: 99999990;
  }
}

:deep(.modal-fullscreen-sm-down .modal-body .modal-dialog .modal-body) {
  overflow-y: visible;
}
</style>