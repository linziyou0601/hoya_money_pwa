<template>
  <TemplateModal
    :icon="'i-heroicons-currency-dollar-solid'"
    :title="$t('select.select_currency')"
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
          :placeholder="$t('select.search_currency')"
          class="w-full"
          :autofocus="false"
          tabindex="-1"
          :ui="{
            base: 'ring-input! text-center',
          }"
        />

        <div class="flex-1 flex flex-col gap-2 max-h-[calc(60dvh-4rem)] overflow-y-auto">
          <div
            v-for="(item, index) in filteredCurrencies"
            :key="index"
            class="rounded-lg cursor-pointer p-2 bg-neutral-400/20 dark:bg-neutral-500/20 hover:bg-neutral-400/30 dark:hover:bg-neutral-500/30"
            @click="() => {
              emit('update:modelValue', item.value as string)
              emit('close')
            }"
          >
            <div class="text-sm font-bold text-center">{{ item.label }}</div>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
const { locale } = useI18n()

interface Props {
  modelValue?: string,
  limitCurrencies?: string[]
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: 'TWD',
  limitCurrencies: () => []
});
const emit = defineEmits<{
  'update:modelValue': [modelValue: string]
  'close': []
}>();

// ---------- Data ----------
const search = ref('')
const filteredCurrencies = computed(() => {
  return currencies.value.filter(item => item.label.toLowerCase().includes(search.value.toLowerCase()))
})
const currencies: ComputedRef<ChoiceItem[]> = computed(() =>
  Object.values(CURRENCY_MAP).map((item) => {
    const localeText = locale.value === "en"
      ? item.en : locale.value === "zh-CN"
      ? item.zh_CN : item.zh_TW;
    return {
      value: item.value,
      label: `${item.emoji} ${item.value} - ${localeText}`
    }
  }).filter(item => {
    if (props.limitCurrencies?.length > 0) {
      return props.limitCurrencies.includes(item.value as string)
    }
    return true
  })
);
</script>
