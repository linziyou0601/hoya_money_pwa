<template>
  <div class="flex justify-center items-center gap-2">
    <UButton
      variant="ghost"
      size="sm"
      class="p-2"
      @click="emit('previous')"
    >
      <UIcon name="i-heroicons-chevron-left" class="w-5 h-5" />
    </UButton>
    <div class="flex justify-between items-center">
      <UPopover class="flex-1">
        <UButton
          variant="soft"
          :block="true"
          class="flex-1 cursor-pointer"
          :ui="{  base: 'ring-input! ring-0! bg-transparent! text-default p-0' }" 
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
    </div>
    <div class="flex justify-between items-center">
      <UIcon name="i-heroicons-minus-solid" class="w-5 h-5" />
    </div>
    <div class="flex justify-between items-center">
      <UPopover class="flex-1">
        <UButton
          variant="soft"
          :block="true"
          class="flex-1 cursor-pointer"
          :ui="{  base: 'ring-input! ring-0! bg-transparent! text-default p-0' }" 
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
    </div>
    <UButton
      variant="ghost"
      size="sm"
      class="p-2"
      @click="emit('next')"
    >
      <UIcon name="i-heroicons-chevron-right" class="w-5 h-5" />
    </UButton>
  </div>
</template>

<script lang="ts" setup>
import { CalendarDate, getLocalTimeZone } from '@internationalized/date'

const { locale } = useI18n()

// ---------- Properties ----------
interface Props {
  startDateValue?: Date | null
  endDateValue?: Date | null
}

const props = withDefaults(defineProps<Props>(), {
  startDateValue: null,
  endDateValue: null,
})

const emit = defineEmits<{
  'previous': []
  'next': []
  'update:startDateValue': [date: Date | null]
  'update:endDateValue': [date: Date | null]
}>()

// ---------- Data ----------
const startDate = computed({
  get: () => {
    const date = getDateFromIsoString(props.startDateValue)
    if (!date) return undefined
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => emit('update:startDateValue', value ? new Date(value.year, value.month - 1, value.day) : null)
})
const endDate = computed({
  get: () => {
    const date = getDateFromIsoString(props.endDateValue)
    if (!date) return undefined
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => emit('update:endDateValue', value ? getEndOfDate(new Date(value.year, value.month - 1, value.day)) : null)
})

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
