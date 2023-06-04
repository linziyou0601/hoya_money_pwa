<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content content-bg-color">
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
          </div>

          <!-- Modal body -->
          <div id="items-panel" class="row ios-scrollbar">
            <div class="mb-3">
              <!--search input-->
              <input type="text" class="search-input" :placeholder="$t('title.search')" v-model="modalData.searches" />
            </div>
            <div
              v-for="item in modalData.filteredItems()"
              :key="item.value"
              class="d-grid gap-2 mb-2"
            >
              <button
                class="btn btn-dialog-primary fw-700"
                @click="modalData.onItemSelected(item)"
              >
                {{ item.text }}
              </button>
            </div>
          </div>

          <!-- Close Button -->
          <div class="row">
            <div
              class="cursor-pointer close-btn mt-3"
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

const props = defineProps({
  modalData: {
    type: ChoiceModalData,
    required: true,
  },
});
</script>

<style lang="scss" scoped>
#items-panel {
  max-height: 50dvh;
  overflow-y: auto;
}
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