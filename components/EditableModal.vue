<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content content-bg-color-lighten">
        <div class="modal-body">
          <!-- Modal Header -->
          <div class="row justify-content-center align-items-center mb-3">
            <!-- left toolbar -->
            <div class="col text-start">
              <div class="d-inline fs-h4 ms-2 me-3">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'arrow-left']"
                    @click="onClose()"
                  />
                </client-only>
              </div>
            </div>

            <!-- center title -->
            <div class="col-auto">
              <h5 class="modal-title text-center fw-700 text-title fs-h3">{{ title }}</h5>
            </div>

            <!-- right toolbar -->
            <div class="col text-end">
              <div v-if="deleteBtn" class="d-inline fs-h4 ms-3 me-2">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'trash']"
                    @click="onDelete()"
                  />
                </client-only>
              </div>
              <div class="d-inline fs-h4 ms-3 me-2">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'check']"
                    @click="onSubmit()"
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
const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  deleteBtn: {
    type: Boolean,
    required: false,
    default: false,
  },
});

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
