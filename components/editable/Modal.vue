<template>
  <div
    class="modal fade show"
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
              <div class="d-inline fs-h4 ms-3 me-2">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'arrow-left']"
                    @click="onClose"
                  />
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
              <div v-if="deleteBtn" class="d-inline fs-h4 ms-2 me-3">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'trash']"
                    @click="onDelete"
                  />
                </client-only>
              </div>
              <div class="d-inline fs-h4 ms-2 me-3">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'check']"
                    @click="onSubmit"
                  />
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
  <div class="modal-backdrop fade show"></div>
</template>

<script lang="ts" setup>
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const props = withDefaults(
  defineProps<{
    title: string;
    deleteBtn: boolean;
  }>(),
  {
    deleteBtn: false,
  }
);

const emit = defineEmits(["close-modal", "submit", "delete"]);

const onSubmit = () => {
  emit("submit");
};
const onDelete = () => {
  emit("delete");
};
const onClose = () => {
  emit("close-modal");
};
</script>

<style lang="scss" scoped>
:deep(.modal-fullscreen-sm-down .modal-body .modal-dialog .modal-body) {
  overflow-y: visible;
}
</style>