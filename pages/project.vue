<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <div class="col-12 p-0 m-0">
        <div
          v-for="(
            projectList, projectKey
          ) in appDataBundle.getGroupedProjects()"
          :key="projectKey"
        >
          <div class="row mx-3 mb-1">
            <div class="col fs-h6 fw-500 text-secondary p-0">
              {{ projectGroupTextFilter(projectKey.toString()) }}
            </div>
          </div>
          <draggable
            class="row mx-0 mb-1 g-1"
            :list="projectList"
            delay="200"
            @change="doMoveProjectOrder"
            item-key="id"
          >
            <template #item="{ element }">
              <div class="col-12 col-md-6">
                <CardProject
                  class="mb-1 cursor-pointer"
                  :project="element"
                  @click="() => openEditProjectModal(element)"
                />
              </div>
            </template>
          </draggable>
        </div>
      </div>
      <CardBottomPlaceholder />
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter />
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- EditiableProjectModal -->
    <EditableModal
      v-if="showEditiableProjectModal"
      :title="
        t(!!currentProject.id ? 'title.project.edit' : 'title.project.create')
      "
      :deleteBtn="!!currentProject.id"
      @submit="doSubmitProject"
      @delete="openConfirmDeleteProjectModal"
      @close-modal="closeEditiableProjectModal"
    >
      <EditableProjectSlot :project="currentProject" />
    </EditableModal>

    <!-- ConfirmDeleteProjectModal -->
    <MessageModal
      v-if="showConfirmDeleteProjectModal"
      :message="t('message.confirm_delete_project')"
      :modal-data="confirmDeleteProjectModalData"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";
import draggable from "vuedraggable";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import AppDataBundle from "~/models/app_data_bundle";
import ModalData from "~/models/modal_data";
import HeaderIcon from "~/models/header_icon";
import Project from "~/models/project";
import GroupItem from "~/models/group_item";

const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");

// -------------------- 取得所有資料 --------------------
const doGetAllData = async () => {
  appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {})
  );
};

// -------------------- 拖動排序 --------------------
const doMoveProjectOrder = async (event: any) => {
  if (!event.moved) return;
  appDataBundle.value.updateGroupedProjectOrder(
    event.moved.element.id,
    event.moved.oldIndex,
    event.moved.newIndex
  );
  // 更新排序
  showLoadingModal!.value = true;
  await useApiPost(Project.API_UPDATE_ORDER, {
    projects: appDataBundle.value.projects.map((project) =>
      project.putUid(firebaseUser.value?.uid).toJson()
    ),
  });
  showLoadingModal!.value = false;
};

// -------------------- Choose Data List --------------------
const projectGroupItems: GroupItem[] = Object.values(
  JsonDataBundle.projectGroupItemMap
).map((item) => item.withLocale(locale.value));

// -------------------- Text Formatter --------------------
const projectGroupTextFilter: (value: string) => string = (value: string) => {
  return Utils.projectGroupTextFilter(projectGroupItems, value);
};

// -------------------- 建立/編輯專案 --------------------
const currentProject = reactive<Project>(new Project());
const showEditiableProjectModal = ref(false);
const closeEditiableProjectModal = () => {
  showEditiableProjectModal.value = false;
};
const openCreateProjectModal = () => {
  currentProject.cloneFrom(new Project());
  showEditiableProjectModal.value = true;
};
const openEditProjectModal = (project: Project) => {
  currentProject.cloneFrom(project);
  showEditiableProjectModal.value = true;
};
const doSubmitProject = async () => {
  // 檢查資料
  const message = currentProject.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 建立/編輯專案
  showLoadingModal!.value = true;
  await useApiPost(Project.API_UPSERT, {
    project: currentProject.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showEditiableProjectModal.value = false;
};

// -------------------- 確認刪除專案視窗 --------------------
const showConfirmDeleteProjectModal = ref(false);
const closeConfirmDeleteProjectModal = () => {
  showConfirmDeleteProjectModal.value = false;
};
const openConfirmDeleteProjectModal = () => {
  showConfirmDeleteProjectModal.value = true;
};
const doDeleteProject = async () => {
  // 刪除專案
  showLoadingModal!.value = true;
  await useApiPost(Project.API_DELETE, {
    project: currentProject.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showEditiableProjectModal.value = false;
  showConfirmDeleteProjectModal.value = false;
};
const confirmDeleteProjectModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "exclamation-triangle"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: closeConfirmDeleteProjectModal,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-accent",
        onClick: doDeleteProject,
      },
    ])
);

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "plus"],
    onClick: openCreateProjectModal,
  },
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doGetAllData,
  },
];
</script>

<style lang="scss" scoped>
.list-view {
  height: calc(100dvh - 150px);
  overflow-y: auto;
}
</style>
