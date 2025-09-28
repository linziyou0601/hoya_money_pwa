<template>
  <TemplateModal
    :icon="'i-heroicons-chat-bubble-bottom-center-text-solid'"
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

const { allTxnHeaderMap, allTxnHeaderToDetailMap } = useTransactions()

interface Props {
  comment?: string;
  filteredCategoryIds?: string[];
}
const props = withDefaults(defineProps<Props>(), {
  comment: '',
  filteredCategoryIds: () => []
});
const emit = defineEmits<{
  'close': [],
  'confirm': [comment: string]
}>();

// ---------- Data ----------
const commentValue = ref(props.comment)
const comments: ComputedRef<string[]> = computed(() => {
  const keywords = commentValue.value.toLowerCase().split(" ");
  // 取得現在時段
  const filteredTimeSegment = getDateSegment(new Date());
  // 取得和現在時段相同的交易的備註並依時間倒序
  return Object.values(allTxnHeaderMap.value)
    // 過濾掉沒有備註的或備註不符合關鍵字的並倒序
    .filter((item) => !!item.comment)
    .filter((item) => keywords.some(k => item.comment!.toLowerCase().includes(k)))
    .sort((a, b) => b.datetime.getTime() - a.datetime.getTime())
    // 過濾掉不符合分類和時段的
    .filter((item) => 
      props.filteredCategoryIds.length === 0
        || allTxnHeaderToDetailMap.value[item.id]?.some(detail => props.filteredCategoryIds.includes(detail.categoryId!))
    )
    .filter((item) => getDateSegment(item.datetime) === filteredTimeSegment)
    // 取得備註
    .map((item) => item.comment!)
    // 去重複
    .filter((item, index, self) => self.indexOf(item) === index)
    .slice(0, 20)
});
const { list, containerProps, wrapperProps } = useVirtualList(comments, {
  itemHeight: 10,
})
</script>
