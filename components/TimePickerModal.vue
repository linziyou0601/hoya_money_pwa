<template>
  <PickerModalTemplate
  :cancel="cancel"
  :confirm="() => data.submit?.(data)"
  :special-action="specialAction"
  :special-action-text="t('title.project.set_to_now')">
    <div class="row flex-nowrap">
      <div class="col p-0 mx-2">
        <PickerWheel
          :pickItems="hourItems"
          :selected="data.hour"
          :selected-pick-item="(item) => (data.hour = item.value)"
        />
      </div>
      <div
        class="col-auto d-flex justify-content-center align-items-center p-0 mx-1 fs-h4 fw-700"
      >
        {{ ":" }}
      </div>
      <div class="col p-0 mx-2">
        <PickerWheel
          :pickItems="minuteItems"
          :selected="data.minute"
          :selected-pick-item="(item) => (data.minute = item.value)"
        />
      </div>
      <div
        class="col-auto d-flex justify-content-center align-items-center p-0 mx-1 fs-h4 fw-700"
      >
        {{ ":" }}
      </div>
      <div class="col p-0 mx-2">
        <PickerWheel
          :pickItems="secondItems"
          :selected="data.second"
          :selected-pick-item="(item) => (data.second = item.value)"
        />
      </div>
    </div>
  </PickerModalTemplate>
</template>
  
  <script lang="ts" setup>
import ChoiceItem from "~/models/choice_item";
import TimePickerInterface from "~/models/time_picker_interface";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    data: TimePickerInterface;
    cancel: () => void;
  }>(),
  {}
);

// 特殊邏輯
const specialAction: () => void = () => {
  const today = new Date();
  props.data.hour = today.getHours();
  props.data.minute = today.getMinutes();
  props.data.second = today.getSeconds();
};

// PickerWheel的選項
const hourItems: ChoiceItem[] = Array.from(Array(24), (_, i) => i).map(
  (item) => {
    return {
      text: item.toString().padStart(2, "0"),
      value: item,
    };
  }
);
const minuteItems: ChoiceItem[] = Array.from(Array(60), (_, i) => i).map(
  (item) => {
    return {
      text: item.toString().padStart(2, "0"),
      value: item,
    };
  }
);
const secondItems: ChoiceItem[] = Array.from(Array(60), (_, i) => i).map(
  (item) => {
    return {
      text: item.toString().padStart(2, "0"),
      value: item,
    };
  }
);
</script>
  