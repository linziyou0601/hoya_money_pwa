<template>
  <UButton
    variant="ghost"
    size="sm"
    :aria-label="$t('other.setting.general.theme')"
    @click="toggleColorMode"
  >
    <UIcon
      :name="colorModeIcon"
      class="w-5 h-5 transition-transform duration-200"
      :class="{ 'rotate-180': $colorMode.value === 'dark' }"
    />
  </UButton>
</template>

<script lang="ts" setup>
// 顏色模式
const colorMode = useColorMode()

// 可用的顏色模式常數
const MODES = ['light', 'dark'] as const

// 顏色模式類型定義
type ColorMode = typeof MODES[number]

// 顏色模式圖示映射
const colorModeIcon = computed<string>(() => {
  const iconMap: Record<ColorMode, string> = {
    light: 'i-heroicons-sun-solid',
    dark: 'i-heroicons-moon-solid'
  }
  return iconMap[colorMode.value as ColorMode] || iconMap.dark
})

/**
 * 切換顏色模式
 */
const toggleColorMode = (): void => {
  const currentIndex = MODES.indexOf(colorMode.preference as ColorMode)
  const nextIndex = (currentIndex + 1) % MODES.length
  // 使用非 null 斷言替代 any
  colorMode.preference = MODES[nextIndex]!
}
</script>