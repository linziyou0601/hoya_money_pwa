<template>
  <div
    class="glass-sm rounded-lg glass-hoverable p-3 flex items-center justify-between gap-2"
    :class="{
      active: selected,
      'border-2 border-dashed border-primary/30': selected
    }"
  >
    <ColorableIcon
      :icon-color-value="account.iconColor!"
      :icon-path-value="account.iconPath!"
      :size="10"
      :rounded="2"
    />
    <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar">
      <p class="font-semibold whitespace-nowrap">{{ account.name }}</p>
      <p class="text-xs text-muted whitespace-nowrap">{{ account.comment }}</p>
    </div>
    <div class="text-right">
      <p
        class="font-semibold whitespace-nowrap"
        :class="balance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
      >
        {{ getShowBalance ? formatAmount({
          amount: balance,
          currency: account.currency!,
          withSymbol: true,
        }) : '••••••' }}
      </p>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { Account } from '~/database/schemas'

const { getShowBalance } = useProfile();
const { getAtMomentBalance } = useAccounts();

// ---------- Properties ----------
interface Props {
  account: Account,
  date?: Date,
  selected: boolean,
}

const props = defineProps<Props>()

// ---------- Data ----------
const balance = computed(() => {
  return getAtMomentBalance(props.account, props.date).value;
});
</script>