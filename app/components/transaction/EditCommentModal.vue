<template>
  <TemplateModal
    :icon="'i-heroicons-chat-bubble-bottom-center-text-solid'"
    :title="$t('transaction.comment')"
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => emit('close')
      },
      {
        label: $t('common.confirm'),
        icon: 'i-heroicons-check-circle-solid',
        color: 'blue',
        onClick: () => emit('confirm', commentValue)
      }
    ]"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <div v-bind="containerProps" class="flex-1 flex flex-col">
          <div v-bind="wrapperProps" class="flex-1 flex flex-col gap-2 max-h-[calc(40dvh-4rem)] overflow-y-auto">
            <div
              v-for="item in list"
              :key="item.index"
              class="rounded-lg cursor-pointer p-2 bg-neutral-400/20 dark:bg-neutral-500/20 hover:bg-neutral-400/30 dark:hover:bg-neutral-500/30"
              @click="() => {
                commentValue = item.data
              }"
            >
              <div class="text-sm font-bold text-center whitespace-pre-line">{{ item.data }}</div>
            </div>
          </div>
        </div>

        <UTextarea
          v-model="commentValue"
          :placeholder="$t('transaction.comment')"
          :rows="2"
          :maxrows="5"
          :autoresize="true"
          class="flex-1"
          :ui="{  base: 'ring-input! bg-transparent!' }" 
        />
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import { useVirtualList } from '@vueuse/core'

const { allTxnHeaderMap } = useTransactions()

interface Props {
  comment?: string
}
const props = withDefaults(defineProps<Props>(), {
  comment: ''
});
const emit = defineEmits<{
  'close': [],
  'confirm': [comment: string]
}>();

// ---------- Data ----------
const commentValue = ref(props.comment)
const comments: ComputedRef<string[]> = computed(() => {
  const keywords = commentValue.value.toLowerCase().split(" ");
  return Object.values(allTxnHeaderMap.value)
    .filter((item) => !!item.comment)
    .filter((item) => keywords.some(k => item.comment!.toLowerCase().includes(k)))
    .sort((a, b) => b.datetime.getTime() - a.datetime.getTime())
    .map((item) => item.comment!)
    .filter((item, index, self) => self.indexOf(item) === index)
    .slice(0, 20)
});
const { list, containerProps, wrapperProps } = useVirtualList(comments, {
  itemHeight: 1,
})
</script>

<style>
textarea {
  resize: none;
  /* 禁用自動縮放 */
  -webkit-user-select: none;
  user-select: none;
}
</style>