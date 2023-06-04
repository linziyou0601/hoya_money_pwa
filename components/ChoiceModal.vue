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
          <!-- Avatar Icon -->
          <div v-if="icon" class="avatar-icon dialog-icon-style">
            <client-only>
              <font-awesome-icon class="mx-auto" :icon="icon" />
            </client-only>
          </div>

          <!-- Modal Header -->
          <h5 class="modal-title text-center fw-900 mb-3">{{ title }}</h5>

          <!-- Modal body -->
          <div
            v-for="item in items"
            :key="item.value"
            class="d-grid gap-2 mb-2"
          >
            <button
              class="btn btn-dialog-primary fw-700"
              @click="onClick(item)"
            >
              {{ item.text }}
            </button>
          </div>

          <!-- Close Button -->
          <div class="cursor-pointer close-btn mt-3" @click="onClose()">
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
  <div class="modal-backdrop fade show"></div>
</template>

<script lang="ts" setup>
import { ChoiceItem } from "~/types/choice_item";

const props = defineProps({
  icon: {
    type: Array as () => string[],
    required: false,
  },
  title: {
    type: String,
    required: false,
  },
  items: {
    type: Array as () => ChoiceItem[],
    required: true,
  },
});

const emit = defineEmits(["item-selected", "close-modal"]);

const onClick = (item: ChoiceItem) => {
  emit("item-selected", item);
};
const onClose = () => {
  emit("close-modal");
};
</script>

<style lang='scss' scoped>
.modal-content {
  border: none;
  border-radius: 1.5rem;
  box-shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.15);
}
.avatar-icon {
  width: 5rem;
  height: 5rem;
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  margin: -3.5rem auto 0.5rem auto;
}
.close-btn {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 1px solid #aaa;
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 0 auto;
  color: #aaa;
}
</style>