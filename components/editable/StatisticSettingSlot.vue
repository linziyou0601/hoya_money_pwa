<template>
  <div class="container-fluid px-0">
    <div class="row p-0 m-0">
      <div class="col-12 p-0 m-0 justify-content-center align-items-center">
        <!-- Input - Name -->
        <InputWithTagRow class="mb-4" :tag="t('title.statistic.name')">
          <input
            type="text"
            :placeholder="t('title.statistic.name')"
            v-model="statisticSetting.name"
          />
        </InputWithTagRow>

        <!-- Input - Keywords -->
        <InputWithTagRow class="mb-2">
          <input
            type="text"
            :placeholder="t('title.statistic.search_text')"
            v-model="statisticSetting.searchText"
          />
        </InputWithTagRow>

        <!-- Input - TxnFilterCriterion -->
        <EditableTxnFilterCriterionSlot
        :txn-filter-criterion="statisticSetting.txnFilterCriterion"
        />
      </div>
    </div>
  </div>
</template>
  
<script lang="ts" setup>
import { useI18n } from "vue-i18n";
const { t } = useI18n();

import StatisticSetting from "~/models/db/eo/statistic_setting";

const props = withDefaults(
  defineProps<{
    statisticSetting: StatisticSetting;
  }>(),
  {}
);
</script>
