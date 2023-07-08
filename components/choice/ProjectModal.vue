<template>
  <TemplateModal :modal-data="modalData">
    <div class="col-12 mx-0">
      <div
        v-for="(project, index) in filteredProjectList"
        :key="index"
      >
        <CardProject
          class="mb-2 cursor-pointer"
          :project="project"
          :selected-date="selectedDate"
          @click="
            () =>
              modalData.onItemSelected({
                value: project.id,
                text: project.name,
              })
          "
        />
      </div>
    </div>
  </TemplateModal>
</template>
  
<script lang="ts" setup>
import ModalData from "~/models/modal_data";

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useAppDataBundle } = useStates();
const appDataBundle = useAppDataBundle();

import ChoiceItem from "~/models/choice_item";
import Project from "~/models/db/project";

const props = withDefaults(
  defineProps<{
    selectedDate?: Date;
    onItemSelected: (project: Project | null) => void;
  }>(),
  {}
);

const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.choose_project"))
    .withIcon(["fas", "wallet"])
    .withShowSearch(true)
    .withSearches("")
    .withOnItemSelected((item: ChoiceItem) => {
      const project: Project | undefined = filteredProjectList.value.find((project) => project.id === item.value);
      props.onItemSelected(project ?? null);
    })
    .withOnNullItemSelected(() => {
      props.onItemSelected(null);
    })
);

const filteredProjectList: ComputedRef<Project[]> = computed(() => {
  const list = (appDataBundle.value.getGroupedProjects(props.selectedDate)["進行中"] ?? []);

  // items為空陣列時，不進行搜尋
  if (list === undefined || list.length === 0)
    return [];

  // searches為空字串時，不進行搜尋
  if (modalData.searches === '')
      return list;

  // 將searches字串以空白分隔，並轉為小寫
  // 搜尋items中的text及value，任一個有符合所有搜尋字串，即回傳true
  const searchList = modalData.searches.split(' ').map((search) => search.toLowerCase());
  return list.filter((item) =>
    searchList.every((search) => (item.name?.toLowerCase() ?? '').includes(search))
  );
});
</script>
  