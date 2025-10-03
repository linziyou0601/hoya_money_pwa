<template>
  <TemplateModal
    :actions="actions"
  >
    <template #content>
      <div class="flex flex-col gap-2">
        <div class="relative">
          <!-- Title -->
          <div class="flex justify-center items-center gap-4 pt-2">
            <div class="flex justify-center items-center">
              <ColorableIcon
                :icon-color-value="transactionInfo.iconColor"
                :icon-path-value="transactionInfo.iconPath"
                :size="10"
                :rounded="2"
              />
            </div>

            <div class="flex justify-center items-center">
              <div class="text-xl font-bold">{{ [transactionInfo.categoryName, transactionInfo.subCategoryName].filter(Boolean).join(' - ') }}</div>
            </div>
          </div>

          <!-- Balance -->
          <div class="flex justify-center items-center gap-2 pb-2">
            <div class="flex flex-col">
              <div class="text-2xs text-muted">{{ $t('periodic.amount') }}</div>
              <div class="text-sm font-bold">{{ transactionInfo.currency }}</div>
            </div>
            <div class="flex flex-col">
              <p
                class="text-3xl font-bold"
                :class="amountClass"
              >{{ formatAmount({
                amount: transactionInfo.amount,
                currency: transactionInfo.currency!,
                withSymbol: false,
                compactDigits: 6
              }) }}</p>
            </div>
          </div>

          <!-- Copy Icon -->
          <div v-if="copyable" class="absolute top-0 left-0">
            <UButton
              variant="soft"
              class="rounded-lg py-1.5 flex items-center justify-center"
              @click="emit('copy')"
            >
              <UIcon
                name="i-heroicons-document-duplicate-solid"
                class="w-4 h-4"
              />
            </UButton>
          </div>

          <!-- Merge Icon -->
          <div v-if="mergeable" class="absolute top-0 right-0">
            <UButton
              variant="soft"
              class="rounded-lg py-1.5 flex items-center justify-center"
              @click="emit('merge')"
            >
              <UIcon
                name="ic:baseline-call-merge"
                class="w-4 h-4"
              />
            </UButton>
          </div>
        </div>

        <!-- Data Grid -->
        <div class="grid grid-cols-2 gap-2">
          <div class="bg-white/40 dark:bg-neutral-500/20 rounded-md px-4 py-2 flex flex-col">
            <div class="text-xs text-muted">{{ $t('transaction.date') }}</div>
            <div class="font-bold">{{ formatYYYYMMDDText(transactionInfo.txnHeader.datetime) }}</div>
          </div>
          <div class="bg-white/40 dark:bg-neutral-500/20 rounded-md px-4 py-2 flex flex-col">
            <div class="text-xs text-muted">{{ $t('transaction.time') }}</div>
            <div class="font-bold">{{ formatHHmmssText(transactionInfo.txnHeader.datetime) }}</div>
          </div>
          <div class="bg-white/40 dark:bg-neutral-500/20 rounded-md px-4 py-2 flex flex-col">
            <div class="text-xs text-muted">{{ $t('transaction.project') }}</div>
            <div class="font-bold">{{ projectName }}</div>
          </div>
          <div class="bg-white/40 dark:bg-neutral-500/20 rounded-md px-4 py-2 flex flex-col">
            <div class="text-xs text-muted">{{ $t('transaction.periodic') }}</div>
            <div class="font-bold">{{ periodicDescription }}</div>
          </div>
          <div class="col-span-2 bg-white/40 dark:bg-neutral-500/20 rounded-md px-4 py-2 flex flex-col">
            <div class="text-xs text-muted">{{ $t('transaction.account') }}</div>
            <div class="font-bold whitespace-pre-line">{{ accountName }}</div>
          </div>
          <div class="col-span-2 bg-white/40 dark:bg-neutral-500/20 rounded-md px-4 py-2 flex flex-col max-h-[6rem] overflow-y-auto no-scrollbar">
            <div class="text-xs text-muted">{{ $t('transaction.comment') }}</div>
            <div class="font-bold whitespace-pre-line">{{ transactionInfo.comment }}</div>
          </div>
          <div v-if="tags.length > 0" class="col-span-2 flex flex-wrap gap-1">
            <div v-for="tag in tags" :key="tag" class="bg-white/40 dark:bg-neutral-500/20 rounded-md px-3 py-1 text-xs text-primary-600 dark:text-primary-500">
              {{ tag }}
            </div>
          </div>
        </div>

        <!-- Transaction List -->
        <div v-if="transactionDetailStatisticInfos.length > 1" class="flex-1 flex flex-col gap-2 min-h-0 overflow-y-auto">
          <div v-for="(item, index) in transactionDetailStatisticInfos" :key="index">
            <!-- Date Transaction -->
            <CardTransaction
              :key="index"
              :transaction-info="item"
              :selected="false"
            />
          </div>
        </div>

        <!-- Actions Button -->
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { ComposerTranslation } from 'vue-i18n';
import type { ActionItems } from '~/types/item';
import type { TransactionInfo } from '~/types/transaction';

const { t: $t } = useI18n()
const { getRRuleDescription } = usePeriodics()
const { getDetailTransactionStatisticInfo, getTransactionDetailInfo } = useTransactionStatistics()

interface Props {
  transactionInfo: TransactionInfo,
  editable?: boolean,
  copyable?: boolean,
  mergeable?: boolean,
  realizable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  editable: true,
  copyable: false,
  mergeable: false,
  realizable: false
});

const emit = defineEmits<{
  'close': []
  'edit': []
  'copy': []
  'merge': []
  'realize': []
}>();

// ---------- Data ----------
// 按鈕
const actions = computed(() => {
  const result: ActionItems[] = [
    {
      label: $t('common.close'),
      icon: 'i-heroicons-x-circle-solid',
      color: 'gray',
      onClick: () => emit('close')
    }
  ]
  if (props.editable) {
    result.push({
      label: $t('common.edit'),
      icon: 'i-heroicons-pencil-solid',
      color: 'blue',
      onClick: () => emit('edit')
    })
  }
  if (props.realizable) {
    result.push({
      label: $t('common.realize'),
      icon: 'i-heroicons-check-circle-solid',
      color: 'blue',  
      onClick: () => emit('realize')
    })
  }
  return result
})
// 交易明細統計資訊
const transactionDetailStatisticInfos = computed(() => {
  // 先從DB取得交易明細統計資訊
  const txDs = getDetailTransactionStatisticInfo((txnDetail, _) => {
    return txnDetail.txnHeaderId === props.transactionInfo.txnHeader.id
  }, undefined, undefined, props.transactionInfo.txnHeader.settlementCurrency!).value
  if (txDs.length) {
    return txDs
  }

  // 如果沒有交易明細統計資訊，則從txnInfo取得交易明細資訊
  return getTransactionDetailInfo(props.transactionInfo).value
})
// 金額類型
const amountClass = computed(() => {
  return props.transactionInfo.amountType === '轉移'
    ? 'text-amount-primary'
    : props.transactionInfo.amountType === '收入'
      ? 'text-amount-success'
      : 'text-amount-negative'
})
// 專案名稱
const projectName = computed(() => {
  if (props.transactionInfo.projectNames.length > 1) {
    return $t("transaction.number_of_projects", {
      count: props.transactionInfo.projectNames.length,
    });
  } else {
    return props.transactionInfo.projectNames[0] ?? $t("transaction.no_project");
  }
})
// 週期性描述
const periodicDescription = computed(() => {
  return getRRuleDescription($t as unknown as ComposerTranslation, props.transactionInfo.periodic?.rrule ?? '', true).value
})
// 帳戶名稱
const accountName = computed(() => {
  if (transactionDetailStatisticInfos.value.length === 1
    && transactionDetailStatisticInfos.value[0]?.amountType === '轉移') {
    return props.transactionInfo.accountNames.join('\n→ ')
  } else if (props.transactionInfo.accountNames.length > 1) {
    return $t("transaction.number_of_accounts", {
      count: props.transactionInfo.accountNames.length,
    });
  } else {
    return props.transactionInfo.accountNames[0];
  }
})
// 標籤
const tags = computed(() => {
  return extractTags(props.transactionInfo.comment)
})
</script>
