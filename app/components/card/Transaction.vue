<template>
  <!--  border-b border-accented last:border-b-0 -->
  <div
    class="glass-sm rounded-lg glass-hoverable py-2.5 px-3 flex items-center justify-between gap-2"
    :class="{
      active: selected,
      'border-2 border-dashed border-primary/30': selected
    }"
  >
    <ColorableIcon
      v-if="showIcon" 
      :icon-color-value="transactionInfo.iconColor!"
      :icon-path-value="transactionInfo.iconPath!"
      :size="10"
      :rounded="2"
    />

    <div class="flex-1 flex flex-col gap-1 min-w-0">
      <!-- 上半邊 -->
      <div class="flex-1 flex items-center gap-1">
        <!-- 左半邊 -->
        <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar">
          <p class="font-semibold whitespace-nowrap">{{ [transactionInfo.categoryName, transactionInfo.subCategoryName].filter(Boolean).join(' - ') }}</p>
        </div>

        <!-- 右半邊 -->
        <p
          class="flex-1 font-semibold whitespace-nowrap text-right"
          :class="amountClass"
        >
          {{ formatAmount({
            amount: transactionInfo.amount,
            currency: transactionInfo.currency!,
            withSymbol: true,
          }) }}
        </p>
      </div>

      <!-- 下半邊 -->
      <div class="flex-1 flex items-center gap-1">
        <!-- 左半邊 -->
        <p class="max-w-1/3 text-xs text-muted whitespace-nowrap truncate text-ellipsis">{{ transactionInfo.comment }}</p>

        <!-- 右半邊 -->
        <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar flex gap-1" style="direction: rtl">
          <UBadge
            v-for="tag in tags"
            :key="tag.name"
            variant="soft"
            class="whitespace-nowrap py-0.5"
            :class="`badge-${tag.type}`"
          >
            {{ tag.name }}
          </UBadge>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { TransactionInfo } from '~/types/transaction'

interface Tag {
  name: string,
  type: 'project' | 'account' | 'arrow' | 'tag',
}

// ---------- Properties ----------
interface Props {
  transactionInfo: TransactionInfo,
  selected: boolean,
  showIcon?: boolean,
}

const props = withDefaults(defineProps<Props>(), {
  showIcon: true,
})

// ---------- Data ----------
const tags = computed(() => {
  const result: Tag[] = []
  // 帳戶
  if (props.transactionInfo.accountNames.length === 2 && props.transactionInfo.amountType === '轉移') {
    result.push({ name: props.transactionInfo.accountNames[0]!, type: 'account' })
    result.push({ name: '→', type: 'arrow' })
    result.push({ name: props.transactionInfo.accountNames[1]!, type: 'account' })
  } else {
    props.transactionInfo.accountNames.forEach(name => {
      result.push({ name, type: 'account' })
    })
  }
  // 專案
  props.transactionInfo.projectNames.forEach(name => {
    result.push({ name, type: 'project' })
  })
  // 標籤
  const txnTags = extractTags(props.transactionInfo.comment)
  if (txnTags.length > 0) {
    txnTags.forEach(tag => {
      result.push({ name: `${tag}#`, type: 'tag' })
    })
  }
  return result.reverse()
})
const amountClass = computed(() => {
  return props.transactionInfo.amountType === '轉移'
    ? 'text-amount-primary'
    : props.transactionInfo.amountType === '收入'
      ? 'text-amount-success'
      : 'text-amount-negative'
})
</script>

<style scoped>
@import '~/assets/css/main.css';

.badge-project {
  @apply bg-warning-500/10 dark:bg-warning-500/10;
  @apply text-warning-800 dark:text-warning-500;
}

.badge-account {
  @apply bg-primary-600/10 dark:bg-primary-500/10;
}

.badge-arrow {
  @apply bg-transparent;
  @apply p-0
}

.badge-tag {
  @apply bg-primary-600/10 dark:bg-primary-500/10;
  @apply text-muted;
}
</style>