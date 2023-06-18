<template>
  <div class="container-fluid px-0">
    <div class="row p-0 m-0">
      <div class="col-12 p-0 m-0 justify-content-center align-items-center">
        <!-- Category Icon -->
        <div class="row mx-0 mb-3">
          <div class="position-relative">
            <ColorableIcon
              class="cursor-pointer"
              :iconPath="category.iconPath"
              :backgroundColor="category.iconColor"
              @click="openChooseIconModal"
            />
            <div class="icon-color-picker">
              <input type="color" v-model="category.iconColor" />
            </div>
          </div>
        </div>

        <!-- Input - Name -->
        <InputWithTagRow class="mb-2">
          <input
            type="text"
            :placeholder="t('title.category.name')"
            v-model="category.name"
          />
        </InputWithTagRow>

        <!-- ListView - SubCategories -->
        <div class="row mx-0 mt-3">
          <div class="col-6 fs-h6 fw-500 text-secondary text-start py-0 ps-3 mb-2">
            {{ t("title.category.sub_category") }}
          </div>
          <div class="col-6 fs-h6 fw-500 text-secondary text-end py-0 pe-3 mb-2">
            <client-only>
              <font-awesome-icon
                class="mx-auto cursor-pointer text-secondary"
                :icon="['fas', 'plus']"
                @click="openCreateSubCategoryModal"
              />
            </client-only>
          </div>
          <div id="sub-category-panel" class="col-12 p-0 m-0">
            <draggable
              v-model="category.subCategories"
              delay="200"
              item-key="id"
            >
              <template #item="{ element }">
                <CardSubCategory
                  class="mb-2 lh-1 cursor-pointer"
                  :name="element.name"
                  :on-edit="() => openEditSubCategoryModal(element)"
                  :on-delete="() => doDeleteSubCategory(element)"
                />
              </template>
            </draggable>
          </div>
        </div>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseIconModal -->
    <ChoiceIconModal
      v-if="showChooseIconModal"
      :modal-data="choiceIconModalData"
      :background-color="category.iconColor"
    />

    <!-- SubCategoryInputModal -->
    <TemplateModal
      v-if="showEditableSubCategoryModal"
      :modal-data="subCategoryEditableModalData"
    >
      <div class="col text-center">
        <InputWithTagRow>
          <input
            type="text"
            :placeholder="t('title.category.name')"
            v-model="currentSubCategory.name"
          />
        </InputWithTagRow>
      </div>
    </TemplateModal>
  </div>
</template>

<script lang="ts" setup>
import draggable from "vuedraggable";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import ModalData from "~/models/modal_data";
import Category from "~/models/category";
import SubCategory from "~/models/sub_category";
import ChoiceItem from "~/models/choice_item";

const confirmMessageText = inject<Ref<string>>("confirmMessageText");

const props = withDefaults(
  defineProps<{
    category: Category;
  }>(),
  {}
);

// -------------------- Choose Modal --------------------
// iconPath
const choiceIconModalData = reactive(new ModalData());
const showChooseIconModal = ref(false);
const onIconSelected = (item: ChoiceItem) => {
  props.category.iconPath = item.value ?? props.category.iconPath;
  showChooseIconModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const openChooseIconModal = () => {
  choiceIconModalData
  .withIcon(["fas", "marker"])
  .withTitle(t("dialog_title.choose_icon"))
  .withOnItemSelected(onIconSelected)
  .withOnModalClose(() => showChooseIconModal.value = false)
  showChooseIconModal.value = true;
};

// -------------------- SubCategory --------------------
const currentSubCategory = reactive(new SubCategory());
const showEditableSubCategoryModal = ref(false);
const closeEditableSubCategoryModal = () => {
  showEditableSubCategoryModal.value = false;
};
const openCreateSubCategoryModal = () => {
  currentSubCategory.cloneFrom(new SubCategory());
  showEditableSubCategoryModal.value = true;
};
const openEditSubCategoryModal = (subCategory: SubCategory) => {
  currentSubCategory.cloneFrom(subCategory);
  showEditableSubCategoryModal.value = true;
};
const doSubmitSubCategory = () => {
  // 檢查資料
  const message = currentSubCategory.validate(t);
  if (message) return confirmMessageText!.value = message;

  // 檢查id不存在的話，判斷為新增，否則為更新
  if (!currentSubCategory.id) {
    // 檢查name是否存在於刪除列表
    const deletedIndex = props.category.deleteSubCategories.findIndex(
      (item) => item.name === currentSubCategory.name
    );
    // 若存在則從刪除列表pop回來，否則新增
    if (deletedIndex >= 0) {
      props.category.subCategories.push(props.category.deleteSubCategories.splice(deletedIndex, 1)[0]);
    } else {
      props.category.subCategories.push(new SubCategory().cloneFrom(currentSubCategory).withSwitchTempId());
    }
  } else {
    // 檢查id存在的話，判斷為更新
    const toUpdateSubCategory = props.category.subCategories.find(item => item.id === currentSubCategory.id);
    if (toUpdateSubCategory) {
      toUpdateSubCategory.name = currentSubCategory.name;
    }
  }
  showEditableSubCategoryModal.value = false;
};
const doDeleteSubCategory = (element: SubCategory) => {
  // 檢查id存在的話，判斷為刪除
  const index = props.category.subCategories.findIndex(item => item.id === element.id);
  const deleteSubCategory = props.category.subCategories.splice(index, 1)[0];
  if (!deleteSubCategory.id?.startsWith("temp_")) {
    props.category.deleteSubCategories.push(deleteSubCategory);
  }
};
const subCategoryEditableModalData = reactive(
  new ModalData()
    .withTitle(t("title.category.sub_category"))
    .withIcon(["fas", "shapes"])
    .withActions([
  {
    text: t("title.cancel"),
    style: "action-btn-primary",
    onClick: closeEditableSubCategoryModal,
  },
  {
    text: t("title.confirm"),
    style: "action-btn-primary",
    onClick: doSubmitSubCategory,
  },
]));
</script>

<style lang="scss" scoped>
.icon-color-picker {
  position: absolute;
  margin-top: -90px;
  left: calc(50% - 45px);
  // 左測 = (100% - Icon.width) / 2 = Icon的最左側
}
#sub-category-panel {
  max-height: 30dvh;
  overflow-y: auto;
}
</style>
