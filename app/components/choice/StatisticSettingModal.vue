<template>
  <TemplateModal
    :icon="'i-heroicons-chart-bar-solid'"
    :title="$t('select.select_statistic_setting')"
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
        <UInput 
          v-model="search"
          icon="i-heroicons-magnifying-glass-solid"
          :placeholder="$t('select.search_statistic_setting')"
          class="w-full"
          :autofocus="false"
          tabindex="-1"
          :ui="{
            base: 'ring-input! text-center',
          }"
        />

        <div class="flex-1 flex flex-col gap-2 max-h-[calc(60dvh-4rem)] overflow-y-auto">
          <div v-for="statisticSetting in filteredStatisticSettings" :key="statisticSetting.id" class="flex flex-col gap-4">
            <div class="flex flex-col gap-2">
              <div
                class="glass-sm rounded-lg glass-hoverable p-3 flex items-center justify-between gap-2"
                :class="{ active: statisticSettingId === statisticSetting.id }"
                @click="selectStatisticSetting(statisticSetting)"
              >
                <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar">
                  <p class="font-semibold whitespace-nowrap">{{ statisticSetting.name }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { StatisticSetting } from '~/database/schemas'

const { t: $t } = useI18n()
const { allStatisticSettingMap } = useReports()

// ---------- Properties ----------
interface Props {
  modelValue?: string
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
});
const emit = defineEmits<{
  'update:modelValue': [modelValue: string]
  'close': []
}>();

// ---------- Data ----------
const statisticSettingId = computed({
  get: () => props.modelValue,
  set: (value) => {
    emit('update:modelValue', value as string)
  }
})
const search = ref('')
const filteredStatisticSettings = computed(() => {
  return statisticSettings.value.filter(statisticSetting => statisticSetting.name?.toLowerCase().includes(search.value.toLowerCase()))
})
const statisticSettings: ComputedRef<StatisticSetting[]> = computed(() => {
  return [
    ...Object.values(allStatisticSettingMap.value),
    {
      id: undefined,
      name: $t('common.default'),
    }
  ] as StatisticSetting[]
})

// ---------- Function ---------- 
/**
 * 選擇子類別
 * @param subcategory 子類別
 */
const selectStatisticSetting = (statisticSetting: StatisticSetting) => {
  statisticSettingId.value = statisticSetting.id
  emit('close')
}
</script>
