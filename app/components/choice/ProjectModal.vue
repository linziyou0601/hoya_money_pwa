<template>
  <TemplateModal
    :icon="'i-heroicons-folder-solid'"
    :title="$t('select.select_project')"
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
          :placeholder="$t('select.search_project')"
          class="w-full"
          :autofocus="false"
          tabindex="-1"
          :ui="{
            base: 'ring-input! text-center',
          }"
        />

        <div class="flex-1 flex flex-col gap-2 max-h-[calc(60dvh-4rem)] overflow-y-auto">
          <div v-for="project in filteredProjects" :key="project.id" class="flex flex-col gap-4">
            <div class="flex flex-col gap-2">
              <CardProject
                :project="project"
                :date="date"
                :selected="projectIds?.includes(project.id) ?? false"
                @click="() => selectProject(project)"
              />
            </div>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { Project } from '~/database/schemas'

const { allProjectMap, getGroup } = useProjects()

// ---------- Properties ----------
interface Props {
  modelValue?: string | string[],
  date?: Date,
  multiSelect?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  date: () => getEndOfDate(),
  multiSelect: false
});
const emit = defineEmits<{
  'update:modelValue': [modelValue: string | string[]]
  'close': []
}>();

// ---------- Data ----------
const projectIds = computed({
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
const filteredProjects = computed(() => {
  return projects.value.filter(project => project.name?.toLowerCase().includes(search.value.toLowerCase()))
})
const projects: ComputedRef<Project[]> = computed(() => {
  return Object.values(allProjectMap.value)
    .filter(project => project.toBeShown)
    .filter(project => getGroup(project, props.date) === '進行中')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) ?? []
})

// ---------- Function ----------
/**
 * 選擇專案
 * @param project 專案
 */
const selectProject = (project: Project) => {
  if (props.multiSelect) {
    // 如果已選擇，則移除
    if (projectIds.value?.includes(project.id)) {
      projectIds.value = (projectIds.value as string[]).filter((id: string) => id !== project.id)
    } else {
      projectIds.value = [...(projectIds.value as string[]), project.id]
    }
  } else {
    projectIds.value = project.id
    emit('close')
  }
}
</script>
