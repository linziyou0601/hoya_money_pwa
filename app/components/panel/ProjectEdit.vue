<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full px-2 md:px-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Project Icon -->
    <div class="flex justify-center items-center">
      <ColorableIcon
        :editable="true"
        :size="16"
        :icon-path-value="formData.iconPath ?? undefined"
        :icon-color-value="formData.iconColor ?? undefined"
        @update:icon-color-value="formData.iconColor = $event"
        @update:icon-path-value="formData.iconPath = $event"
      />
    </div>

    <!-- Project Display -->
    <div class="w-full flex flex-col">
      <UInput 
        v-model="formData.name" 
        :placeholder="$t('project.name')"
        :ui="{  base: `ring-input! text-3xl font-bold text-center` }" 
      />
    </div>

    <!-- Form Fields - Periodic -->
    <div>
      <UTabs
        :ui="{ list: 'py-0.5' }"
        :content="false"
        :items="projectPeriodics"
        :model-value="formData.periodic!.type"
        @update:model-value="updatePeriodicType"
      >
        <template #content="{ item }">
          <div class="hidden"> {{ item.label }} </div>
        </template>
      </UTabs>
    </div>

    <!-- Form Fields - Currency -->
    <InputFieldGroup :label="$t('project.currency')">
      <UButton
        variant="soft"
        :block="true"
        :label="selectedCurrency"
        class="flex-1 cursor-pointer"
        :ui="{  base: 'ring-input!' }" 
        @click="showCurrencySelector = true"
      />
    </InputFieldGroup>

    <!-- Form Fields - Monthly - Start Day -->
    <InputFieldGroup v-if="showStartDayArea" :label="$t('project.start_day')">
      <USelect 
        :items="days"
        :placeholder="$t('project.start_day')"
        class="flex-1"
        :ui="{  base: 'ring-input!', value: 'flex-1' }" 
        :model-value="formData.periodic!.startDay?.toString()"
        @update:model-value="formData.periodic!.startDay = $event ? parseInt($event as string) : 1"
      />
    </InputFieldGroup>

    <!-- Form Fields - Once / Yearly - Start Date -->
    <InputFieldGroup v-if="showStartDateArea" :label="$t('project.start_date')">
      <UPopover class="flex-1">
        <UButton
          variant="soft"
          :block="true"
          icon="i-heroicons-calendar-solid"
          class="flex-1 cursor-pointer"
          :ui="{  base: 'ring-input!' }" 
        >
          {{ startDate ? formatYYYYMMDDText(startDate.toDate(getLocalTimeZone())) : $t('project.start_date') }}
        </UButton>

        <template #content>
          <UCalendar v-model="startDate" class="p-2" :locale="locale" />
          <div class="flex justify-between pl-2 pr-2 pb-2">
            <UButton variant="soft" :block="true" @click="updateStartDateToToday">
              {{ $t('common.today') }}
            </UButton>
          </div>
        </template>
      </UPopover>
    </InputFieldGroup>

    <!-- Form Fields - Once - End Date -->
    <InputFieldGroup v-if="showEndDateArea" :label="$t('project.end_date')">
      <UPopover class="flex-1">
        <UButton
          variant="soft"
          :block="true"
          icon="i-heroicons-calendar-solid"
          class="flex-1 cursor-pointer"
          :ui="{  base: 'ring-input!' }" 
        >
          {{ endDate ? formatYYYYMMDDText(endDate.toDate(getLocalTimeZone())) : $t('project.end_date') }}
        </UButton>

        <template #content>
          <UCalendar v-model="endDate" class="p-2" :locale="locale" />
          <div class="flex justify-between pl-2 pr-2 pb-2">
            <UButton variant="soft" :block="true" @click="updateEndDateToToday">
              {{ $t('common.today') }}
            </UButton>
          </div>
        </template>
      </UPopover>
    </InputFieldGroup>

    <!-- Form Fields - Total Budget -->
    <InputFieldGroup :label="$t('project.total_budget')">
      <UButton
        variant="soft"
        :block="true"
        :label="formatDecimal({
          value: formData.totalBudget ?? 0,
          minimumFractionDigits: 0,
          maximumFractionDigits: 10
        })"
        class="flex-1 overflow-x-auto"
        :ui="{  base: 'ring-input!' }" 
        @click="showKeyboardModal = true"
      />
    </InputFieldGroup>

    <!-- Form Fields - Threshold -->
    <InputFieldGroup :label="$t('project.threshold')">
      <div class="flex-1 flex items-center gap-2">
        <UInput
          type="number"
          step="0.1"
          :placeholder="$t('project.threshold')"
          class="flex-1"
          :ui="{  base: 'ring-input! text-center' }" 
          :model-value="formatDecimal({
            value: formData.threshold ? formData.threshold * 100 : 0,
            minimumFractionDigits: 1,
            maximumFractionDigits: 1
          })"
          @update:model-value="formData.threshold = $event ? parseFloat($event) / 100 : 0"
        />
        <div>%</div>
      </div>
    </InputFieldGroup>

    <!-- Form Fields - Daily Budget -->
    <InputFieldGroup :label="$t('project.daily_budget')">
      <USelect 
        :items="dailyBudgets"
        :placeholder="$t('project.daily_budget')"
        class="flex-1"
        :ui="{  base: 'ring-input!', value: 'flex-1' }" 
        :model-value="formData.avgPerDay ?? undefined"
        @update:model-value="formData.avgPerDay = ($event as typeof formData.avgPerDay)"
      />
    </InputFieldGroup>

    <!-- Form Fields - To Be Shown -->
    <div>
      <UTabs
        :ui="{ list: 'py-0.5' }"
        :content="false"
        :items="toBeShowns"
        :model-value="formData.toBeShown ? 'true' : 'false'"
        @update:model-value="formData.toBeShown = $event === 'true'"
      >
        <template #content="{ item }">
          <div class="hidden"> {{ item.label }} </div>
        </template>
      </UTabs>
    </div>

    <!-- Summary - Budget Info -->
    <div class="glass-sm rounded-xl p-3 flex flex-col gap-2">
      <!-- 餘額 -->
      <div class="flex flex-col items-center gap-1">
        <div class="text-2xs text-muted">{{ $t('account.balance') }}</div>
        <p
          class="text-3xl font-bold"
          :class="projectBalance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
        >{{ formatDecimal({ value: projectBalance, minimumFractionDigits: 0 }) }}</p>
      </div>
      <!-- 總預算 -->
      <div class="flex items-center justify-between">
        <div class="text-xs text-muted">{{ $t('project.total_budget') }}</div>
        <div class="text-sm font-bold">{{ formatDecimal({ value: formData.totalBudget ?? 0, minimumFractionDigits: 0 }) }}</div>
      </div>
      <!-- 類別預算總和 -->
      <div class="flex items-center justify-between">
        <div class="text-xs text-muted">{{ $t('project.sum_of_category_budget') }}</div>
        <div class="text-sm font-bold">{{ formatDecimal({ value: sumTypeBudgets, minimumFractionDigits: 0 }) }}</div>
      </div>
    </div>

    <!-- Form Fields - Category Budgets -->
    <div class="flex flex-col gap-2 pb-4">
      <div class="text-sm font-semibold text-center">{{ $t('project.category_budgets') }}</div>
      <div class="glass-sm rounded-xl flex flex-col gap-3 p-3">
        <div
          v-for="cat in allCategories"
          :key="cat.id"
          class="flex items-center gap-2"
        >
          <div class="flex-1 truncate text-sm" :title="cat.name">{{ cat.name }}</div>
          <!-- 百分比輸入 -->
          <UInput
            :model-value="getBudgetPercent(cat.id)"
            type="number"
            step="0.1"
            class="w-16 text-right"
            :ui="{ base: 'ring-input! text-right' }"
            @update:model-value="(val) => setBudgetByPercent(cat.id, val as unknown as number)"
          />
          <div class="text-xs text-muted">%</div>
          <!-- 金額輸入 -->
          <UInput
            :model-value="getBudget(cat.id)"
            type="number"
            step="0.01"
            class="w-20 text-right"
            :ui="{ base: 'ring-input! text-right' }"
            @update:model-value="(val) => setBudget(cat.id, val as unknown as number)"
          />
        </div>
      </div>
    </div>

    <!-- Spacing Skeleton -->
    <div class="bottom-inner-nav-spacing" />
  </div>

  <ChoiceCurrencyModal
    v-if="showCurrencySelector"
    :model-value="formData.currency ?? undefined"
    @update:model-value="formData.currency = ($event as string)"
    @close="showCurrencySelector = false"
  />

  <KeyboardModal
    v-if="showKeyboardModal"
    :initial-value="formData.totalBudget ?? 0"
    @close="showKeyboardModal = false"
    @confirm="formData.totalBudget = $event"
  />
</template>

<script lang="ts" setup>
import type { TabsItem } from '@nuxt/ui'
import { CalendarDate, getLocalTimeZone } from '@internationalized/date'
import type { Project } from '~/database/schemas'
import { formatDecimal } from '~/utils/utils'

const { locale, t: $t } = useI18n()

// ---------- Properties ----------
interface Props {
  modelValue: Partial<Project>
  date: Date
}

const props = withDefaults(defineProps<Props>(), {})
const emit = defineEmits<{
  'update:modelValue': [modelValue: Partial<Project>]
}>();

// ---------- Data ----------
// 是否顯示貨幣選擇器
const showCurrencySelector = ref(false)
// 是否顯示鍵盤
const showKeyboardModal = ref(false)
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 貨幣選擇器選擇的貨幣
const selectedCurrency = computed(() => {
  return currencies.value.find(item => item.value === formData.value.currency)?.label
})
// 是否顯示起始日區域
const showStartDayArea = computed(() => {
  return formData.value.periodic?.type === '每月'
})
// 是否顯示開始日期區域
const showStartDateArea = computed(() => {
  return formData.value.periodic?.type === '一次' || formData.value.periodic?.type === '每年'
})
// 是否顯示結束日期區域
const showEndDateArea = computed(() => {
  return formData.value.periodic?.type === '一次'
})
// 開始日期
const startDate = computed({
  get: () => {
    const date = getDateFromIsoString(formData.value.periodic?.start)
    if (!date) return undefined
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => {
    formData.value.periodic!.start = value ? new Date(value.year, value.month - 1, value.day) : undefined
  }
})
// 結束日期
const endDate = computed({
  get: () => {
    const date = getDateFromIsoString(formData.value.periodic?.end)
    if (!date) return undefined
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => {
    formData.value.periodic!.end = value ? getEndOfDate(new Date(value.year, value.month - 1, value.day)) : undefined
  }
})

// ---------- Option Data ----------
// 貨幣選項
const currencies: ComputedRef<ChoiceItem[]> = computed(() =>
  Object.values(CURRENCY_MAP).map((item) => {
    const localeText = locale.value === "en"
      ? item.en : locale.value === "zh-CN"
      ? item.zh_CN : item.zh_TW;
    return {
      value: item.value,
      label: `${item.emoji} ${item.value} - ${localeText}`
    }
  })  
);
// 週期選項
const projectPeriodics: ComputedRef<TabsItem[]> = computed(() =>
  PROJECT_PERIODIC_LIST.map((item) => {
    return {
      value: item.value.toString(),
      label: $t(item.label)
    }
  })
)
// 起始日選項
const days: ComputedRef<ChoiceItem[]> = computed(() =>
  DAY_LIST.map((item) => {
    return {
      value: item.toString(),
      label: item.toString()
    }
  })
)
// 每日預算選項
const dailyBudgets: ComputedRef<TabsItem[]> = computed(() =>
  DAILY_BUDGET_LIST.map((item) => {
    return {
      value: item.value.toString(),
      label: $t(item.label)
    }
  })
)
// 是否顯示
const toBeShowns: ComputedRef<TabsItem[]> = computed(() =>
  TO_BE_SHOWN_LIST.map((item) => {
    return {
      value: item.value.toString(),
      label: $t(item.label),
      icon: item.value ? 'i-heroicons-eye-solid' : 'i-heroicons-eye-slash-solid'
    }
  })
)

// ---------- Function ----------
// 類別預算編輯（表列所有分類）
const { allCategoryMap } = useCategories()
const { getPeriodInfo } = useProjects()
const allCategories = computed(() => Object.values(allCategoryMap.value))
const sumTypeBudgets = computed(() => Object.values(formData.value.typeBudgets ?? {}).reduce((a, b) => a + (b ?? 0), 0))
const projectBalance = computed(() => {
  // 使用 getPeriodInfo 即時計算顯示（與舊版相似）
  try {
    return getPeriodInfo(formData.value as Project, props.date).value.balance ?? 0
  } catch {
    return 0
  }
})
const getBudget = (cid: string) => (formData.value.typeBudgets?.[cid] ?? 0)
const setBudget = (cid: string, val: number) => {
  const budgets = { ...(formData.value.typeBudgets ?? {}) }
  if (!val && val !== 0) return
  budgets[cid] = Number(val)
  formData.value.typeBudgets = budgets
}
// 以百分比顯示/設定
const getBudgetPercent = (cid: string) => {
  const total = formData.value.totalBudget ?? 0
  if (total <= 0) return 0
  return Math.round(((getBudget(cid) / total) * 100) * 10) / 10
}
const setBudgetByPercent = (cid: string, percent: number) => {
  const total = formData.value.totalBudget ?? 0
  if (!percent && percent !== 0) return
  const value = total > 0 ? (Number(percent) / 100) * total : 0
  setBudget(cid, value)
}

// 同步清理 typeBudgets：移除不存在的類別鍵、補上缺漏類別鍵（預設 0）
const syncTypeBudgets = () => {
  const categories = allCategories.value
  const existIds = new Set(categories.map(c => c.id))
  const current = { ...(formData.value.typeBudgets ?? {}) }
  // 移除孤兒鍵值
  for (const key of Object.keys(current)) {
    if (!existIds.has(key)) {
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete current[key]
    }
  }
  // 補上缺漏鍵值
  for (const cat of categories) {
    if (current[cat.id] === undefined) {
      current[cat.id] = 0
    }
  }
  formData.value.typeBudgets = current
}

onMounted(() => {
  syncTypeBudgets()
})

watch(() => allCategoryMap.value, () => {
  syncTypeBudgets()
})
/**
 * 更新週期類型，並更新週期資料
 * 
 * @param value - 週期類型
 */
const updatePeriodicType = (value: string | number) => {
  formData.value.periodic!.type = value as '一次' | '每月' | '每年'
  if (value === '一次') {
    formData.value.periodic = {
      type: '一次',
      start: getStartOfDate(),
      end: getDateAddDays(getEndOfDate(), 5),
    }
  } else if (value === '每年') {
    formData.value.periodic = {
      type: '每年',
      start: getStartOfDate(),
    }
  } else if (value === '每月') {
    formData.value.periodic = {
      type: '每月',
      startDay: 1,
    }
  }
}

/**
 * 更新開始日期為今天
 */
const updateStartDateToToday = () => {
  const dt = new Date()
  startDate.value = new CalendarDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}

/**
 * 更新結束日期為今天
 */
const updateEndDateToToday = () => {
  const dt = new Date()
  endDate.value = new CalendarDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}
</script>