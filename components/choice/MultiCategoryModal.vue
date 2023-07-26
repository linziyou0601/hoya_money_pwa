<template>
  <TemplateModal :modal-data="modalData">
    <div class="col-12 mx-0">
      <div v-for="(category, index) in filteredCategories" :key="index">
        <!-- -------------------- 主類別 -------------------- -->
        <div class="d-flex align-items-center">
          <CardCategory
            class="mb-2 cursor-pointer"
            :class="{
              'selected-border': selectedCategoryIds.includes(category.id ?? ''),
              'category-disabled': isPartialSelected(category),
            }"
            :category="category"
            :hide-reorder="true"
            @click="() => onCategorySelected(category)"
          />
          <div
            v-if="isPartialSelected(category)"
            class="mb-2 ms-2 text-gray category-disabled-icon"
          >
            <client-only>
              <font-awesome-icon :icon="['fas', 'ban']" />
            </client-only>
          </div>
        </div>

        <!-- -------------------- 子類別清單 -------------------- -->
        <template v-if="!selectedCategoryIds.includes(category.id ?? '')">
          <div
            v-for="(subCategory, index) in getFilteredSubs(category)"
            :key="index"
            class="d-flex align-items-center"
            @click="() => onSubCategorySelected(subCategory)"
          >
            <div
              class="mb-2 me-2 text-gray sub-category-icon"
              :class="{
                'selected-border': selectedCategoryIds.includes(
                  subCategory.id ?? ''
                ),
              }"
            >
              <client-only>
                <font-awesome-icon :icon="['fas', 'shapes']" />
              </client-only>
            </div>
            <CardSubCategory
              class="mb-2 cursor-pointer"
              :class="{
                'selected-border': selectedCategoryIds.includes(
                  subCategory.id ?? ''
                ),
              }"
              :name="subCategory.name"
            />
          </div>
        </template>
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
import Category from "~/models/db/eo/category";
import SubCategory from "~/models/db/eo/sub_category";

// -------------------- 頁面全域 --------------------
const confirmMessageText = inject<Ref<string>>("confirmMessageText");

const props = withDefaults(
  defineProps<{
    selectedCategoryIds?: string[];
    disabledCategoryIds?: string[];
    onConfirmed: (categoryIds: string[]) => void;
    onClose: () => void;
  }>(),
  {}
);

const selectedCategoryIds = reactive<string[]>(
  (props.selectedCategoryIds ?? []).filter((id) => db.value.categoryDao.checkExists(id))
);

const filteredCategories = computed(() => {
  return Object.values(db.value.categoryDao.getGrouped())
    .flat()
    .filter(
      (category) => 
        // 除了disabled清單的主類別不存在外，子類別也必須存在
        !(props.disabledCategoryIds ?? []).includes(category.id ?? "")
        && getFilteredSubs(category).length > 0
    );
});

const getFilteredSubs = (category: Category) => {
  return category.getSubCategoryWithNoSub(t).filter((item) => {
    return !(props.disabledCategoryIds ?? []).includes(item.id ?? "");
  });
};

const isPartialSelected = (category: Category) => {
  return category.getSubCategoryWithNoSub(t).some((item) => {
    return (props.disabledCategoryIds ?? []).includes(item.id ?? "");
  });
};

// -------------------- Choose Modal --------------------
const modalData = reactive(
  new ModalData()
    .withTitle(t("dialog_title.choose_category"))
    .withIcon(["fas", "shapes"])
    .withActions([
      {
        text: t("title.confirm"),
        style: "action-btn-primary",
        onClick: () => {
          props.onConfirmed(selectedCategoryIds);
        },
      },
    ])
);

const onCategorySelected = (category: Category) => {
  // 如果disable清單有主類別，則不可選擇
  if (isPartialSelected(category)) {
    confirmMessageText!.value = t("message.category_selected_by_others");
    return;
  }

  // 如果是主類別，則取消選擇所有子類別
  getFilteredSubs(category).map((item) => item.id).forEach((id) => {
    if (selectedCategoryIds.includes(id ?? "")) {
      selectedCategoryIds.splice(selectedCategoryIds.indexOf(id ?? ""), 1);
    }
  });

  // 將主類別 id 加入/移除 selectedCategoryIds
  if (selectedCategoryIds.includes(category.id ?? "")) {
    selectedCategoryIds.splice(selectedCategoryIds.indexOf(category.id ?? ""), 1);
  } else {
    selectedCategoryIds.push(category.id ?? "");
  }
};

const onSubCategorySelected = (subCtg: SubCategory) => {
  // 如果是子類別，則取消選擇所有主類別
  const categoryId = subCtg.category_id ?? "";
  if (selectedCategoryIds.includes(categoryId)) {
    selectedCategoryIds.splice(selectedCategoryIds.indexOf(categoryId), 1);
  }

  // 將子類別 id 加入/移除 selectedCategoryIds
  if (selectedCategoryIds.includes(subCtg.id ?? "")) {
    selectedCategoryIds.splice(selectedCategoryIds.indexOf(subCtg.id ?? ""), 1);
  } else {
    selectedCategoryIds.push(subCtg.id ?? "");
  }
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .selected-border {
      border: 2px solid rgba(map-get($colors, fg-primary), 50%) !important;
    }

    .category-disabled {
      background-color: rgba(map-get($colors, bg-secondary), 50%) !important;
    }

    .category-disabled-icon {
      width: 75px;
      height: 65px;
      display: flex;
      justify-content: center;
      align-items: center;
      border-radius: 0.75rem;
      background-color: rgba(map-get($colors, bg-secondary), 50%);
    }

    .sub-category-icon {
      width: 60px;
      height: 50px;
      display: flex;
      justify-content: center;
      align-items: center;
      border-radius: 0.75rem;
      background-color: rgba(map-get($colors, bg-secondary), 75%);
    }
  }
}
</style>
