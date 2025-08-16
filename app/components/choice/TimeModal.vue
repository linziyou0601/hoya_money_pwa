<template>
  <TemplateModal
    :icon="'i-heroicons-clock-solid'"
    :title="$t('select.select_time')"
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => emit('close')
      },
      {
        label: $t('common.now'),
        icon: 'i-heroicons-clock-solid',
        color: 'gray',
        onClick: () => setToNow()
      },
      {
        label: $t('common.confirm'),
        icon: 'i-heroicons-check-circle-solid',
        color: 'blue',
        onClick: () => confirm()
      }
    ]"
  >
    <template #content> 
      <div class="flex items-center justify-center gap-2">
        <!-- 小時選擇器 -->
        <div class="flex-1">
          <ChoiceTimeWheel v-model="hourValue" :items="hourItems" />
        </div>
        
        <!-- 分隔符 -->
        <div class="text-2xl font-bold text-gray-700 dark:text-gray-300 px-1">
          :
        </div>
        
        <!-- 分鐘選擇器 -->
        <div class="flex-1">
          <ChoiceTimeWheel v-model="minuteValue" :items="minuteItems" />
        </div>
        
        <!-- 分隔符 -->
        <div class="text-2xl font-bold text-gray-700 dark:text-gray-300 px-1">
          :
        </div>
        
        <!-- 秒鐘選擇器 -->
        <div class="flex-1">
          <ChoiceTimeWheel v-model="secondValue" :items="secondItems" />
        </div>
      </div>
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
// ---------- Properties ----------
interface Props {
  hour?: number
  minute?: number
  second?: number
}

const props = withDefaults(defineProps<Props>(), {
  hour: () => new Date().getHours(),
  minute: () => new Date().getMinutes(),
  second: () => new Date().getSeconds()
})

const emit = defineEmits<{
  'confirm': [hour: number, minute: number, second: number],
  'close': []
}>()

// ---------- Data ----------
// 小時
const hourValue = ref(props.hour)
// 分鐘
const minuteValue = ref(props.minute)
// 秒鐘
const secondValue = ref(props.second)

// 產生時間選項
const hourItems = Array.from({ length: 24 }, (_, i) => ({
  text: i.toString().padStart(2, '0'),
  value: i
}))
const minuteItems = Array.from({ length: 60 }, (_, i) => ({
  text: i.toString().padStart(2, '0'),
  value: i
}))
const secondItems = Array.from({ length: 60 }, (_, i) => ({
  text: i.toString().padStart(2, '0'),
  value: i
}))

// ---------- Function ----------
/**
 * 設定為目前時間
 */
const setToNow = () => {
  const now = new Date()
  hourValue.value = now.getHours()
  minuteValue.value = now.getMinutes()
  secondValue.value = now.getSeconds()
}

/**
 * 確認選擇
 */
const confirm = () => {
  emit('confirm', hourValue.value, minuteValue.value, secondValue.value)
}
</script>