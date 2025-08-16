<template>
  <AppLayout
    v-model:selected-transaction-id-value="selectedTransactionId"
    :header-title="headerTitle"
  >
    <template #header-left>
      <div class="flex-1 flex justify-start items-center gap-0"> 
        <slot name="header-left" />
      </div>
    </template>
    <template #header-right>
      <div class="flex-1 flex justify-end items-center gap-0"> 
        <slot name="header-right" />
      </div>
    </template>
    <div class="flex gap-4 h-full">
      <!-- Master -->
      <div
        class="flex-1 flex flex-col gap-4 w-full min-h-0 overflow-x-hidden overflow-y-auto no-scrollbar"
        :class="{
          'hidden': showDetail,
          'md:flex': showDetail && !fullDetailMode,
        }"
      >
        <slot name="master" />
      </div>

      <!-- Detail - 當是 md 時，要有上下間距表示是個面板 -->
      <div
        class="flex-1 overflow-x-hidden"
        :class="{
          'hidden md:block': !showDetail,
          'md:pt-20 md:pb-20 lg:pt-16 lg:pb-0': showDetail,
        }"
      >
        <div class="flex flex-col gap-4 w-full h-full min-h-0 overflow-y-auto no-scrollbar" :class="detailLayoutClass">
          <slot name="detail" />
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script lang="ts" setup>
// ---------- Properties ----------
interface Props {
  selectedTransactionIdValue?: string
  headerTitle?: string
  showDetail: boolean
  fullDetailMode?: boolean
  detailLayoutClass?: string
}

const props = withDefaults(defineProps<Props>(), {
  selectedTransactionIdValue: undefined,
  headerTitle: undefined,
  fullDetailMode: false,
  detailLayoutClass: undefined
})

const emit = defineEmits<{
  'update:selectedTransactionIdValue': [selectedTransactionIdValue?: string]
}>()

// ---------- Data ----------
// 選中的交易資訊 - 代理給 AppLayout 使用
const selectedTransactionId = computed({
  get: () => props.selectedTransactionIdValue,
  set: (value) => {
    emit('update:selectedTransactionIdValue', value)
  }
})
</script>
