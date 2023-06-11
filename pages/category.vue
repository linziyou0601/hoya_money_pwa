<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader
        class="d-block d-md-none"
        :on-back-click="() => navigateTo('/setting')"
        :header-icons="headerButtonList"
      />
      <AppHeader class="d-none d-md-block" :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-4">
      <div class="col-12 p-0 m-0">
        <!-- Segemented - CategoryGroup -->
        <div class="row mb-3 mx-1">
          <SlidingSegmented
            :current-value="categoryGroup"
            :children="categoryGroupItems"
            :on-value-changed="(val) => (categoryGroup = val ?? categoryGroup)"
          />
        </div>

        <!-- View - CategoryGroupList -->
        <div class="row mx-0 px-1 list-view">
          <div class="col-12 p-0 m-0">
            <draggable
              class="row mx-0 g-2"
              v-model="appDataBundle.getGroupedCategories()[categoryGroup]"
              handle=".handle"
              @change="doMoveCategoryOrder"
              item-key="id"
            >
              <template #item="{ element }">
                <div class="col-12 col-md-6 col-lg-4 col-xl-3">
                  <CardCategory
                    class="cursor-pointer"
                    :category="element"
                    @click="openEditCategoryModal(element)"
                  />
                </div>
              </template>
            </draggable>
          </div>
        </div>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- EditiableCategoryModal -->
    <EditableModal
      v-if="showEditiableCategoryModal"
      :title="
        t(
          !!currentCategory.id
            ? 'title.category.edit'
            : 'title.category.create',
          { category: categoryGroupTextFilter(categoryGroup) }
        )
      "
      :deleteBtn="!!currentCategory.id"
      @submit="doSubmitCategory"
      @delete="openConfirmDeleteCategoryModal"
      @close-modal="closeEditiableCategoryModal"
    >
      <EditableCategorySlot :category="currentCategory" />
    </EditableModal>

    <!-- ConfirmDeleteCategoryModal -->
    <MessageModal
      v-if="showConfirmDeleteCategoryModal"
      :message="t('message.confirm_delete_category')"
      :modal-data="confirmDeleteCategoryModalData"
    />

    <!-- ConfirmImportCategoryModal -->
    <MessageModal
      v-if="showConfirmImportCategoryModal"
      :message="t('message.confirm_import_category')"
      :modal-data="confirmImportCategoryModalData"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"]
})

import draggable from "vuedraggable";

import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const { useFirebaseUser, useAppDataBundle } = useStates();
const firebaseUser = useFirebaseUser();
const appDataBundle = useAppDataBundle();

import HeaderIcon from "~/models/header_icon";
import Category from "~/models/category";
import CategoryGroupItem from "~/models/category_group_item";
import ModalData from "~/models/modal_data";
import AppDataBundle from "~/models/app_data_bundle";
import DefaultCategoryItem from "~/models/default_category_item";

const { useApiPost } = useApi();

const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");

// -------------------- Segmented Data List --------------------
const categoryGroup: Ref<string> = ref("支出");
const categoryGroupItems: CategoryGroupItem[] = Object.values(
  JsonDataBundle.categoryGroupItemMap
).map((item) => item.withLocale(locale.value));

// -------------------- Text Formatter --------------------
const categoryGroupTextFilter: (value: string) => string = (value: string) => {
  const found = categoryGroupItems.find((item) => item.value === value);
  return found?.text ?? "";
};

// -------------------- 取得所有資料 --------------------
const doGetAllData = async () => {
  appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {})
  );
};

// -------------------- 拖動排序 --------------------
const doMoveCategoryOrder = async (event: any) => {
  if (!event.moved) return;
  appDataBundle.value.updateGroupedCategoryOrder(
    event.moved.element.id,
    event.moved.oldIndex,
    event.moved.newIndex
  );
  // 更新排序
  showLoadingModal!.value = true;
  await useApiPost(Category.API_UPDATE_ORDER, {
    categories: appDataBundle.value.categories.map((category) =>
      category.putUid(firebaseUser.value?.uid).toJson()
    ),
  });
  showLoadingModal!.value = false;
};

// -------------------- 建立/編輯類別 --------------------
const currentCategory = reactive<Category>(new Category());
const showEditiableCategoryModal = ref(false);
const closeEditiableCategoryModal = () => {
  showEditiableCategoryModal.value = false;
};
const openCreateCategoryModal = () => {
  currentCategory.cloneFrom(new Category());
  showEditiableCategoryModal.value = true;
};
const openEditCategoryModal = (category: Category) => {
  currentCategory.cloneFrom(category);
  showEditiableCategoryModal.value = true;
};
const doSubmitCategory = async () => {
  // 檢查資料
  const message = currentCategory.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 設定子類別排序
  let orderIndex = 1;
  currentCategory.subCategories.forEach((item) => {
    item.putUid(firebaseUser.value?.uid);
    item.order = orderIndex++;
    item.withSwitchTempId();
  });
  // 建立/編輯類別
  showLoadingModal!.value = true;
  await useApiPost(Category.API_UPSERT, {
    category: currentCategory
      .putGroup(categoryGroup.value)
      .putUid(firebaseUser.value?.uid)
      .toJson(),
    deleteSubCategoryIds: currentCategory.deleteSubCategories.map(
      (item) => item.id
    ),
    upsertSubCategories: currentCategory.subCategories.map((item) =>
      item.toJson()
    ),
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showEditiableCategoryModal.value = false;
};

// -------------------- 確認刪除帳戶視窗 --------------------
const showConfirmDeleteCategoryModal = ref(false);
const closeConfirmDeleteCategoryModal = () => {
  showConfirmDeleteCategoryModal.value = false;
};
const openConfirmDeleteCategoryModal = () => {
  showConfirmDeleteCategoryModal.value = true;
};
const doDeleteCategory = async () => {
  // 刪除類別
  showLoadingModal!.value = true;
  await useApiPost(Category.API_DELETE, {
    category: currentCategory.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showEditiableCategoryModal.value = false;
  showConfirmDeleteCategoryModal.value = false;
};
const confirmDeleteCategoryModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "exclamation-triangle"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: closeConfirmDeleteCategoryModal,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-accent",
        onClick: doDeleteCategory,
      },
    ])
);

// -------------------- 是否匯入預設類別 --------------------
const defaultCategoryItemList: DefaultCategoryItem[] = Object.values(
  JsonDataBundle.defaultCategoryItemList
).map((item) => item.withLocale(locale.value));
const showConfirmImportCategoryModal = ref(false);
const closeConfirmImportCategoryModal = () => {
  showConfirmImportCategoryModal.value = false;
};
const openConfirmImportCategoryModal = () => {
  showConfirmImportCategoryModal.value = true;
};
const doConfirmImportCategory = async () => {
  // 匯入類別
  const defaultCategories: Category[] = defaultCategoryItemList.map((item) =>
    Category.fromDefulatCategoryItem(item).putUid(firebaseUser.value?.uid)
  );
  showLoadingModal!.value = true;
  await useApiPost(Category.API_IMPORT_DEFAULT, {
    categories: defaultCategories.map((item) => item.toJsonWithChildren()),
  });
  // 重新取得所有資料
  doGetAllData();
  showLoadingModal!.value = false;
  showConfirmImportCategoryModal.value = false;
};
const confirmImportCategoryModalData = computed(() =>
  new ModalData()
    .withTitle(t("title.confirm"))
    .withIcon(["fas", "question-circle"])
    .withActions([
      {
        text: t("title.cancel"),
        style: "action-btn-primary",
        onClick: closeConfirmImportCategoryModal,
      },
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: doConfirmImportCategory,
      },
    ])
);
onMounted(() => {
  if (
    !appDataBundle.value.user.user_id ||
    appDataBundle.value.categories.length > 0
  )
    return;
  openConfirmImportCategoryModal();
});

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "plus"],
    onClick: openCreateCategoryModal,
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
