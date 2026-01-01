<template>
  <TemplateModal
    :icon="'i-heroicons-wallet-solid'"
    :title="$t('select.select_account')"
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
          :placeholder="$t('select.search_account')"
          class="w-full"
          :autofocus="false"
          tabindex="-1"
          :ui="{
            base: 'ring-input! text-center',
          }"
        />

        <div class="flex-1 flex flex-col gap-2 max-h-[calc(60dvh-4rem)] overflow-y-auto">
          <div v-for="groupedAccount in filteredGroupedAccounts" :key="groupedAccount.group" class="flex flex-col gap-4">
            <div class="flex flex-col gap-2">
              <!-- Group Header -->
              <div class="flex items-center justify-between px-2">
                <h2 class="text-sm font-semibold">{{ groupedAccount.group }} ({{ groupedAccount.accounts.length }})</h2>
              </div>

              <!-- Group Accounts -->
              <CardAccount
                v-for="account in groupedAccount.accounts" 
                :key="account.id"
                :account="account"
                :date="date"
                :selected="accountIds?.includes(account.id) ?? false"
                @click="() => selectAccount(account)"
              />
            </div>
          </div>
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { Account } from '~/database/schemas'

const { t: $t } = useI18n()

const { allAccountMap, getGroup } = useAccounts()
const { allTxnHeaderMap, allTxnHeaderToDetailMap } = useTransactions()

interface GroupedAccount {
  group: string;
  accounts: Account[];
}

// ---------- Properties ----------
interface Props {
  modelValue?: string | string[],
  date?: Date,
  multiSelect?: boolean,
  excludeIds?: string[],
  filteredCategoryIds?: string[],
  showRecommended?: boolean,
  showNotToBeCounted?: boolean,
  showNotToBeShown?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  date: () => getEndOfDate(),
  multiSelect: false,
  excludeIds: () => [],
  filteredCategoryIds: () => [],
  showRecommended: false,
  showNotToBeCounted: true,
  showNotToBeShown: false
});
const emit = defineEmits<{
  'update:modelValue': [modelValue: string | string[]]
  'close': []
}>();

// ---------- Data ----------
// 選擇的帳戶
const accountIds = computed({
  get: () => props.modelValue,
  set: (value) => {
    if (props.multiSelect) {
      emit('update:modelValue', value as string[])
    } else {
      emit('update:modelValue', value as string)
    }
  }
})
// 搜尋
const search = ref('')
// 過濾後的帳戶分組
const filteredGroupedAccounts = computed(() => {
  return groupedAccounts.value.map(item => {
    return {
      ...item,
      accounts: item.accounts
        // 過濾排除的帳戶
        .filter(account => !props.excludeIds.includes(account.id))
        // 過濾搜尋
        .filter(account => account.name?.toLowerCase().includes(search.value.toLowerCase()) || item.group.toLowerCase().includes(search.value.toLowerCase()))
    }
  }).filter(item => item.accounts.length > 0)
})
// 帳戶分組順序
const groupOrderList = Object.keys(ACCOUNT_GROUP_MAP)
// 帳戶分組
const groupedAccounts: ComputedRef<GroupedAccount[]> = computed(() => {
  // 分組
  const grouped = Object.values(allAccountMap.value).reduce((acc, account) => {
    const group = getGroup(account)
    if (!acc[group]) {
      acc[group] = []
    }
    acc[group].push(account)
    return acc
  }, {} as Record<string, Account[]>)

  // 處理不計入總額和封存的帳戶
  const result = Object.entries(grouped).map(([group, accounts]) => ({
    group,
    accounts: accounts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }))
    .filter(item => item.group !== '不計入總額' || props.showNotToBeCounted)
    .filter(item => item.group !== '封存' || props.showNotToBeShown)
    .sort((a, b) => groupOrderList.indexOf(a.group) - groupOrderList.indexOf(b.group)) ?? []

  // 取得現在時段
  const filteredTimeSegment = getDateSegment(new Date());
  // 找出建議的帳戶
  if (props.showRecommended) {
    const recentRecommendedAccounts = Object.values(allTxnHeaderMap.value)
      // 倒序
      .sort((a, b) => b.datetime.getTime() - a.datetime.getTime())
      // 過濾掉不符合分類和時段的
      .filter((item) => 
        props.filteredCategoryIds.length === 0
          || allTxnHeaderToDetailMap.value[item.id]?.some(detail => props.filteredCategoryIds.includes(detail.categoryId!))
      )
      .filter((item) => getDateSegment(item.datetime) === filteredTimeSegment)
      // 取得打平的帳戶
      .map(item => allTxnHeaderToDetailMap.value[item.id] ?? []).flat()
      .map(item => [item?.accountOutId, item?.accountInId].filter(id => !!id)).flat()
      // 去重複並轉換為帳戶本身
      .filter((item, index, self) => self.findIndex(t => t === item) === index)
      .map(id => allAccountMap.value[id as string])
      .filter(item => !!item)
      .slice(0, 3)
    result.unshift({
      group: $t('common.recent_recommended'),
      accounts: recentRecommendedAccounts
    })
  }

  return result
})

// ---------- Function ----------
/**
 * 選擇帳戶
 * @param account 帳戶
 */
const selectAccount = (account: Account) => {
  if (props.multiSelect) {
    // 如果已選擇，則移除
    if (accountIds.value?.includes(account.id)) {
      accountIds.value = (accountIds.value as string[]).filter((id: string) => id !== account.id)
    } else {
      accountIds.value = [...(accountIds.value as string[]), account.id]
    }
  } else {
    accountIds.value = account.id
    emit('close')
  }
}
</script>
