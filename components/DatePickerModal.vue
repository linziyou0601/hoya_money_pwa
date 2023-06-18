<template>
  <PickerModalTemplate
  :cancel="cancel"
  :confirm="() => data.submit?.(data)"
  :special-action="specialAction"
  :special-action-text="t('title.project.set_to_now')">
    <div class="row flex-nowrap">
      <div class="col p-0 mx-2">
        <PickerWheel
          :pickItems="yearItems"
          :selected="data.year"
          :selected-pick-item="(item) => (data.year = item.value)"
        />
      </div>
      <div class="col p-0 mx-2">
        <PickerWheel
          :pickItems="monthItems"
          :selected="data.month"
          :selected-pick-item="(item) => (data.month = item.value)"
        />
      </div>
      <div class="col p-0 mx-2">
        <PickerWheel
          :pickItems="dayItems"
          :selected="data.day"
          :selected-pick-item="(item) => (data.day = item.value)"
        />
      </div>
    </div>
  </PickerModalTemplate>
</template>
  
<script lang="ts" setup>
import ChoiceItem from "~/models/choice_item";
import DatePickerInterface from "~/models/date_picker_interface";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    data: DatePickerInterface; // month = 0 ~ 11
    cancel: () => void;
  }>(),
  {}
);

// 特殊邏輯
const specialAction: () => void = () => {
  const today = new Date();
  props.data.year = today.getFullYear();
  props.data.month = today.getMonth();
  props.data.day = today.getDate();
};

// PickerWheel的選項
// 1970 ~ 2099
const yearItems: ChoiceItem[] = Array.from(Array(130), (_, i) => i + 1970).map(
  (item) => {
    return {
      text: item.toString().padStart(4, "0"),
      value: item,
    };
  }
);
const monthItems: ChoiceItem[] = Array.from(Array(12), (_, i) => i).map(
  (item) => {
    return {
      text: (item + 1).toString().padStart(2, "0"),
      value: item,
    };
  }
);
const dayItems: ComputedRef<ChoiceItem[]> = computed(() => {
  const year = props.data.year;
  const month = props.data.month;

  // 取得下個月的第0天，即為這個月的最後一天
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // 產生日的選項
  return Array.from(Array(daysInMonth), (_, i) => i + 1).map((item) => {
    return {
      text: item.toString().padStart(2, "0"),
      value: item,
    };
  });
});
</script>
  