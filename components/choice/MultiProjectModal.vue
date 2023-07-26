<template>
  <TemplateModal :modal-data="modalData">
    <div class="col-12 mx-0">
      <div v-for="(project, index) in filteredProjects" :key="index">
        <CardProject
          class="mb-2 cursor-pointer"
          :class="{
            'selected-border': selectedProjectIds.includes(project.id ?? ''),
          }"
          :project="project"
          @click="() => onProjectSelected(project)"
        />
      </div>
    </div>
  </TemplateModal>
</template>
    
<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import ModalData from "~/models/modal_data";
import Project from "~/models/db/eo/project";

const props = withDefaults(
  defineProps<{
    selectedProjectIds?: string[];
    disabledProjectIds?: string[];
    onConfirmed: (projectIds: string[]) => void;
    onClose: () => void;
  }>(),
  {}
);

const selectedProjectIds = reactive<string[]>(
  (props.selectedProjectIds ?? []).filter((id) => !!db.value.projectDao.get(id))
);

const filteredProjects = computed(() => {
  return Object.values(db.value.projectDao.getGrouped())
    .flat()
    .filter(
      (project) => !(props.disabledProjectIds ?? []).includes(project.id ?? "")
    );
});

// -------------------- Choose Modal --------------------
const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.choose_project"))
    .withIcon(["fas", "wallet"])
    .withActions([
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => {
          props.onConfirmed(selectedProjectIds);
        },
      },
    ])
);

const onProjectSelected = (project: Project) => {
  if (selectedProjectIds.includes(project.id ?? "")) {
    selectedProjectIds.splice(selectedProjectIds.indexOf(project.id ?? ""), 1);
  } else {
    selectedProjectIds.push(project.id ?? "");
  }
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .selected-border {
      border: 2px solid rgba(map-get($colors, fg-primary), 50%) !important;
    }
  }
}
</style>
