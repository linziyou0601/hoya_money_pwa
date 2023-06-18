<template>
  <TemplateModal :modal-data="modalData">
    <div
      class="grid-container"
      :style="`grid-template-columns: repeat(auto-fill, ${size});`"
    >
      <div v-for="(item, index) in modalData.items" :key="index" class="">
        <ColorableIcon
          class="cursor-pointer"
          :iconPath="item.value"
          :backgroundColor="backgroundColor"
          :size="size"
          @click="() => modalData.onItemSelected(item)"
        />
      </div>
    </div>
  </TemplateModal>
</template>

<script lang="ts" setup>
import JsonDataBundle from "~/models/json_data_bundle";
import ModalData from "~/models/modal_data";

const props = withDefaults(
  defineProps<{
    modalData: ModalData;
    accountIcon?: boolean;
    backgroundColor: string;
    size?: string | null;
  }>(),
  {
    backgroundColor: "bg-primary",
  }
);

const size = computed(() => {
  return props.size ?? "65px";
});

// -------------------- Choose Data List --------------------
props.modalData.items = [
  ...(props.accountIcon ? JsonDataBundle.accountIconItems : JsonDataBundle.typeIconItems),
  ...JsonDataBundle.colorableIconItems,
];
</script>

<style lang="scss" scoped>
.grid-container {
  display: grid;
  justify-content: space-around;
  grid-gap: 10px;
}
</style>