<script setup lang="ts">
/** 數字鍵盤：五欄的一片鍵，數字、00、小數點、四則、清除、刪一個字與等於，等於佔兩列高。四則的字是天藍色，清除是危險的、等於是主要的。最上面多的一列和數字鍵同一種鍵，不滿五顆時後面空著，只有圖示的寫提示。按一個鍵發出 press */

import { useI18n } from 'vue-i18n'

import type { KeypadProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import { SIGNS } from '@/constants/formula'

/** 屬性 */
withDefaults(defineProps<KeypadProps>(), { extra: () => [] })

/** 事件 */
const emit = defineEmits<{
  /** 按了一個鍵：發出的鍵 */
  press: [key: string]
}>()

/** 數字鍵的每一顆：發出的鍵與畫面上的字，小數點與等於照規格畫成全形，寫成 Unicode 的跳脫 */
const KEYS: Array<[string, string]> = [
  ['7', '7'],
  ['8', '8'],
  ['9', '9'],
  ['*', SIGNS['*']],
  ['clear', 'C'],
  ['4', '4'],
  ['5', '5'],
  ['6', '6'],
  ['/', SIGNS['/']],
  ['back', ''],
  ['1', '1'],
  ['2', '2'],
  ['3', '3'],
  ['-', SIGNS['-']],
  ['=', '＝'],
  ['0', '0'],
  ['00', '00'],
  ['.', '．'],
  ['+', SIGNS['+']],
]

/** 每一顆都有的樣子：數字鍵盤的鍵高，沒有內距，標題的字、數字等寬，帶色系的字是那個色系 */
const KEY =
  '[[data-ui=keypad]>&]:min-h-keypad [[data-ui=keypad]>&]:p-0 [[data-ui=keypad]>&]:text-title [[data-ui=keypad]>&]:tabular-nums [[data-ui=keypad]>&[data-hue]]:text-[color:var(--color-hue)]'

/** 語系 */
const { t } = useI18n()

/**
 * 一顆數字鍵在格子裡的位置：7 由新的一列的第一欄開始，等於跨兩列。
 * @param key 發出的鍵
 * @returns 位置的 class，其餘照順序排是沒有
 */
function spot(key: string): string | undefined {
  if (key === '7') return 'col-start-1'
  return key === '=' ? 'row-span-2' : undefined
}
</script>

<template>
  <div
    :aria-label="t('parts.keypad')"
    class="grid grid-cols-5 gap-line"
    data-ui="keypad"
    role="group"
  >
    <!-- 多的一列 -->
    <BaseButton
      v-for="item in extra"
      :key="item.key"
      :class="KEY"
      :data-hue="item.hue"
      :data-key="item.key"
      :icon="item.icon"
      :icon-only="item.iconOnly"
      :name="item.name"
      @press="emit('press', item.key)"
    />
    <!-- 數字鍵：刪一個字只有圖示，四則帶天藍色 -->
    <BaseButton
      v-for="[key, label] in KEYS"
      :key="key"
      :class="[KEY, spot(key)]"
      :data-hue="key in SIGNS ? 'sky' : undefined"
      :data-key="key"
      :data-span="key === '=' ? '2' : undefined"
      :icon="key === 'back' ? 'ph:backspace' : undefined"
      :icon-only="key === 'back'"
      :kind="key === '=' ? 'primary' : key === 'clear' ? 'danger' : undefined"
      :name="key === 'back' ? t('parts.backspace') : label"
      @press="emit('press', key)"
    />
  </div>
</template>
