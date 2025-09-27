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
        <UInput 
          v-model="search"
          icon="i-heroicons-magnifying-glass-solid"
          :placeholder="$t('select.search_category')"
          class="w-full"
          :autofocus="false"
          tabindex="-1"
          :ui="{
            base: 'ring-input! text-center',
          }"
        />

        <div class="flex-1 flex flex-col gap-2 max-h-[calc(60dvh-4rem)] overflow-y-auto">
          <div v-for="subcategory in filteredSubcategories" :key="subcategory.id" class="flex flex-col gap-4">
            <div class="flex flex-col gap-2">
              <CardSubcategory
                :subcategory="subcategory"
                :moveable="false"
                :editable="false"
                :selected="subcategoryIds?.includes(subcategory.id) ?? false"
                @click="() => selectSubcategory(subcategory)"
              />
            </div>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { Subcategory } from '~/database/schemas'

const { t: $t } = useI18n()
const { allSubcategoryMap } = useCategories()

// ---------- Properties ----------
interface Props {
  modelValue?: string | string[],
  categoryId: string,
  multiSelect?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  multiSelect: false
});
const emit = defineEmits<{
  'update:modelValue': [modelValue: string | string[]]
  'close': []
}>();

// ---------- Data ----------
const subcategoryIds = computed({
  get: () => props.modelValue,
  set: (value) => {
    if (props.multiSelect) {
      emit('update:modelValue', value as string[])
    } else {
      emit('update:modelValue', value as string)
    }
  }
})
const search = ref('')
const filteredSubcategories = computed(() => {
  return subcategories.value.filter(subcategory => subcategory.name?.toLowerCase().includes(search.value.toLowerCase()))
})
const subcategories: ComputedRef<Subcategory[]> = computed(() => {
  return [
    ...Object.values(allSubcategoryMap.value).filter(subcategory => subcategory.categoryId === props.categoryId),
    {
      id: undefined,
      name: $t('transaction.no_category'),
      categoryId: props.categoryId,
    }
  ] as Subcategory[]
})

// ---------- Function ---------- 
/**
 * 選擇子類別
 * @param subcategory 子類別
 */
const selectSubcategory = (subcategory: Subcategory) => {
  if (props.multiSelect) {
    // 如果已選擇，則移除
    if (subcategoryIds.value?.includes(subcategory.id)) {
      subcategoryIds.value = (subcategoryIds.value as string[]).filter((id: string) => id !== subcategory.id)
    } else {
      subcategoryIds.value = [...(subcategoryIds.value as string[]), subcategory.id]
    }
  } else {
    subcategoryIds.value = subcategory.id
    emit('close')
  }
}
</script>
