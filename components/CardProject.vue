<template>
  <div class="card-layout ">
    <div class="card-slot-layout">
      <div class="col-auto mx-2">
        <ColorableIcon
          class="cursor-pointer"
          :iconPath="project.iconPath"
          :backgroundColor="project.iconColor"
          :size="'50px'"
        />
      </div>
      <div class="col mx-1">
        <SlidableFontRow
          :text-style="'text-content fs-h5 lh-4 fw-700 cursor-pointer px-0'"
          :content="project.name"
        />
        <SlidableFontRow
          :text-style="'text-gray fs-h7 lh-6 cursor-pointer px-0'"
          :content="projectPeriodText"
        />
        <div class="row flex-nowrap px-0 pt-0 pb-1 m-0">
          <div class="col-auto p-0 m-0">
            <div class="text-gray fs-h7 lh-6 cursor-pointer">
              {{ t('title.project.today_rest_budget') }}
            </div>
          </div>
          <div class="col-auto p-0 my-0 ms-2 me-0">
            <SlidableFontRow
              :text-style="'text-primary fs-h7 lh-6 fw-500 cursor-pointer p-0'"
              :content="`${project.getCurrencyWithSumCategoriesBudget()}`"
            />
          </div>
        </div>
      </div>
      <div class="col-auto mx-2 text-end">
        <DynamicFontDiv class="text-primary df-h5 lh-5 fw-700 text-nowrap">
          {{ project.getCurrencyWithRestBudget() }}
        </DynamicFontDiv>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";
import Project from "~/models/project";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

const props = withDefaults(
  defineProps<{
    project: Project;
    selectedDate?: Date;
  }>(),
  {}
);

const spcDate = computed(() => {
  return props.selectedDate ? props.selectedDate : new Date();
});

const projectPeriodText = computed(() => {
  const startYYYYMMDD = Utils.yyyyMMddTextFilter(props.project.getProjectPeriod(spcDate.value).start);
  const endYYYYMMDD = Utils.yyyyMMddTextFilter(props.project.getProjectPeriod(spcDate.value).end);
  return `${startYYYYMMDD} ~ ${endYYYYMMDD}`;
});
</script>