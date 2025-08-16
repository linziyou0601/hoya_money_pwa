<template>
  <TemplateModal
    :icon="'i-heroicons-square-3-stack-3d-solid'"
    :title="$t('select.select_icon')"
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
      <div
        class="grid gap-2 justify-center max-h-[calc(60dvh-4rem)] overflow-y-auto"
        :style="`grid-template-columns: repeat(auto-fill, ${size});`"
      >
        <div
          v-for="(item, index) in icons"
          :key="index"
        >
          <ColorableIcon
            :icon-color-value="iconColor"
            :icon-path-value="item.value.toString()"
            @click="() => {
              emit('update:modelValue', item.value.toString())
              emit('close')
            }"
          />
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
interface Props {
  modelValue?: string | null
  iconColor?: string
  size?: string | null
}
withDefaults(defineProps<Props>(), {
  modelValue: null,
  iconColor: "#00aec4",
  size: "65px",
});
const emit = defineEmits<{
  'close': []
  'update:modelValue': [modelValue: string]
}>();

// ---------- Data ----------
const icons: ComputedRef<ChoiceItem[]> = computed(() => {
  return [
    ...ACCOUNT_ICON_LIST,
    ...BUILTIN_ICON_LIST,
  ];
});
</script>
