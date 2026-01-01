<template>
  <TemplateModal
    :title="headerTitle"
    :header-left-actions="[
      {
        icon: 'i-heroicons-chevron-left-solid',
        color: 'gray',
        onClick: () => emit('close')
      },
      ...(showCopyButton ? [
        {
          icon: 'i-heroicons-document-duplicate-solid',
          color: 'blue' as const,
          onClick: () => emit('copy')
        },
      ] : [])
    ]"
    :header-right-actions="showDeleteButton ? [
      {
        icon: 'i-heroicons-trash-solid',
        color: 'red',
        onClick: () => emit('delete')
      },
    ] : []"
    :actions="[
      {
        label: $t('common.save'),
        icon: 'i-heroicons-check-solid',
        color: 'blue',
        onClick: () => emit('save', rruleString)
      },
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <!-- Txn Header Area -->
        <TransactionEditHeaderArea
          :transaction="formData"
          :is-selected="isSelected"
          @click-header="showHeaderModal = true"
          @select-detail="selectDetail"
          @delete-detail="deleteDetail"
        />

        <!-- Category Area -->
        <TransactionEditCategoryArea
          v-if="showCategoryArea"
          v-model:group-value="categoryGroup"
          @select-category="selectCategory"
        />

        <!-- Detail Area -->
        <TransactionEditDetailArea
          v-model="selectedDetail"
          :datetime="formData.datetime!"
          :category-group="categoryGroup"
          :ex-rate-map="exRateMap"
          @update:ex-rate="updateExRate"
          @click-subcategory="showSubcategorySelector = true"
        />

        <!-- Header Data Area -->
        <div class="mt-2 p-2 glass rounded-lg flex flex-col items-center gap-2">
          <!-- Date and Time -->
          <div class="flex items-center gap-2 w-full">
            <UPopover class="flex-1">
              <UButton
                variant="soft"
                :block="true"
                class="flex-1 cursor-pointer"
              >
                {{ datetime ? formatYYYYMMDDText(datetime.toDate(getLocalTimeZone())) : $t('transaction.date') }}
              </UButton>

              <template #content>
                <UCalendar v-model="datetime" class="pl-2 pr-2 pt-2" :locale="locale" />
                <div class="flex justify-between pl-2 pr-2 pb-2">
                  <UButton variant="soft" :block="true" @click="updateDateToToday">
                    {{ $t('common.today') }}
                  </UButton>
                </div>
              </template>
            </UPopover>

            <UButton
              variant="soft"
              :block="true"
              class="flex-1 cursor-pointer"
              @click="showTimeSelector = true"
            >
              {{ datetime ? formatHHmmssText(datetime.toDate(getLocalTimeZone())) : $t('transaction.time') }}
            </UButton>
          </div>

          <!-- Periodic -->
          <div class="flex items-center gap-2 w-full">
            <UButton
              variant="soft"
              :block="true"
              icon="i-heroicons-clock-solid"
              class="flex-1 cursor-pointer"
              @click="showPeriodicModal = true"
            >
              {{ rruleDescription }}
            </UButton>
          </div>

          <div
            class="w-full bg-white/20 dark:bg-neutral-500/10 rounded-md px-4 py-2 flex flex-col gap-1 min-h-[4rem] max-h-[8rem] overflow-y-auto no-scrollbar cursor-pointer"
            @click="showCommentModal = true"
          >
            <div class="text-xs text-muted">{{ $t('transaction.comment') }}</div>
            <div class="text-sm font-bold whitespace-pre-line">{{ formData.comment }}</div>
          </div>
        </div>

        <!-- Tags -->
        <div v-if="tags.length > 0" class="flex flex-wrap gap-1">
          <div v-for="tag in tags" :key="tag" class="bg-white/40 dark:bg-neutral-500/20 rounded-md px-3 py-1 text-xs text-primary-600 dark:text-primary-500">
            {{ tag }}
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>

  <ChoiceSubcategoryModal
    v-if="showSubcategorySelector"
    :category-id="selectedDetail.categoryId!"
    :model-value="selectedDetail.subcategoryId ?? undefined"
    @update:model-value="selectedDetail.subcategoryId = ($event as string | undefined)"
    @close="showSubcategorySelector = false"
  />

  <ChoiceTimeModal
    v-if="showTimeSelector"
    :hour="datetime?.hour ?? 0"
    :minute="datetime?.minute ?? 0"
    :second="datetime?.second ?? 0"
    @close="showTimeSelector = false"
    @confirm="updateTime"
  />

  <ChoicePeriodicModal
    v-if="showPeriodicModal"
    :rrule-string="rruleString"
    @close="showPeriodicModal = false"
    @submit="updatePeriodic"
  />

  <TransactionEditCommentModal
    v-if="showCommentModal"
    :comment="formData.comment!"
    :filtered-category-ids="categoryIds"
    @close="showCommentModal = false"
    @confirm="updateComment"
  />

  <TransactionEditHeaderDataModal
    v-if="showHeaderModal"
    v-model="formData"
    :is-icon-editable="canCustomizeHeader"
    :ex-rate-map="exRateMap"
    @update:ex-rate="updateExRate"
    @close="showHeaderModal = false"
  />
</template>

<script lang="ts" setup>
import { CalendarDateTime, getLocalTimeZone } from '@internationalized/date';
import type { ComposerTranslation } from 'vue-i18n';
import type { Category } from '~/database/schemas';

const { locale, t: $t } = useI18n()
const { getCurrency } = useProfile()
const { allAccountMap } = useAccounts()
const { allProjectMap, getGroup } = useProjects()
const { allCategoryMap } = useCategories()
const { allPeriodicMap, getRRuleDescription } = usePeriodics()

const { useRateMapState } = useStates()
const rateMap = useRateMapState()

// ---------- Properties ----------
interface Props {
  modelValue: UpsertFullTransaction
}

const props = withDefaults(defineProps<Props>(), {});
const emit = defineEmits<{
  'update:modelValue': [modelValue: UpsertFullTransaction],
  'close': [],
  'save': [rruleString: string | null],
  'delete': [],
  'copy': [],
}>();

// ---------- Data - Computed ----------
// 頁面標題
const headerTitle = computed(() => {
  return formData.value.id ? $t('transaction.transaction_edit') : $t('transaction.transaction_add')
})
// 是否可以刪除
const showDeleteButton = computed(() => {
  return formData.value.id
})
// 是否可以複製
const showCopyButton = computed(() => {
  return formData.value.id
})
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 匯率表
const exRateMap = computed(() => formData.value.exRateMap ?? {})
// 日期和時間
const datetime = computed({
  get: () => {
    const date = getDateFromIsoString(formData.value.datetime)
    if (!date) return undefined
    return new CalendarDateTime(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds())
  },
  set: (value) => {
    formData.value.datetime = value ? new Date(value.year, value.month - 1, value.day, value.hour, value.minute, value.second) : new Date()
  }
})
// rrule描述
const rruleDescription = computed(() => {
  return getRRuleDescription($t as unknown as ComposerTranslation, rruleString.value).value
})
// 目前選擇的類別
const categoryIds = computed(() => {
  return [...new Set(formData.value.details?.map(detail => detail.categoryId).filter(Boolean))]
})
const categories = computed(() => {
  return categoryIds.value.map(id => allCategoryMap.value[id])
})
// 是否自定義表頭
const customNamed = computed(() => {
  // 如果只有一個類別，則表示非自定義
  if (categories.value.length <= 1) {
    return false
  }
  // 如果表頭的類別，和其中一組類別相同，則表示非自定義
  return !categories.value.some(category => {
    return category?.name === formData.value.name
        && category?.iconPath === formData.value.iconPath
        && category?.iconColor === formData.value.iconColor
  })
})
// 是否可以自定義表頭
const canCustomizeHeader = computed(() => {
  return (categories.value.length ?? 0) > 1
})
// 標籤
const tags = computed(() => {
  return extractTags(formData.value.comment ?? '')
})

// ---------- Data ----------
// 已選擇的詳細資料
const selectedDetail = ref<UpsertTxnDetail>({} as UpsertTxnDetail)
// 分類群組
const categoryGroup = ref<('支出' | '收入' | '轉移')>('支出')
// 是否顯示分類區域
const showCategoryArea = ref(false)
// 是否顯示選擇子類別
const showSubcategorySelector = ref(false)
// rrule變數
const rruleString = ref<string | null>(null)
// 是否顯示時間選擇器
const showTimeSelector = ref(false)
// 是否顯示週期選擇器
const showPeriodicModal = ref(false)
// 是否顯示評論選擇器
const showCommentModal = ref(false)
// 是否顯示表頭資料彈窗
const showHeaderModal = ref(false)

// ---------- Function ----------
/**
 * 初始化選擇的詳細資料
 */
const initSelectedDetail = () => {
  // 選擇到對應的分類群組
  const category = selectedDetail.value.categoryId ? allCategoryMap.value[selectedDetail.value.categoryId] : undefined
  categoryGroup.value = category?.group as ('支出' | '收入' | '轉移') ?? '支出'

  // 如果切換到的是有分類的詳細資料，則不顯示分類區域
  showCategoryArea.value = !selectedDetail.value.categoryId
}

/**
 * 取得空的詳細資料
 * @returns 空的詳細資料
 */
const getEmptyDetail = () => {
  return {
    id: undefined,
    txnHeaderId: formData.value.id!,
    amount: 0,
    currency: formData.value.settlementCurrency ?? getCurrency.value,
    toBeCounted: true,
  } as UpsertTxnDetail
}

/**
 * 是否選擇了該詳細資料
 * @param detail 詳細資料
 * @returns 是否選擇了該詳細資料
 */
const isSelected = (detail: UpsertTxnDetail) => {
  return selectedDetail.value === detail
}

/**
 * 選擇詳細資料
 * @param detail 詳細資料
 */
const selectDetail = (detail?: UpsertTxnDetail) => {
  if (selectedDetail.value === detail) {
    showCategoryArea.value = !showCategoryArea.value
    return
  }
  if (!detail) {
    formData.value.details?.push(getEmptyDetail())
    selectedDetail.value = formData.value.details![formData.value.details!.length - 1]!
  } else {
    selectedDetail.value = detail
  }
  initSelectedDetail()
}

/**
 * 刪除詳細資料
 * @param detail 詳細資料
 */
const deleteDetail = (detail?: UpsertTxnDetail) => {
  // 如果只有一筆詳細資料，則不進行刪除
  if (formData.value.details?.length === 1) {
    return
  }
  // 取得要刪除的詳細資料的索引
  const index = formData.value.details?.findIndex(d => d === detail)
  if (index === undefined) {
    return
  }
  // 刪除詳細資料
  formData.value.details?.splice(index, 1)
  // 選擇到第一筆詳細資料
  selectedDetail.value = formData.value.details![0]!
  // 初始化選擇的詳細資料
  initSelectedDetail()
}

/**
 * 選擇分類
 * @param category 分類
 */
const selectCategory = (category: Category) => {
  selectedDetail.value.categoryId = category.id
  showCategoryArea.value = false
  showSubcategorySelector.value = true
}

/**
 * 更新匯率，並執行以下動作
 * - 更新匯率表
 * - 更新表頭的貨幣
 * - 清理表單資料沒有使用的匯率
 * - 更新明細到表頭的結算貨幣的匯率
 * @param from 來源貨幣
 * @param to 目標貨幣
 * @param exRate 匯率
 */
const updateExRate = (from: string, to: string, spcExRate?: number) => {
  // 計算匯率
  const exRate = 
    (from === to ? 1 : undefined) ??    // 如果來源貨幣和目標貨幣相同，則匯率為 1
    spcExRate ??                        // 如果 spcExRate 存在，則使用 spcExRate
    exRateMap.value[`${from}${to}`] ??  // 如果 exRateMap 存在，則使用 exRateMap 的匯率
    getDefaultRate(rateMap.value, from, to) ?? // 如果 rateMap 存在，則使用 rateMap 的匯率
    1;                                  // 如果都沒有，則匯率為 1
  console.log('EditModal updateExRate', from, to, spcExRate, exRate)

  // 更新匯率 (使用 computed 更新)
  exRateMap.value[`${from}${to}`] = exRate

  // 更新表頭的貨幣
  const availableCurrencies = [...new Set(formData.value.details?.map(detail => detail.currency).filter(Boolean))]
  if (!availableCurrencies.includes(formData.value.settlementCurrency!)) {
    formData.value.settlementCurrency = availableCurrencies[0] ?? getCurrency.value
  }

  // 取得所有使用的匯率
  const keys: string[] = formData.value.details?.map(detail => {
    const accountIn = detail.accountInId ? allAccountMap.value[detail.accountInId] : undefined
    const accountOut = detail.accountOutId ? allAccountMap.value[detail.accountOutId] : undefined
    return [
      `${detail.currency}${formData.value.settlementCurrency}`,
      `${detail.currency}${detail.currency}`,
      accountIn ? `${detail.currency}${accountIn?.currency}` : undefined,
      accountOut ? `${detail.currency}${accountOut?.currency}` : undefined
    ]
  }).flat().filter(Boolean) as string[]

  // 清理沒有使用的匯率 (並從 computed 中抄回)
  // 為了避免 exRateMap 的資料過多，需要清理沒有使用的匯率
  formData.value.exRateMap = Object.fromEntries(
    Object.entries(exRateMap.value).filter(([key]) => keys.includes(key))
  ) as { [key: string]: number }

  // 更新明細到表頭的結算貨幣的匯率
  formData.value.details?.forEach(detail => {
    const cacheRate = exRateMap.value[`${detail.currency}${formData.value.settlementCurrency}`]
    const newRate = cacheRate ?? getDefaultRate(rateMap.value, detail.currency!, formData.value.settlementCurrency!) ?? 1
    exRateMap.value[`${detail.currency}${formData.value.settlementCurrency}`] = newRate
  })

  console.log('EditModal updateExRate exRateMap', exRateMap.value)
}

/**
 * 更新日期為今天
 */
const updateDateToToday = () => {
  const dt = new Date()
  formData.value.datetime = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), datetime.value?.hour ?? 0, datetime.value?.minute ?? 0, datetime.value?.second ?? 0)
}

/**
 * 更新時間
 * @param hour 小時
 * @param minute 分鐘
 * @param second 秒鐘
 */
const updateTime = (hour: number, minute: number, second: number) => {
  const dt = new Date(formData.value.datetime ?? new Date())
  dt.setHours(hour, minute, second)
  formData.value.datetime = dt
  showTimeSelector.value = false
}

/**
 * 更新備註
 * @param comment 備註
 */
const updateComment = (comment: string) => {
  formData.value.comment = comment
  showCommentModal.value = false
}

/**
 * 更新週期
 * @param rruleString 週期
 */
const updatePeriodic = (value: string | null) => {
  rruleString.value = value
  showPeriodicModal.value = false
}

// ---------- Life Cycle ----------
// 當表單資料改變時，重新初始化特定資料
watch(() => props.modelValue, () => {
  console.log('EditModal watch', props.modelValue)

  // 如果沒有詳細資料，則新增一筆空的
  if (formData.value.details?.length === 0) {
    formData.value.details?.push(getEmptyDetail())
  }

  // 選擇到第一筆詳細資料
  selectedDetail.value = formData.value.details![0]!
  initSelectedDetail()

  // 如果沒有匯率表，則初始化
  if (!formData.value.exRateMap) {
    formData.value.exRateMap = {}
  }

  // 補上所有缺少的匯率
  console.log('EditModal watch formData.value.details', formData.value.exRateMap)

  // 取得週期性資料
  const periodic = formData.value.periodicId ? allPeriodicMap.value[formData.value.periodicId] : undefined
  rruleString.value = periodic?.rrule ?? null
}, { immediate: true })

// 當日期時間改變時，調整部分資料
watch(() => datetime.value, () => {
  // 調整專案資料
  formData.value.details?.forEach(detail => {
    // 如果沒有專案，則不進行判斷
    if (!detail.projectId) return
    const project = allProjectMap.value[detail.projectId!]
    if (!project) return

    // 取得專案的群組，如果不在進行中，則清空專案
    const group = getGroup(project, datetime.value?.toDate(getLocalTimeZone()))
    if (group !== '進行中') {
      detail.projectId = null
    }
  })
})

// 當分類群組改變時，清空帳戶 In / Out
watch(() => categoryGroup.value, () => {
  if (categoryGroup.value === '支出') {
    selectedDetail.value.accountInId = undefined
  } else if (categoryGroup.value === '收入') {
    selectedDetail.value.accountOutId = undefined
  }
})

// 當類別或子類別改變時，更新表頭資料
watch(() => categories.value, () => {
  if (categories.value.length === 1) {
    formData.value.name = categories.value[0]!.name ?? ''
    formData.value.iconPath = categories.value[0]!.iconPath ?? 'mdi:cart'
    formData.value.iconColor = categories.value[0]!.iconColor ?? '#00aec4'
  } else if (!customNamed.value) {
    const metaCategoryMap = {
      '支出': $t('transaction.meta_category.expense'),
      '收入': $t('transaction.meta_category.income'),
      '轉移': $t('transaction.meta_category.transfer'),
      '多類別': $t('transaction.meta_category.multi'),
    }
    const categoryGroupList = [...new Set(categories.value.map(category => category?.group))]
    const groupName = (categoryGroupList.length > 1 ? '多類別' : categoryGroupList[0] ?? '轉移') as ('支出' | '收入' | '轉移' | '多類別')
    formData.value.name = metaCategoryMap[groupName] ?? ''
    formData.value.iconPath = 'mdi:cart'
    formData.value.iconColor = '#00aec4'
  }
})
</script>
