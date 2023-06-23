<template>
  <TemplateModal :modal-data="modalData">
    <div
      v-for="item in filteredItems"
      :key="item.value"
      class="d-grid gap-2 mb-2"
    >
      <button
        class="btn fw-700 dialog-btn-primary"
        @click="() => modalData.onItemSelected(item)"
      >
        {{ item.text }}
      </button>
    </div>
  </TemplateModal>
</template>

<script lang="ts" setup>
import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";

const props = withDefaults(
  defineProps<{
    modalData: ModalData;
  }>(),
  {}
);

const filteredItems: ComputedRef<ChoiceItem[]> = computed(() => {
  // items為空陣列時，不進行搜尋
  if (props.modalData.items === undefined || props.modalData.items.length === 0)
    return [];

  // searches為空字串時，不進行搜尋
  if (props.modalData.searches === "") return props.modalData.items;

  // 將searches字串以空白分隔，並轉為小寫
  // 搜尋items中的text及value，任一個有符合所有搜尋字串，即回傳true
  const searchList = props.modalData.searches
    .split(" ")
    .map((search) => search.toLowerCase());
  return props.modalData.items.filter((item) =>
    [item.text?.toLowerCase() ?? "", item.value?.toLowerCase() ?? ""].some(
      (value) => searchList.every((search) => value.includes(search))
    )
  );
});
</script>
