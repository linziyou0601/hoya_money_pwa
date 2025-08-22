<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    v-model:selected-transaction-id-value="selectedTransactionId"
    :header-title="headerTitle"
    :show-detail="showProjectDetail"
    :detail-layout-class="showProjectDetail ? 'md:glass md:rounded-lg md:bg-default-glass' : ''"
  >
    <template #header-left>
      <UButton v-if="showProjectDetail" variant="ghost" size="sm" class="p-2" @click="handleBackClick">
        <UIcon name="i-heroicons-chevron-left-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #header-right> 
      <UButton v-if="showDeleteButton" variant="ghost" color="error" size="sm" class="p-2" @click="handleDeleteProject">
        <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showSaveButton" variant="ghost" size="sm" class="p-2" @click="handleSaveProject">
        <UIcon name="i-heroicons-check-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showEditButton" variant="ghost" size="sm" class="p-2" @click="handleEditProject">
        <UIcon name="i-heroicons-pencil-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showAddButton" variant="ghost" size="sm" class="p-2" :class="showProjectDetail ? 'hidden md:block' : ''" @click="handleAddProject">
        <UIcon name="i-heroicons-plus-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-4 top-nav-spacing">
        <!-- Project Overview -->
        <div class="flex-[0_0_auto] flex flex-col gap-2 py-4 overflow-x-auto">
          <!-- Total Projects -->
          <div class="flex justify-center items-center gap-2">
            <div class="flex flex-col">
              <div class="text-2xs text-muted">{{ $t('project.total_projects') }}</div>
              <div class="text-sm font-semibold">{{ $t('pages.project') }}</div>
            </div>
            <div class="flex flex-col">
              <p class="text-3xl font-bold text-amount-primary">{{ totalProjects }}</p>
            </div>
          </div>
        </div>

        <!-- Project List -->
        <template v-if="groupedProjects.length > 0">
          <div class="flex-1 flex flex-col gap-2 bottom-nav-spacing">
            <div v-for="groupedProject in groupedProjects" :key="groupedProject.group" class="flex flex-col gap-2">
              <!-- Group Header -->
              <div class="flex items-center justify-between px-2">
                <h2 class="text-sm font-semibold">{{ groupedProject.group }} ({{ groupedProject.projects.length }})</h2>
              </div>

                    <!-- Group Projects -->
              <draggable
                v-model="groupedProject.projects"
                item-key="id"
                class="flex flex-col gap-2"
                :delay="300"
                @change="handleMoveProjectOrder"
              >
                <template #item="{ element }">
                  <div class="div-prevent-not-move">
                    <CardProject
                      :project="element"
                      :date="atMoment"
                      :selected="selectedProject?.id === element.id"
                      @click="handleProjectClick(element)"
                    />
                  </div>
                </template>
              </draggable>
            </div>
          </div>
        </template>
        <template v-else>
          <div class="flex-1 flex flex-col gap-2 justify-center items-center bottom-nav-spacing">
            <UIcon name="i-heroicons-folder-solid" class="w-16 h-16 text-muted" />
            <p class="text-muted">{{ $t('project.no_projects') }}</p>
          </div>
        </template>
      </div>
    </template>

    <template #detail>
      <PanelProjectEdit
        v-if="showProjectEdit" 
        :date="atMoment"
        :model-value="selectedProject ?? {}"
        @update:model-value="selectedProject = $event"
      />
      <PanelProjectInfo
        v-else-if="showProjectDetail"
        :project="(selectedProject as Project)"
        :date="atMoment"
        @select-transaction="selectedTransactionId = $event"
      />
      <template v-else>
        <div class="flex flex-col gap-2 justify-center items-center h-full">
          <UIcon name="i-heroicons-folder-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('project.no_selected_project') }}</p>
        </div>
      </template>
    </template>
  </MainContentLayout>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import draggable from "vuedraggable";
import type { Project, NewProject } from '~/database/schemas';

const { t: $t } = useI18n()
const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

const { getCurrency } = useProfile()
const { currentLedger } = useLedgers()
const { allProjectMap, add, update, remove, updateOrders, getGroup } = useProjects()

interface GroupedProject {
  group: string;
  projects: Project[];
}

// 頁面元資料
definePageMeta({
  layout: false
})

// ---------- App Data ----------
// 選中的交易資訊
const selectedTransactionId = ref<string | undefined>(undefined)

// ---------- Data ----------
// 頁面標題
const headerTitle = computed(() => {
  if (showProjectEdit.value) {
    return selectedProject.value?.id ? $t('project.project_edit') : $t('project.project_add')
  }
  return selectedProject.value?.name ?? $t('pages.project')
})
// 目前日期
const atMoment = new Date()
// 分組排序
const groupOrderList = Object.keys(PROJECT_GROUP_MAP)
// 分組後的專案列表
const groupedProjects: ComputedRef<GroupedProject[]> = computed(() => {
  const grouped = Object.values(allProjectMap.value).reduce((acc, project) => {
    const group = getGroup(project, atMoment)
    if (!acc[group]) {
      acc[group] = []
    }
    acc[group].push(project)
    return acc
  }, {} as Record<string, Project[]>)

  return Object.entries(grouped).map(([group, projects]) => ({
    group,
    projects: projects.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  })).sort((a, b) => groupOrderList.indexOf(a.group) - groupOrderList.indexOf(b.group)) ?? []
})
// 專案總數
const totalProjects = computed(() => Object.values(allProjectMap.value).length)

// ---------- Data for Detail ----------
// 選中的專案
const selectedProject = ref<Partial<Project> | null>(null)
// 編輯狀態切換
const isEditing = ref(false)
// 是否顯示專案詳細資訊
const showProjectDetail = computed(() => {
  return selectedProject.value !== null
})
// 是否顯示專案編輯區域
const showProjectEdit = computed(() => {
  return showProjectDetail.value && isEditing.value
})
// 是否顯示新增按鈕
const showAddButton = computed(() => {
  return !showProjectEdit.value
})
// 是否顯示編輯按鈕
const showEditButton = computed(() => {
  return showProjectDetail.value && !!selectedProject.value?.id && !isEditing.value
})
// 是否顯示儲存按鈕
const showSaveButton = computed(() => {
  return showProjectEdit.value
})
// 是否顯示刪除按鈕
const showDeleteButton = computed(() => {
  return showProjectEdit.value && !!selectedProject.value?.id
})

// ---------- Functions ----------
/**
 * 點擊返回按鈕
 */
const handleBackClick = (): void => {
  selectedProject.value = null
  isEditing.value = false
}

/**
 * 點擊專案
 * @param project 點擊的專案
 */
const handleProjectClick = (project: Partial<Project>): void => {
  if (isEditing.value) {
    showNotify({ text: 'common.please_finish_editing' })
    return
  }
  selectedProject.value = {
    id: project.id,
    ledgerId: project.ledgerId ?? currentLedger.value?.id,
    name: project.name ?? '',
    currency: project.currency ?? getCurrency.value,
    iconPath: project.iconPath ?? 'assets/accounts/coins.png',
    iconColor: project.iconColor ?? '#00aec4',
    totalBudget: project.totalBudget ?? 0,
    threshold: project.threshold ?? 0.3,
    avgPerDay: project.avgPerDay ?? '固定金額',
    toBeShown: project.toBeShown ?? true,
    order: project.order ?? -1,
    periodic: JSON.parse(JSON.stringify(project.periodic ?? { type: '每月', startDay: 1 })),
    typeBudgets: JSON.parse(JSON.stringify(project.typeBudgets ?? {})),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  }
}

/**
 * 新增專案
 */
const handleAddProject = (): void => {
  handleProjectClick({})
  isEditing.value = true
}

/**
 * 編輯專案
 */
const handleEditProject = (): void => {
  isEditing.value = true
}

/**
 * 點擊儲存專案
 */
const handleSaveProject = async (): Promise<void> => {
  try {
    // 檢查並拋出錯誤
    if (!selectedProject.value?.name) {
      throw new Error('project.please_set_name')
    }

    // 儲存專案
    showLoading()
    if (selectedProject.value?.id) {
      await update(selectedProject.value.id!, selectedProject.value)
    } else {
      await add(selectedProject.value as NewProject)
    }
    selectedProject.value = null
    isEditing.value = false
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 點擊刪除專案
 */
const handleDeleteProject = async (): Promise<void> => {
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: $t('project.confirm_delete_project', { name: selectedProject.value?.name }),
    mainActionColor: 'red',
    confirmAction: async () => {
      if (selectedProject.value?.id) {
        try {
          await remove(selectedProject.value.id)
          selectedProject.value = null
          isEditing.value = false
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideYesNo()
        }
      }
    }
  })
}

/**
 * 移動專案順序
 */
const handleMoveProjectOrder = async (event: { moved: { element: Project, oldIndex: number, newIndex: number } }): Promise<void> => {
  if (!event.moved) return;
  // 取得oldIndex和newIndex
  const oldIndex = event.moved.oldIndex
  const newIndex = event.moved.newIndex
  // 原始順序
  const group = getGroup(event.moved.element, atMoment)
  const projects = groupedProjects.value.find(groupedProject => groupedProject.group === group)?.projects ?? []
  const orders = projects.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((project, index) => ({
    id: project.id,
    order: index
  }))
  // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
  orders.splice(newIndex, 0, orders.splice(oldIndex, 1)[0]!);
  // 重新排序
  let orderIndex = 1;
  const newOrders = orders.map((order) => {
    order.order = orderIndex++;
    return order
  })
  // 更新順序
  try {
    showLoading()
    await updateOrders(newOrders)
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}
</script>