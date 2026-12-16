<script setup lang="ts">
/** 鍵帽：按鍵的提示，接在按鈕或提示的名稱後面，預設的 slot 是鍵的名稱。Mod 與 Alt 照裝置寫成記號或鍵名，觸控的裝置與手機的畫面不畫 */

import { useSlots } from 'vue'

import BaseFractions from './BaseFractions.vue'

/** 鍵帽的樣子：細框、按鈕的底、弱化的最小的字 */
const BASE =
  'box-border inline-flex h-key min-w-key items-center justify-center rounded-key border border-line bg-fill px-line font-sans text-micro text-dim'

/** 所在的地方：觸控的裝置與手機的畫面不畫，主要的與選取的按鈕裡是淡淡的底、框線與字 */
const PLACES = [
  '[@media(hover:none)_and_(pointer:coarse)]:hidden in-[[data-ui=screen][data-size=phone]]:hidden',
  '[[data-ui=button]:is([data-kind=primary],[aria-pressed=true])>&]:border-accent-key-line [[data-ui=button]:is([data-kind=primary],[aria-pressed=true])>&]:bg-accent-key [[data-ui=button]:is([data-kind=primary],[aria-pressed=true])>&]:text-accent-key-text',
]

/** 這一台裝置是 Apple 的 */
const APPLE = /Mac|iPhone|iPad/.test(navigator.userAgent)

/** 修飾鍵的寫法：Apple 的裝置寫記號，其餘寫鍵名與加號 */
const MODIFIERS = APPLE ? { alt: '⌥', mod: '⌘' } : { alt: 'Alt+', mod: 'Ctrl+' }

/** 預設的 slot */
const slots = useSlots()

/**
 * 鍵帽上的字：slot 裡的字，Mod 與 Alt 照裝置寫。
 * @returns 字
 */
function labelOf(): string {
  return (slots.default?.() ?? [])
    .map((node) => (typeof node.children === 'string' ? node.children : ''))
    .join('')
    .replace(/Mod\+?/g, MODIFIERS.mod)
    .replace(/Alt\+?/g, MODIFIERS.alt)
}
</script>

<template>
  <kbd :class="[BASE, PLACES]" data-ui="key">
    <BaseFractions>{{ labelOf() }}</BaseFractions>
  </kbd>
</template>
