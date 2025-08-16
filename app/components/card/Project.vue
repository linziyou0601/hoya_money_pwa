<template>
  <div
    class="glass-sm rounded-lg glass-hoverable p-3 flex items-center justify-between gap-2"
    :class="{
      active: selected,
      'border-2 border-dashed border-primary/30': selected
    }"
  >
    <ColorableIcon
      :icon-color-value="project.iconColor!"
      :icon-path-value="project.iconPath!"
      :size="10"
      :rounded="2"
    />
    <div class="flex-1 flex flex-col">
      <div class="flex items-center justify-between gap-2">
        <div class="flex-1 min-w-0 overflow-x-auto no-scrollbar">
          <p class="font-semibold whitespace-nowrap">{{ project.name }}</p>
        </div>
        <div class="text-right">
          <p
            class="font-semibold whitespace-nowrap"
            :class="periodInfo.balance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
          >
            {{ formatAmount({
              amount: periodInfo.balance,
              currency: project.currency!,
              withSymbol: true,
            }) }}
          </p>
        </div>
      </div>

      <div class="min-w-0 overflow-x-auto no-scrollbar">
        <p class="text-xs text-muted whitespace-nowrap">{{ projectPeriodText }}</p>
        <div class="text-xs whitespace-nowrap flex items-center gap-1">
          <span class="text-muted">{{ $t('project.today_rest_budget') }}</span>
          <span :class="periodInfo.avgPerDay >= 0 ? 'text-amount-primary' : 'text-amount-negative'">{{ formatAmount({
            amount: periodInfo.avgPerDay,
            currency: project.currency!,
            withSymbol: true,
          }) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { Project } from '~/database/schemas'

const { getPeriodInfo } = useProjects()

// ---------- Properties ----------
interface Props {
  project: Project,
  date?: Date,
  selected: boolean,
}

const props = defineProps<Props>()

// ---------- Data ----------
const periodInfo = computed(() => {
  return getPeriodInfo(props.project, props.date).value;
});
const projectPeriodText = computed(() => {
  const startYYYYMMDD = formatYYYYMMDDText(periodInfo.value.start);
  const endYYYYMMDD = formatYYYYMMDDText(periodInfo.value.end);
  return `${startYYYYMMDD} ~ ${endYYYYMMDD}`;
});
</script>