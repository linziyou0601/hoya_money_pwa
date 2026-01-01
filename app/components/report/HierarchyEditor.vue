<template>
  <div
    class="glass rounded-lg flex flex-col"
    :class="depth > 0 ? getBgColorClass(formData.colorType) : ''"
  >
    <!-- Node Content -->
    <div 
      class="flex justify-center items-center gap-2 p-3"
    >
      <!-- Name input -->
      <UInput 
        v-if="!formData.dataId"
        v-model="formData.name"
        placeholder="分組名稱"
        class="flex-1 font-bold"
        :ui="{  base: `ring-input! ring-0! text-center text-primary-600! dark:text-primary-500!` }" 
      />
      <div v-else class="flex-1">
        <span class="text-sm">{{ formData.name }}</span>
      </div>

      <!-- Controls -->
      <div v-if="!readonly" class="flex items-center gap-2">
        <UButton
          v-if="depth > 0 && !formData.dataId"
          size="xs"
          variant="ghost"
          color="error"
          icon="i-heroicons-folder-minus-solid"
          class="px-0"
          @click="removeItem"
        />
        <UButton
          v-if="depth < 3 && !formData.dataId"
          size="xs"
          variant="ghost"
          icon="i-heroicons-folder-plus-solid"
          class="px-0"
          @click="addItem"
        />
        <UButton
          v-if="!formData.dataId"
          size="xs"
          variant="ghost"
          :icon="groupType === 'ACCOUNT' ? 'i-heroicons-wallet-solid' : 'i-heroicons-tag-solid'"
          class="px-0"
          @click="showDataModal"
        />
        <div
          v-if="depth > 0"
          class="w-3 h-3 rounded-full flex-shrink-0 cursor-pointer"
          :class="getColorClass(formData.colorType)"
          @click="changeColor"
        />
      </div>
    </div>
    
    <!-- Children -->
    <div v-if="formData.children?.length" class="pl-6 flex flex-col gap-2">
      <ReportHierarchyEditor
        v-for="(child, index) in formData.children"
        :key="child.dataId ?? `${depth}-${index}`"
        :model-value="child"
        :readonly="readonly"
        :group-type="groupType"
        :selected-data-ids="selectedDataIds"
        :depth="depth + 1"
        @remove-item="() => removeItemByIndex(index)"
      />
    </div>
  </div>

  <!-- 帳戶選擇器 -->
  <ChoiceAccountModal
    v-if="isShowAccountModal"
    v-model="dataIds"
    multi-select
    :exclude-ids="excludeIds"
    :show-not-to-be-shown="true"
    @close="closeDataModal"
  />

  <!-- 類別選擇器 -->
  <ChoiceCategoryModal
    v-if="isShowCategoryModal"
    v-model="dataIds"
    multi-select
    :exclude-ids="excludeIds"
    @close="closeDataModal"
  />
</template>

<script lang="ts" setup>
import type { HierarchyNodeType, ReportGroupType, ReportNodeColorType } from '~/types/report';

const { t: $t } = useI18n()

const { allAccountMap } = useAccounts()
const { allCategoryMap, allSubcategoryMap } = useCategories()

// ---------- Properties ----------
interface Props {
  modelValue: HierarchyNodeType
  readonly: boolean
  groupType: ReportGroupType
  selectedDataIds: string[]
  depth: number
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:modelValue': [value: HierarchyNodeType]
  'remove-item': []
}>()

// ---------- Data ----------
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 排除的資料 ID
const excludeIds = computed(() => {
  // 先取得此節點的資料 ID
  const thisNodeDataIds = formData.value.children.map((child) => child.dataId).filter(Boolean) as string[]
  // 所有的資料 ID 排除此節點的資料 ID
  return props.selectedDataIds.filter((id) => !thisNodeDataIds.includes(id))
})
// 資料 ID
const dataIds = ref<string[]>([])
// 是否顯示選單
const isShowModal = ref(false)
// 是否顯示帳戶選單
const isShowAccountModal = computed(() => isShowModal.value && props.groupType === 'ACCOUNT')
// 是否顯示類別選單
const isShowCategoryModal = computed(() => isShowModal.value && props.groupType === 'CATEGORY')

// ---------- Functions ----------
/**
 * 取得顏色類別的 CSS 類別
 * @param colorType 顏色類別
 * @returns CSS 類別
 */
const getColorClass = (colorType: ReportNodeColorType): string => {
  switch (colorType) {
    case 'green': return 'bg-green-500'
    case 'red': return 'bg-red-500'
    case 'blue': return 'bg-blue-500'
    default: return 'bg-yellow-500'
  }
}

/**
 * 取得背景顏色類別的 CSS 類別
 * @param colorType 顏色類別
 * @returns CSS 類別
 */
const getBgColorClass = (colorType: ReportNodeColorType): string => {
  switch (colorType) {
    case 'green': return 'bg-green-600/5'
    case 'red': return 'bg-red-600/5'
    case 'blue': return 'bg-blue-600/5'
    default: return 'bg-yellow-600/5'
  }
}

/**
 * 變更顏色
 */
const changeColor = () => {
  formData.value.colorType = ({
    'green': 'red',
    'red': 'blue',
    'blue': 'yellow',
    'yellow': 'green'
  }[formData.value.colorType]) as ReportNodeColorType
}

/**
 * 取得項目名稱
 * @param id 項目 ID
 * @returns 項目名稱
 */
const getItemName = (id: string) => {
  if (props.groupType === 'ACCOUNT') {
    return allAccountMap.value[id]?.name ?? ''
  } else if (props.groupType === 'CATEGORY') {
    if (id.endsWith('_NOSUB')) {
      return $t('transaction.no_category')
    }
    return allCategoryMap.value[id]?.name ?? allSubcategoryMap.value[id]?.name ?? ''
  }
}

/**
 * 移除指定索引的子項目
 * @param index 子項目索引
 */
const removeItemByIndex = (index: number) => {
  formData.value.children.splice(index, 1)
}

/**
 * 移除項目
 */
const removeItem = () => {
  emit('remove-item')
}

/**
 * 新增子項目
 */
const addItem = () => {
  formData.value.children.push({
    name: '',
    colorType: formData.value.colorType,
    children: []
  } as HierarchyNodeType)
}

/**
 * 顯示資料選擇器
 */
const showDataModal = () => {
  isShowModal.value = true
  dataIds.value = formData.value.children.map((child) => child.dataId).filter(Boolean) as string[]
}

/**
 * 關閉資料選擇器
 */
const closeDataModal = () => {
  isShowModal.value = false

  const oldDataIds = formData.value.children.map((child) => child.dataId).filter(Boolean) as string[]
  const newDataIds = dataIds.value

  // 整理要刪除的項目（倒序，避免刪除時順序錯誤）
  const toBeDeletedIndexes = oldDataIds
    .map((id, index) => ({ id, index }))
    .filter((c) => !!c.id && !newDataIds.includes(c.id))
    .map((c) => c.index)
    .reverse();

  // 整理要新增的項目
  const toBeAddedIds = newDataIds
    .filter((id) => !oldDataIds.includes(id));

  // 刪除項目
  toBeDeletedIndexes.forEach((index) => formData.value.children.splice(index, 1));

  // 新增項目
  formData.value.children.push(
    ...toBeAddedIds.map((id) => {
      return {
        dataId: id,
        name: getItemName(id),
        colorType: formData.value.colorType,
        children: [] as HierarchyNodeType[],
      } as HierarchyNodeType;
    })
  );

  dataIds.value = []
}
</script>