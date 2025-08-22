<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full px-2 md:px-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Report Icon -->
    <div class="flex justify-center items-center">
      <div 
        class="glass w-16 h-16 rounded-3xl flex items-center justify-center cursor-pointer"
        :class="getBgColorClass(formData.hierarchy?.colorType ?? 'yellow')"
        @click="changeColor"
      >
        <UIcon 
          name="i-heroicons-document-chart-bar-solid" 
          class="w-8 h-8"
          :class="getColorClass(formData.hierarchy?.colorType ?? 'yellow')"
        />
      </div>
    </div>

    <!-- Report Display -->
    <div class="w-full flex flex-col">
      <UInput
        v-if="!readonly"
        v-model="formData.hierarchy!.name"
        :placeholder="$t('statistic.name')"
        :ui="{ base: 'ring-input! text-xl font-bold text-center' }"
        required
      />
      <span v-else class="flex flex-col gap-0.5">
        <div class="text-xl font-bold text-center py-1">{{ formData.hierarchy?.name }}</div>
        <div class="flex justify-center items-center">
          <div class="text-sm font-bold text-muted">
            {{ formData.groupType === 'ACCOUNT' ? $t('report.type.account_view') : $t('report.type.category_view') }} • 
            {{ formData.periodType === 'MONTHLY' ? $t('report.type.monthly') : $t('report.type.yearly') }}
          </div>
        </div>
      </span>
    </div>

    <template v-if="!readonly">
      <!-- 群組類型選擇 -->
      <div>
        <UTabs
          :ui="{ list: 'py-0.5' }"
          :content="false"
          :items="groupTypeOptions"
          :model-value="(groupType as string)"
          @update:model-value="groupType = ($event as typeof groupType)"
        >
          <template #content="{ item }">
            <div class="hidden"> {{ item.label }} </div>
          </template>
        </UTabs>
      </div>

      <!-- 週期類型選擇 -->
      <div>
        <UTabs
          :ui="{ list: 'py-0.5' }"
          :content="false"
          :items="periodTypeOptions"
          :model-value="(formData.periodType as string)"
          @update:model-value="formData.periodType = ($event as typeof formData.periodType)"
        >
          <template #content="{ item }">
            <div class="hidden"> {{ item.label }} </div>
          </template>
        </UTabs>
      </div>

      <!-- 是否計入排除總額的帳戶 -->
      <div v-if="formData.groupType === 'CATEGORY'" class="flex justify-center items-center">
        <span class="text-sm text-muted">{{ $t('report.ignore_include_account') }}</span>
      </div>
      <div v-if="formData.groupType === 'CATEGORY'">
        <UTabs
          :ui="{ list: 'py-0.5' }"
          :content="false"
          :items="forceIncludeAccountOptions"
          :model-value="formData.forceIncludeAccount ? 'true' : 'false'"
          @update:model-value="formData.forceIncludeAccount = $event === 'true'"
        >
          <template #content="{ item }">
            <div class="hidden"> {{ item.label }} </div>
          </template>
        </UTabs>
      </div>
    </template>

    <!-- Hierarchy Structure -->
    <div class="flex justify-center items-center">
      <span class="text-sm text-muted">{{ $t('report.hierarchy') }}</span>
    </div>
    
    <div class="bottom-nav-spacing">
      <ReportHierarchyEditor
        :readonly="readonly"
        :selected-data-ids="selectedDataIds"
        :group-type="(formData.groupType as ReportGroupType)"
        :depth="0"
        :model-value="(formData.hierarchy as HierarchyNodeType)"
        @update:model-value="formData.hierarchy = ($event as HierarchyNodeType)"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { TabsItem } from '@nuxt/ui';
import type { ReportCriterion } from '~/database/schemas'
import type { HierarchyNodeType, ReportGroupType, ReportNodeColorType } from '~/types/report'

const { t: $t } = useI18n()

// ---------- Properties ----------
interface Props {
  modelValue: Partial<ReportCriterion>,
  readonly: boolean,
  date: Date
}

const props = defineProps<Props>()

const emit = defineEmits({
  'update:modelValue': (value: Partial<ReportCriterion>) => value
})

// ---------- Data ----------
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
const groupType = computed({
  get: () => formData.value.groupType,
  set: (value) => {
    formData.value.groupType = value
    formData.value.hierarchy!.children = []
    formData.value.forceIncludeAccount = true
  }
})
// 已選擇的全部資料ID
const selectedDataIds = computed(() => {
  /**
   * 遞迴取得所有資料 ID
   * @param node 階層節點
   * @returns 資料 ID 陣列
   */
  const recursiveGetDataIds = (node: HierarchyNodeType): string[] => {
    return node.children.flatMap((child) => child.dataId ? [child.dataId] : recursiveGetDataIds(child))
  }
  return recursiveGetDataIds(formData.value.hierarchy!)
})

// ---------- Option Data ----------
// 群組類型選項
const groupTypeOptions: TabsItem[] = [
  { value: 'ACCOUNT', label: $t('report.type.account_view') },
  { value: 'CATEGORY', label: $t('report.type.category_view') }
]
// 週期類型選項
const periodTypeOptions: TabsItem[] = [
  { value: 'MONTHLY', label: $t('report.type.monthly') },
  { value: 'YEARLY', label: $t('report.type.yearly') }
]
// 是否計入排除總額的帳戶選項
const forceIncludeAccountOptions: TabsItem[] = [
  { value: 'true', label: $t('report.type.force_include_account.true') },
  { value: 'false', label: $t('report.type.force_include_account.false') }
]

// ---------- Functions ----------
// 輔助函數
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
    case 'green': return 'bg-green-600/10'
    case 'red': return 'bg-red-600/10'
    case 'blue': return 'bg-blue-600/10'
    default: return 'bg-yellow-600/10'
  }
}

/**
 * 變更顏色
 */
 const changeColor = () => {
  if (props.readonly) return
  formData.value.hierarchy!.colorType = ({
    'green': 'red',
    'red': 'blue',
    'blue': 'yellow',
    'yellow': 'green'
  }[formData.value.hierarchy!.colorType]) as ReportNodeColorType
}
</script>