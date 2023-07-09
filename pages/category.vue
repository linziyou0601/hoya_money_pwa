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
    <div class="row flex-grow-1 m-0 px-2 py-3">
      <div class="col-12 p-0 m-0">
        <!-- Segemented - CategoryGroup -->
        <SlidingSegmentedRow
          class="mb-3 mx-1"
          :current-value="categoryGroup"
          :children="categoryGroupItems"
          :on-value-changed="(val) => (categoryGroup = val ?? categoryGroup)"
        />

        <!-- View - CategoryGroupList -->
        <div class="row mx-0 px-1 list-view">
          <div class="col-12 p-0 m-0">
            <draggable
              class="row mx-0 g-1 g-md-2"
              v-model="appDataBundle.getGroupedCategories()[categoryGroup]"
              handle=".handle"
              @change="doMoveCategoryOrder"
              item-key="id"
            >
              <template #item="{ element }">
                <div class="col-12 col-md-6 col-lg-4 col-xl-3">
                  <CardCategory
                    class="mb-1 cursor-pointer"
                    :category="element"
                    :on-merge="onMergeCategory"
                    @click="() => openEditCategoryModal(element)"
                  />
                </div>
              </template>
            </draggable>
          </div>
        </div>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />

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
      :on-submit="doSubmitCategory"
      :on-delete="!!currentCategory.id ? () => onConfirmDeleteCategory : undefined"
      :on-close-modal="() => (showEditiableCategoryModal = false)"
    >
      <EditableCategorySlot :category="currentCategory" />
    </EditableModal>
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
import Category from "~/models/db/category";
import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";
import GroupItem from "~/models/group_item";
import DefaultCategoryItem from "~/models/default_category_item";

// -------------------- 頁面全域 --------------------
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");
const onShowQuestionToDoModal = inject<
  (title: string, noAction: () => void, yesAction: () => void) => void
>("onShowQuestionToDoModal");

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

// -------------------- Segmented Data List --------------------
const categoryGroup: Ref<string> = ref("支出");
const categoryGroupItems: ComputedRef<GroupItem[]> = computed(() =>
  Object.values(JsonDataBundle.categoryGroupItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);

// -------------------- 建立/編輯類別 --------------------
const currentCategory = reactive<Category>(new Category());
const showEditiableCategoryModal = ref(false);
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
  showLoadingModal!.value = false;
  showEditiableCategoryModal.value = false;
  doGetAllData();
};

// -------------------- 確認刪除帳戶視窗 --------------------
const doDeleteCategory = async () => {
  // 刪除類別
  showLoadingModal!.value = true;
  await useApiPost(Category.API_DELETE, {
    category: currentCategory.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableCategoryModal.value = false;
  doGetAllData();
};
const onConfirmDeleteCategory: () => void = () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_category"),
    doDeleteCategory
  );
};

// -------------------- 確認合併類別 --------------------
const doMergeCategory: (from: string, to: string) => void = async (from, to) => {
  // 合併類別
  showLoadingModal!.value = true;
  await useApiPost(Category.API_MERGE, {
    fromId: from,
    toId: to,
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showChooseModal.value = false;
  doGetAllData();
};
const onConfirmMergeCategory: (from: string, to: string) => void = (from, to) => {
  onShowConfirmToDoModal?.(
    t("message.confirm_merge_category"),
    () => doMergeCategory(from, to)
  );
}
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal: () => void = () => {
  showChooseModal.value = false;
};
const onMergeCategory = (category: Category) => {
  if (!!!category.id) return;
  const categoryItems: ChoiceItem[] = appDataBundle.value.getGroupedCategories()[categoryGroup.value]
    .filter((item) => item.id !== category.id)
    .map((item) => {
      return {
        value: item.id,
        text: item.name,
      };
    });
  choiceModalData
    .withIcon(["fas", "down-left-and-up-right-to-center"])
    .withTitle(t("dialog_title.merging_to"))
    .withItems(categoryItems)
    .withOnItemSelected((item) => onConfirmMergeCategory(category.id!, item.value))
    .withOnModalClose(closeChooseModal)
  showChooseModal.value = true;
};

// -------------------- 是否匯入預設類別 --------------------
const defaultCategoryItemList: ComputedRef<DefaultCategoryItem[]> = computed(
  () =>
    Object.values(JsonDataBundle.defaultCategoryItemList).map((item) =>
      item.withLocale(locale.value)
    )
);
const doConfirmImportCategory = async () => {
  // 匯入類別
  const defaultCategories: Category[] = defaultCategoryItemList.value.map(
    (item) =>
      Category.fromDefulatCategoryItem(item).putUid(firebaseUser.value?.uid)
  );
  showLoadingModal!.value = true;
  await useApiPost(Category.API_IMPORT_DEFAULT, {
    categories: defaultCategories.map((item) => item.toJsonWithChildren()),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  doGetAllData();
};
const onConfirmImportCategory: () => void = () => {
  onShowQuestionToDoModal?.(
    t("message.confirm_import_category"),
    () => {},
    doConfirmImportCategory
  );
};

onMounted(() => {
  if (
    !appDataBundle.value.userData.user_id ||
    appDataBundle.value.categories.length > 0
  )
    return;
  onConfirmImportCategory();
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

// -------------------- Text Formatter --------------------
const categoryGroupTextFilter: (value: string) => string = (value: string) => {
  return Utils.categoryGroupTextFilter(categoryGroupItems.value, value);
};
</script>

<style lang="scss" scoped>
.list-view {
  height: calc(100dvh - 150px);
  overflow-y: auto;
}
</style>
