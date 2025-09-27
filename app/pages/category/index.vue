<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    v-model:selected-transaction-id-value="selectedTransactionId"
    :header-title="headerTitle"
    :show-detail="showCategoryDetail"
    :detail-layout-class="showCategoryDetail ? 'md:glass md:rounded-lg' : ''"
  >
    <template #header-left>
      <UButton v-if="showCategoryDetail && !isSubcategoryEditing" variant="ghost" size="sm" class="p-2" @click="handleBackClick">
        <UIcon name="i-heroicons-chevron-left-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #header-right>
      <template v-if="!isSubcategoryEditing">
        <UButton v-if="showDeleteButton" variant="ghost" color="error" size="sm" class="p-2" @click="handleDeleteCategory">
          <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
        </UButton>
        <UButton v-if="showSaveButton" variant="ghost" size="sm" class="p-2" @click="handleSaveCategory">
          <UIcon name="i-heroicons-check-solid" class="w-5 h-5" />
        </UButton>
        <UButton v-if="showEditButton" variant="ghost" size="sm" class="p-2" @click="handleEditCategory">
          <UIcon name="i-heroicons-pencil-solid" class="w-5 h-5" />
        </UButton>
        <UButton v-if="showAddButton" variant="ghost" size="sm" class="p-2" :class="showCategoryDetail ? 'hidden md:block' : ''" @click="handleAddCategory">
          <UIcon name="i-heroicons-plus-solid" class="w-5 h-5" />
        </UButton>
      </template>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-4 top-nav-spacing">
        <!-- Category Overview -->
        <div class="flex flex-col gap-2">
          <div class="grid grid-cols-3 gap-2">
            <div
              class="glass rounded-xl glass-hoverable cursor-pointer flex flex-col items-center justify-center p-2"
              :class="{ active: activeTab === '支出' }"
              @click="activeTab = '支出'"
            >
              <p class="text-2xs text-muted">{{ $t('category.expense') }}</p>
              <p class="text-lg font-bold text-amount-negative">{{ expenseCategories.length }}</p>
            </div>
            <div
              class="glass rounded-xl glass-hoverable cursor-pointer flex flex-col items-center justify-center p-2"
              :class="{ active: activeTab === '收入' }"
              @click="activeTab = '收入'"
            >
              <p class="text-2xs text-muted">{{ $t('category.income') }}</p>
              <p class="text-lg font-bold text-amount-success">{{ incomeCategories.length }}</p>
            </div>
            <div
              class="glass rounded-xl glass-hoverable cursor-pointer flex flex-col items-center justify-center p-2"
              :class="{ active: activeTab === '轉移' }"
              @click="activeTab = '轉移'"
            >
              <p class="text-2xs text-muted">{{ $t('category.transfer') }}</p>
              <p class="text-lg font-bold text-primary-500">{{ transferCategories.length }}</p>
            </div>
          </div>
        </div>

        <!-- Category List -->
        <template v-if="categories.length > 0">
          <draggable
            v-model="categories"
            item-key="id"
            class="flex-1 flex flex-col gap-2 bottom-nav-spacing"
            handle=".handle"
            :delay="200"
            @change="handleMoveCategoryOrder"
          >
            <template #item="{ element }">
              <CardCategory
                :category="element"
                :selected="selectedCategory?.id === element.id"
                :mergeable="true"
                :moveable="true"
                @click="handleCategoryClick(element)"
                @merge="handleMergeCategory(element)"
              />
            </template>
          </draggable>
        </template>
        <template v-else>
          <div class="flex-1 flex flex-col gap-2 justify-center items-center bottom-nav-spacing">
            <UIcon name="i-heroicons-tag-solid" class="w-16 h-16 text-muted" />
            <p class="text-muted">{{ $t('category.no_categories') }}</p>
          </div>
        </template>
      </div>
    </template>

    <template #detail>
      <div v-if="showCategoryEdit" class="flex flex-col h-full">
        <!-- Category Info Section -->
        <div class="border-b border-default">
          <PanelCategoryEdit
            :editable="!isSubcategoryEditing"
            :model-value="selectedCategory ?? {}"
            @update:model-value="selectedCategory = $event"
          />
        </div>
        
        <!-- Subcategories Section -->
        <div class="flex-1 p-4 overflow-y-auto">
          <div class="flex justify-between items-center pb-2 px-2">
            <UButton v-if="isSubcategoryEditing" variant="ghost" size="sm" class="p-1" @click="handleBackClick">
              <UIcon name="i-heroicons-chevron-left-solid" class="w-4 h-4" />
            </UButton>
            <h3 class="text-lg font-semibold">{{ $t('category.subcategory') }}</h3>
            <div class="flex items-center gap-2">
              <UButton v-if="isSubcategoryEditing" variant="ghost" size="sm" class="p-1" @click="handleAddSubcategory">
                <UIcon name="i-heroicons-plus-solid" class="w-4 h-4" />
              </UButton>
              <UButton v-if="!isSubcategoryEditing" variant="ghost" size="sm" class="p-1" @click="isSubcategoryEditing = true">
                <UIcon name="i-heroicons-pencil-solid" class="w-4 h-4" />
              </UButton>
            </div>
          </div>
          
          <draggable
            v-if="subcategories.length > 0" 
            v-model="subcategories"
            item-key="id"
            class="flex flex-col gap-2 bottom-inner-nav-spacing"
            handle=".handle"
            :delay="200"
            @change="handleMoveSubcategoryOrder"
          >
            <template #item="{ element }">
              <CardSubcategory
                :subcategory="element"
                :moveable="true"
                :editable="isSubcategoryEditing"
                :selected="false"
                @edit="handleSubcategoryClick"
                @delete="handleDeleteSubcategory"
              />
            </template>
          </draggable>
          <div v-else class="flex flex-col items-center justify-center py-8 text-center">
            <UIcon name="i-heroicons-tag-solid" class="w-12 h-12 text-muted mb-2" />
            <p class="text-muted text-sm">{{ $t('category.no_subcategories') }}</p>
          </div>
        </div>
      </div>
      <PanelCategoryInfo
        v-else-if="showCategoryDetail"
        :category="(selectedCategory as Category)"
        :date="atMoment"
        @select-transaction="selectedTransactionId = $event"
      />
      <template v-else>
        <div class="flex flex-col gap-2 justify-center items-center h-full">
          <UIcon name="i-heroicons-tag-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('category.no_selected_category') }}</p>
        </div>
      </template>
    </template>
  </MainContentLayout>

  <!-- Subcategory Modal -->
  <TemplateModal
    v-if="showSubcategoryModal"
    :icon="selectedSubcategory?.id ? 'i-heroicons-pencil-solid' : 'i-heroicons-plus-solid'"
    :title="selectedSubcategory?.id ? $t('category.edit_subcategory') : $t('category.add_subcategory')"
    :actions="[
      {
        label: $t('common.cancel'),
        icon: 'i-heroicons-x-mark-solid',
        color: 'gray',
        onClick: () => {
          selectedSubcategory = null
        }
      },
      {
        label: $t('common.save'),
        icon: 'i-heroicons-check-solid',
        color: 'blue',
        onClick: handleSaveSubcategory
      }
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <UInput 
          v-model="selectedSubcategory!.name" 
          :placeholder="$t('category.name')"
          :ui="{  base: 'ring-input! text-center' }" 
        />
      </div>
    </template>
  </TemplateModal>

  <!-- Choice Merge Category Modal -->
  <ChoiceCategoryModal
    v-if="showMergeCategoryModal"
    :exclude-ids="[pendingMergeSourceCategoryId!]"
    :include-groups="[pendingMergeSourceCategory?.group!]"
    :show-subcategory="false"
    :model-value="pendingMergeCategoryId ?? undefined"
    @update:model-value="selectMergeCategory"
    @close="showMergeCategoryModal = false"
  />

  <!-- Category Merge Modal -->
  <DialogBaseYesNoModal
    v-if="pendingMergeSourceCategory && pendingMergeCategory"
    :icon="'i-heroicons-arrow-path-solid'"
    :title="$t('category.confirm_merge_category')"
    main-action-color="red"
    @cancel="handleCancelMergeCategory"
    @confirm="handleConfirmMergeCategory"
  >
    <div class="flex flex-col gap-2">
      <CardCategory :category="pendingMergeSourceCategory" :selected="false" />
      <div class="flex items-center justify-center">
        <UIcon name="i-heroicons-arrow-down-solid" class="w-8 h-8 text-primary" />
      </div>
      <CardCategory :category="pendingMergeCategory" :selected="false" />
    </div>
  </DialogBaseYesNoModal>
</template>

<script lang="ts" setup>
import { CardCategory } from '#components';
import { useI18n } from 'vue-i18n';
import draggable from "vuedraggable";
import type { Category, NewCategory, NewSubcategory, Subcategory } from '~/database/schemas';

const { locale, t: $t } = useI18n()
const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

const { importDefaultCategories } = useDatabase()
const { currentLedger } = useLedgers()
const {
  allCategoryMap,
  allSubcategoryMap,
  add, update, remove,
  addChild, updateChild, removeChild,
  updateOrders, updateChildOrders,
  merge
} = useCategories()

// 頁面元資料
definePageMeta({
  layout: false
})

// ---------- App Data ----------
// 選中的交易資訊
const selectedTransactionId = ref<string | undefined>(undefined)

// ---------- Data ----------
// 頁面標題
const headerTitle = computed(() => {
  if (showCategoryEdit.value) {
    return selectedCategory.value?.id ? $t('category.category_edit') : $t('category.category_add')
  }
  return selectedCategory.value?.name ?? $t('pages.category')
})
// 目前日期
const atMoment = new Date()
// 目前選中的分頁
const activeTab = ref('支出')
// 分類列表
const categories: ComputedRef<Category[]> = computed(() => {
  return {
    '支出': expenseCategories.value,
    '收入': incomeCategories.value,
    '轉移': transferCategories.value
  }[activeTab.value] ?? []
})
// 支出分類
const expenseCategories = computed(() => 
  Object.values(allCategoryMap.value).filter(cat => cat.group === '支出').sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
)
// 收入分類
const incomeCategories = computed(() => 
  Object.values(allCategoryMap.value).filter(cat => cat.group === '收入').sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
)
// 轉移分類
const transferCategories = computed(() => 
  Object.values(allCategoryMap.value).filter(cat => cat.group === '轉移').sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
)

// ---------- Data for Detail ----------
// 選中的分類的子分類列表
const subcategories: ComputedRef<Subcategory[]> = computed(() => {
  if (!selectedCategory.value?.id) return []
  return Object.values(allSubcategoryMap.value).filter(sub => sub.categoryId === selectedCategory.value?.id)
})
// 選中的分類
const selectedCategory = ref<Partial<Category> | null>(null)
// 編輯狀態切換
const isEditing = ref(false)
// 是否顯示分類詳細資訊
const showCategoryDetail = computed(() => {
  return selectedCategory.value !== null
})
// 是否顯示分類編輯區域
const showCategoryEdit = computed(() => {
  return showCategoryDetail.value && isEditing.value
})
// 是否顯示新增按鈕
const showAddButton = computed(() => {
  return !showCategoryEdit.value
})
// 是否顯示編輯按鈕
const showEditButton = computed(() => {
  return showCategoryDetail.value && !!selectedCategory.value?.id && !isEditing.value
})
// 是否顯示儲存按鈕
const showSaveButton = computed(() => {
  return showCategoryEdit.value
})
// 是否顯示刪除按鈕
const showDeleteButton = computed(() => {
  return showCategoryEdit.value && !!selectedCategory.value?.id
})

// ---------- Data for Special Operations ----------
// 選中的待合併來源分類
const pendingMergeSourceCategoryId = ref<string | null>(null)
// 選中的待合併分類ID
const pendingMergeCategoryId = ref<string | null>(null)
// 選中的待合併來源分類
const pendingMergeSourceCategory = computed(() => {
  if (!pendingMergeSourceCategoryId.value) return null
  return allCategoryMap.value[pendingMergeSourceCategoryId.value]
})
// 選中的待合併分類
const pendingMergeCategory = computed(() => {
  if (!pendingMergeCategoryId.value) return null
  return allCategoryMap.value[pendingMergeCategoryId.value]
})
// 是否顯示選擇合併分類彈窗
const showMergeCategoryModal = ref(false)

// ---------- Data for Detail Modal ----------
// 是否編輯子分類
const isSubcategoryEditing = ref(false)
// 選中的子分類
const selectedSubcategory = ref<Partial<Subcategory> | null>(null)
// 是否顯示子分類新增彈窗
const showSubcategoryModal = computed(() => {
  return selectedSubcategory.value !== null
})

// ---------- Functions for Master ----------
/**
 * 點擊返回按鈕
 */
const handleBackClick = (): void => {
  if (isSubcategoryEditing.value) {
    handleResetSubcategoryClick()
  } else {
    selectedCategory.value = null
    isEditing.value = false
  }
}

/**
 * 點擊分類
 * @param category 點擊的分類
 */
const handleCategoryClick = (category: Partial<Category>): void => {
  if (isEditing.value || isSubcategoryEditing.value) {
    showNotify({ text: 'common.please_finish_editing' })
    return
  }
  selectedCategory.value = {
    id: category.id,
    ledgerId: category.ledgerId ?? currentLedger.value?.id,
    name: category.name ?? '',
    group: category.group ?? '支出',
    iconPath: category.iconPath ?? 'assets/accounts/coins.png',
    iconColor: category.iconColor ?? '#00aec4',
    order: category.order ?? -1,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  }
  handleResetSubcategoryClick()
}

/**
 * 新增分類
 */
const handleAddCategory = (): void => {
  handleCategoryClick({})
  isEditing.value = true
}

/**
 * 編輯分類
 */
const handleEditCategory = (): void => {
  isEditing.value = true
}

/**
 * 儲存分類
 */
const handleSaveCategory = async (): Promise<void> => {
  try {
    // 檢查並拋出錯誤
    if (!selectedCategory.value?.name) {
      throw new Error('category.please_set_name')
    }

    // 儲存分類
    showLoading()
    if (selectedCategory.value?.id) {
      await update(selectedCategory.value.id!, selectedCategory.value)
    } else {
      await add(selectedCategory.value as NewCategory)
    }
    selectedCategory.value = null
    isEditing.value = false
    handleResetSubcategoryClick()
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 刪除分類
 */
const handleDeleteCategory = async (): Promise<void> => {
  isEditing.value = false
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: $t('category.confirm_delete_category', { name: selectedCategory.value?.name }),
    mainActionColor: 'red',
    confirmAction: async () => {
      if (selectedCategory.value?.id) {
        try {
          showLoading()
          await remove(selectedCategory.value.id)
          selectedCategory.value = null
          handleResetSubcategoryClick()
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideYesNo()
          hideLoading()
        }
      }
    }
  })
}


// ---------- Functions for Special Operations ----------
/**
 * 移動分類順序
 */
const handleMoveCategoryOrder = async (event: { moved: { element: Category, oldIndex: number, newIndex: number } }): Promise<void> => {
  if (!event.moved) return;
  // 取得oldIndex和newIndex
  const oldIndex = event.moved.oldIndex
  const newIndex = event.moved.newIndex
  // 原始順序
  const orders = categories.value.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((category, index) => ({
    id: category.id,
    order: index
  }))
  // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
  orders.splice(newIndex, 0, orders.splice(oldIndex, 1)[0]!);
  // 重新排序
  let orderIndex = 1;
  const newOrders = orders.map((order) => {
    order.order = orderIndex++;
    return order
  })
  // 更新順序
  try {
    showLoading()
    await updateOrders(newOrders)
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 合併分類
 */
const handleMergeCategory = async (category: Category): Promise<void> => {
  pendingMergeSourceCategoryId.value = category.id
  showMergeCategoryModal.value = true
}

/**
 * 選擇要合併的分類
 */
const selectMergeCategory = (categoryId: string | string[]): void => {
  pendingMergeCategoryId.value = (categoryId as string) ?? null
  showMergeCategoryModal.value = false
}

/**
 * 取消合併分類
 */
const handleCancelMergeCategory = async (): Promise<void> => {
  pendingMergeSourceCategoryId.value = null
  pendingMergeCategoryId.value = null
}

/**
 * 確認合併分類
 */
const handleConfirmMergeCategory = async (): Promise<void> => {
  if (pendingMergeSourceCategoryId.value && pendingMergeCategoryId.value) {
    try {
      showLoading()
      await merge(pendingMergeSourceCategoryId.value, pendingMergeCategoryId.value)
      pendingMergeSourceCategoryId.value = null
      pendingMergeCategoryId.value = null
    } catch (error) {
      const msg = String(error instanceof Error ? error.message : error)
      showNotify({ text: msg })
    } finally {
      hideLoading()
    }
  }
}


// ---------- Functions for Detail ----------
/**
 * 重置子分類的編輯狀態
 */
const handleResetSubcategoryClick = (): void => {
  selectedSubcategory.value = null
  isSubcategoryEditing.value = false
}

/**
 * 點擊子分類
 */
const handleSubcategoryClick = (subcategory: Partial<Subcategory>): void => {
  if (!isSubcategoryEditing.value) {
    return;
  }
  selectedSubcategory.value = {
    id: subcategory.id,
    name: subcategory.name ?? '',
    order: subcategory.order ?? -1,
    categoryId: subcategory.categoryId ?? selectedCategory.value?.id,
    createdAt: subcategory.createdAt,
    updatedAt: subcategory.updatedAt,
  }
}

/**
 * 新增子分類
 */
const handleAddSubcategory = (): void => {
  if (!isSubcategoryEditing.value) {
    return;
  }
  handleSubcategoryClick({})
}

/**
 * 儲存子分類
 */
const handleSaveSubcategory = async (): Promise<void> => {
  if (!isSubcategoryEditing.value) {
    return;
  }
  try {
    // 檢查並拋出錯誤
    if (!selectedSubcategory.value?.name) {
      throw new Error('category.please_set_subcategory_name')
    }

    // 儲存子分類
    showLoading()
    if (selectedSubcategory.value?.id) {
      await updateChild(selectedSubcategory.value.id, selectedSubcategory.value)
    } else {
      await addChild(selectedSubcategory.value as NewSubcategory)
    }
    selectedSubcategory.value = null
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 刪除子分類 - 點擊刪除按鈕
 */
const handleDeleteSubcategory = async (subcategory: Subcategory): Promise<void> => {
  if (!isSubcategoryEditing.value) {
    return;
  }
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: $t('category.confirm_delete_subcategory', { name: subcategory?.name }),
    mainActionColor: 'red',
    confirmAction: async () => {
      if (!isSubcategoryEditing.value) {
        return;
      }
      if (subcategory?.id) {
        try {
          showLoading()
          await removeChild(subcategory!.id)
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideLoading()
          hideYesNo()
        } 
      }
    }
  })
}

/**
 * 移動子分類順序
 */
const handleMoveSubcategoryOrder = async (event: { moved: { element: Subcategory, oldIndex: number, newIndex: number } }): Promise<void> => {
  if (!event.moved) return;
  // 取得oldIndex和newIndex
  const oldIndex = event.moved.oldIndex
  const newIndex = event.moved.newIndex
  // 原始順序
  const orders = subcategories.value.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((subcategory, index) => ({
    id: subcategory.id,
    order: index
  }))
  // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
  orders.splice(newIndex, 0, orders.splice(oldIndex, 1)[0]!);
  // 重新排序
  let orderIndex = 1;
  const newOrders = orders.map((order) => {
    order.order = orderIndex++;
    return order
  })
  // 更新順序
  try {
    showLoading()
    await updateChildOrders(newOrders)
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

// ---------- Life Cycles ----------
// 當狀態為空時，詢問是否要匯入預設分類
watch([
  () => allCategoryMap.value,
], () => {
  const currentLedgerId = currentLedger.value?.id
  if (Object.values(allCategoryMap.value).length === 0 && currentLedgerId) {
    showYesNo({
      text: 'category.import_default_categories',
      mainActionColor: 'blue',
      confirmAction: async () => {
        await importDefaultCategories(currentLedgerId, locale.value)
        hideYesNo()
      },
      cancelAction: () => {
        hideYesNo()
      }
    })
  }
}, { immediate: true })
</script>