<template>
  <TemplateModal
    :icon="'i-heroicons-tag-solid'"
    :title="$t('select.select_category')"
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => emit('close')
      },
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <div v-for="groupedCategory in filteredGroupedCategories" :key="groupedCategory.group" class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <!-- Group Header -->
            <div class="flex items-center justify-between px-2">
              <h2 class="text-sm font-semibold">{{ groupedCategory.group }} ({{ groupedCategory.categories.length }})</h2>
            </div>

            <!-- Group Categories -->
            <template
              v-for="category in groupedCategory.categories" 
              :key="category.id"
            >
              <CardCategory
                :category="category"
                :selected="categoryIds?.includes(category.id) ?? false"
                :is-disabled="unselectableCategoryIds.includes(category.id)"
                @click="() => selectCategory(category)"
              />

              <template v-if="showSubcategory && !categoryIds?.includes(category.id) && filteredSubcategoryMap[category.id]">
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pl-12">
                  <div 
                    v-for="subcategory in filteredSubcategoryMap[category.id]"
                    :key="subcategory.id"
                  >
                    <CardSubcategory
                      :subcategory="subcategory"
                      :selected="categoryIds?.includes(subcategory.id) ?? false"
                      @click="() => selectSubcategory(subcategory)"
                    />
                  </div>
                </div>
              </template>
            </template>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { Category, Subcategory } from '~/database/schemas'

const { t: $t } = useI18n()
const { allCategoryMap, allSubcategoryMap } = useCategories()

interface GroupedCategory {
  group: string;
  categories: Category[];
}

// ---------- Properties ----------
interface Props {
  modelValue?: string | string[],
  date?: Date,
  multiSelect?: boolean,
  showSubcategory?: boolean,
  excludeIds?: string[],
  includeGroups?: string[]
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  date: () => getEndOfDate(),
  multiSelect: false,
  showSubcategory: true,
  excludeIds: () => [],
  includeGroups: () => []
});
const emit = defineEmits<{
  'update:modelValue': [modelValue: string | string[]]
  'close': []
}>();

// ---------- Data ----------
// 選擇的類別
const categoryIds = computed({
  get: () => props.modelValue,
  set: (value) => {
    if (props.multiSelect) {
      emit('update:modelValue', value as string[])
    } else {
      emit('update:modelValue', value as string)
    }
  }
})
// 類別分組順序
const groupOrderList = ['支出', '收入', '轉移']
// 類別分組
const groupedCategories: ComputedRef<GroupedCategory[]> = computed(() => {
  const grouped = Object.values(allCategoryMap.value).reduce((acc, category) => {
    const group = category.group ?? '轉移'
    if (!acc[group]) {
      acc[group] = []
    }
    acc[group].push(category)
    return acc
  }, {} as Record<string, Category[]>)

  return Object.entries(grouped).map(([group, categories]) => ({
    group,
    categories: categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }))
    .filter((groupedCategory) => !props.includeGroups.length || props.includeGroups.includes(groupedCategory.group))
    .sort((a, b) => groupOrderList.indexOf(a.group) - groupOrderList.indexOf(b.group)) ?? []
})
// 過濾排除的類別 (決定能不能顯示)
const filteredGroupedCategories = computed(() => {
  return groupedCategories.value.map((groupedCategory) => ({
    ...groupedCategory,
    categories: groupedCategory.categories.filter((category) => {
      // 當主類別沒被排除 且 主類別下任一子類沒被排除，主類別可顯示
      const subCategories = subcategoryMap.value[category.id] ?? []
      return !props.excludeIds.includes(category.id) &&
            (!subCategories.length || subCategories.some((subcategory) => !props.excludeIds.includes(subcategory.id)))
    })
  })).filter((groupedCategory) => groupedCategory.categories.length > 0)
})
// 不可直接選擇的主類 (決定能不能選)
const unselectableCategoryIds = computed(() => {
  // 當主類對應的子類中任一筆已被excluded或存在於modelValue中，主類就不能選
  return groupedCategories.value.map((groupedCategory) => groupedCategory.categories.filter((category) => {
    const subcategories = subcategoryMap.value[category.id] ?? []
    return subcategories.some((subcategory) => 
      props.excludeIds.includes(subcategory.id) || 
      (Array.isArray(categoryIds.value) ? categoryIds.value.includes(subcategory.id) : false)
    )
  }).map((category) => category.id)).flat()
})
// 子類別分組
const subcategoryMap: ComputedRef<Record<string, Subcategory[]>> = computed(() => {
  const grouped = Object.values(allSubcategoryMap.value).reduce((acc, subcategory) => {
    acc[subcategory.categoryId ?? ''] ??= []
    acc[subcategory.categoryId ?? '']?.push(subcategory)
    return acc
  }, {} as Record<string, Subcategory[]>)

  return Object.fromEntries(Object.entries(grouped).map(([categoryId, subcategories]) => {
    const allSubcategories = [
      ...subcategories,
      {
        id: `${categoryId}_NOSUB`,
        name: $t("transaction.no_category"),
        order: -1,
        categoryId: categoryId,
      } as Subcategory,
    ]
    return [
      categoryId,
      allSubcategories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    ]
  }))
})
// 過濾排除的子類別
const filteredSubcategoryMap = computed(() => {
  return Object.fromEntries(Object.entries(subcategoryMap.value).map(([categoryId, subcategories]) => {
    return [categoryId, subcategories.filter((subcategory) => !props.excludeIds.includes(subcategory.id))]
  }))
})

// ---------- Function ----------
/**
 * 選擇類別
 * @param category 類別
 */
const selectCategory = (category: Category) => {
  if (unselectableCategoryIds.value.includes(category.id)) {
    return
  }

  if (props.multiSelect) {
    // 如果已選擇，則移除
    if (categoryIds.value?.includes(category.id)) {
      categoryIds.value = (categoryIds.value as string[]).filter((id: string) => id !== category.id)
    } else {
      // 選擇主類時，先清除所有屬於該主類的子類
      const subcategoriesToRemove = subcategoryMap.value[category.id]?.map(sub => sub.id) ?? []
      categoryIds.value = (categoryIds.value as string[]).filter((id: string) => !subcategoriesToRemove.includes(id))
      categoryIds.value = [...categoryIds.value, category.id]
    }
  } else {
    categoryIds.value = category.id
    emit('close')
  }
}
/**
 * 選擇子類別
 * @param subcategory 子類別
 */
const selectSubcategory = (subcategory: Subcategory) => { 
  if (props.multiSelect) {
    // 如果已選擇，則移除
    if (categoryIds.value?.includes(subcategory.id)) {
      categoryIds.value = (categoryIds.value as string[]).filter((id: string) => id !== subcategory.id)
    } else {
      categoryIds.value = [...(categoryIds.value as string[]), subcategory.id]
    }
  } else {
    categoryIds.value = subcategory.id
    emit('close')
  }
}
</script>
