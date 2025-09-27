<template>
  <div class="modal-wrapper" :style="{ zIndex: zIndex }">
    <div class="modal-content">
      <div class="h-full max-h-[95dvh] w-full flex flex-col items-center justify-center glass-lg rounded-4xl py-4 px-4 gap-4">
        <!-- Icon -->
        <div v-if="icon" class="flex-shrink-0 w-12 h-12 bg-neutral-500/20 dark:bg-neutral-500/20 rounded-lg flex items-center justify-center">
          <UIcon  :name="icon"  class="w-8 h-8 text-white" />
        </div>

        <!-- Header -->
        <div v-if="title" class="flex justify-between items-center w-full">
          <div class="flex-1 flex justify-start items-center gap-0"> 
            <UButton
              v-for="action in headerLeftActions"
              :key="action.label"
              variant="soft"
              :color="convertActionColorToUiColor(action.color)"
              class="rounded-lg py-1.5 flex items-center justify-center"
              @click="action.onClick"
            >
              <UIcon v-if="action.icon" :name="action.icon" class="w-4 h-4" />
              {{ action.label }}
            </UButton>
          </div>
          <div class="text-lg font-bold text-center">
            {{ title }}
          </div>
          <div class="flex-1 flex justify-end items-center gap-0"> 
            <UButton
              v-for="action in headerRightActions"
              :key="action.label"
              variant="soft"
              :color="convertActionColorToUiColor(action.color)"
              class="rounded-lg py-1.5 flex items-center justify-center"
              @click="action.onClick"
            >
              <UIcon v-if="action.icon" :name="action.icon" class="w-4 h-4" />
              {{ action.label }}
            </UButton>
          </div>
        </div>

        <!-- Content -->
        <div
          class="flex-1 min-h-0 w-full overflow-y-auto no-scrollbar"
        >
          <slot name="content" />
        </div>

        <!-- Footer -->
        <template v-if="actions">
          <div class="flex justify-center items-center gap-4 w-full">
            <UButton
              v-for="action in actions"
              :key="action.label"
              :block="true"
              class="flex-1 rounded-xl py-2 flex items-center justify-center"
              :class="getActionClass(action.color, action.class)"
              @click="action.onClick"
            >
              <UIcon v-if="action.icon" :name="action.icon" class="w-4 h-4" />
              {{ action.label }}
            </UButton>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { ActionItems } from '~/types/item'

interface Props {
  icon?: string
  title?: string
  headerLeftActions?: ActionItems[]
  headerRightActions?: ActionItems[]
  actions?: ActionItems[],
  zIndex?: number
}
defineProps<Props>()

// ---------- Function ----------
/**
 * 將 action 的 color 轉換為 Ui 的 color
 * @param color 按鈕顏色
 * @returns Ui 的 color
 */
const convertActionColorToUiColor = (color: 'blue' | 'red' | 'gray' | undefined) => {
  return color === 'blue' ? 'primary' : color === 'red' ? 'error' : color === 'gray' ? 'neutral' : undefined
}

/**
 * 取得按鈕的 class
 * @param color 按鈕顏色
 * @param classValue 按鈕的 class
 * @returns 按鈕的 class
 */
const getActionClass = (color: 'blue' | 'red' | 'gray' | undefined, classValue: string | undefined) => {
  return [
    color === 'blue' && 'bg-sky-600/60 dark:bg-sky-500/60 hover:bg-sky-600/70 dark:hover:bg-sky-500/70 text-white',
    color === 'red' && 'bg-error-600/60 dark:bg-error-500/60 hover:bg-error-600/70 dark:hover:bg-error-500/70 text-white',
    color === 'gray' && 'bg-neutral-600/60 dark:bg-neutral-500/60 hover:bg-neutral-600/70 dark:hover:bg-neutral-500/70 text-white',
    classValue
  ]
}
</script>

<style scoped>
@import '~/assets/css/main.css';

.modal-wrapper {
  @apply fixed top-0 left-0 right-0 z-1000 p-4;
  bottom: env(keyboard-inset-height, 0);

  @apply flex flex-col items-center justify-center;
  @apply bg-black/30 dark:bg-black/40 backdrop-blur-sm;
}

.modal-content {
  @apply max-h-full w-full;
  @apply overflow-visible bg-transparent border-0! ring-0! rounded-4xl;
}
</style>