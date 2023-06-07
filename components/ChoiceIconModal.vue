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
          </div>

          <!-- Modal body -->
          <div id="items-panel" class="row">
            <div
              class="grid-container"
              :style="`grid-template-columns: repeat(auto-fill, ${size});`"
            >
              <div
                v-for="(item, index) in modalData.items"
                :key="index"
                class=""
              >
                <ColorableIcon
                  class="cursor-pointer"
                  :iconPath="item.value"
                  :backgroundColor="backgroundColor"
                  :size="size"
                  @click="modalData.onItemSelected(item)"
                />
              </div>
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
import JsonDataBundle from "~/models/json_data_bundle";
import ChoiceModalData from "~/models/choice_modal_data";
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

const props = withDefaults(defineProps<{
  modalData: ChoiceModalData,
  backgroundColor: string,
}>(), {
  backgroundColor: "bg-primary",
});

const size = "70px";

// -------------------- Choose Data List --------------------
props.modalData.items = JsonDataBundle.accountIcons
  .map((icon) => {
    return { text: icon, value: icon };
  })
  .concat(
    JsonDataBundle.colorableIcons.map((icon) => {
      return { text: icon, value: icon };
    })
  );
</script>

<style lang="scss" scoped>
#items-panel {
  max-height: 50dvh;
  overflow-y: auto;
  overflow-x: hidden;

  .grid-container {
    display: grid;
    justify-content: space-around;
    grid-gap: 20px;
  }
}
.dialog-icon-style {
  margin: -3.5rem auto 0.5rem auto;
}
</style>