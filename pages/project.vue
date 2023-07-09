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
            class="row mx-0 mb-1 g-1 g-md-2"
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
                  @click="() => openViewPanelProjectModal(element)"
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
      :on-submit="doSubmitProject"
      :on-delete="!!currentProject.id ? () => onConfirmDeleteProject() : undefined"
      :on-close-modal="() => (showEditiableProjectModal = false)"
    >
      <EditableProjectSlot :project="currentProject" />
    </EditableModal>

    <!-- ViewPanelRangedTxnInfoModal -->
    <ViewPanelRangedTxnInfoModal
      v-if="showViewPanelProjectModal"
      :ranged-txn-info-interface="currentProject"
      :on-edit="!!currentProject.id ? openEditProjectModal : undefined"
      :on-txn-change="onTxnChange"
      :on-close-modal="() => (showViewPanelProjectModal = false)"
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
const { useApiPost, useExRate } = useApi();
const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import AppDataBundle from "~/models/db/app_data_bundle";
import HeaderIcon from "~/models/header_icon";
import Project from "~/models/db/project";
import GroupItem from "~/models/group_item";

// -------------------- 頁面全域 --------------------
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");

const doGetAllData = async () => {
  showLoadingModal!.value = true;
  await appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {}),
    useExRate(),
    t
  );
  showLoadingModal!.value = false;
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
const projectGroupItems: ComputedRef<GroupItem[]> = computed(() =>
  Object.values(JsonDataBundle.projectGroupItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);

// -------------------- 顯示專案資訊視窗 --------------------
const currentProject = reactive<Project>(new Project());
const showViewPanelProjectModal = ref(false);
const openViewPanelProjectModal = (project: Project) => {
  currentProject.cloneFrom(project);
  showViewPanelProjectModal.value = true;
};
const onTxnChange = async () => {
  await doGetAllData();
  const project: Project | undefined = currentProject.id ? appDataBundle.value.projectMap[currentProject.id] : undefined;
  if (project) {
    currentProject.cloneFrom(project);
  }
};

// -------------------- 建立/編輯專案 --------------------
const showEditiableProjectModal = ref(false);
const openCreateProjectModal = () => {
  currentProject.cloneFrom(new Project());
  showEditiableProjectModal.value = true;
};
const openEditProjectModal = () => {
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
  showLoadingModal!.value = false;
  showViewPanelProjectModal.value = false;
  showEditiableProjectModal.value = false;
  doGetAllData();
};

// -------------------- 確認刪除專案視窗 --------------------
const doDeleteProject = async () => {
  // 刪除專案
  showLoadingModal!.value = true;
  await useApiPost(Project.API_DELETE, {
    project: currentProject.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showViewPanelProjectModal.value = false;
  showEditiableProjectModal.value = false;
  doGetAllData();
};
const onConfirmDeleteProject: () => void = () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_project"),
    doDeleteProject
  );
};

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

// -------------------- Text Formatter --------------------
const projectGroupTextFilter: (value: string) => string = (value: string) => {
  return Utils.projectGroupTextFilter(projectGroupItems.value, value);
};
</script>

<style lang="scss" scoped>
.list-view {
  height: calc(100dvh - 150px);
  overflow-y: auto;
}
</style>
