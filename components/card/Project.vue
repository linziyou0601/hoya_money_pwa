<template>
  <div class="card-layout">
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
        <div class="row p-0 m-0 align-items-center">
          <div class="col p-0 m-0">
            <SlidableFontRow
              :text-style="'text-content fs-h5 lh-4 fw-700 cursor-pointer px-0'"
              :content="project.name"
            />
          </div>
        </div>

        <div class="row p-0 m-0 align-items-center">
          <div class="col-7 p-0 m-0">
            <SlidableFontRow
              :text-style="'text-gray fs-h7 lh-5 cursor-pointer px-0'"
              :content="projectPeriodText"
            />
          </div>
          <div class="col-5 p-0 mx-0 mb-1">
            <SlidableFontRow
              :text-style="`text-end df-h5 lh-5 fw-700 ${Utils.getAmountBiColorByAmount(projectInfo.balance)}`"
              :content="
                Utils.currencyWithAmountTextFilter(
                  project.currency,
                  projectInfo.balance
                )
              "
            />
          </div>
        </div>

        <div class="row p-0 m-0 align-items-center">
          <div class="col-auto p-0 ms-0 me-1 my-0">
            <div class="text-gray fs-h7 lh-6 cursor-pointer text-nowrap">
              {{ t("title.project.today_rest_budget") }}
            </div>
          </div>
          <div class="col p-0 m-0 tag-col">
            <SlidableFontRow
              :text-style="`fs-h7 lh-6 fw-500 p-0 cursor-pointer ${Utils.getAmountBiColorByAmount(projectInfo.avgPerDay)}`"
              :content="`${Utils.currencyWithAmountTextFilter(
                project.currency,
                projectInfo.avgPerDay
              )}`"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

import ProjectInfoInterface from "~/models/db/project_info_interface";
import Project from "~/models/db/eo/project";

const props = withDefaults(
  defineProps<{
    project: Project;
    selectedDate?: Date;
  }>(),
  {}
);

const projectInfo: ComputedRef<ProjectInfoInterface> = computed(() => {
  return props.project.getProjectInfo(props.selectedDate);
});

const projectPeriodText = computed(() => {
  const startYYYYMMDD = Utils.yyyyMMddTextFilter(
    props.project.getProjectPeriod(props.selectedDate).start
  );
  const endYYYYMMDD = Utils.yyyyMMddTextFilter(
    props.project.getProjectPeriod(props.selectedDate).end
  );
  return `${startYYYYMMDD} ~ ${endYYYYMMDD}`;
});
</script>

<style lang="scss" scoped>
.size-col {
  max-width: 66%;
}
</style>
