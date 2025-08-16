<template>
  <div
    class="relative flex flex-col justify-center items-center"
    :style="{
      'width': `calc(var(--spacing) * ${size})`,
      'height': `calc(var(--spacing) * ${size})`
    }"
  >
    <!-- Icon -->
    <div
      class="h-full w-full glass-sm overflow-hidden"
      :class="{ 'cursor-pointer': editable }"
      :style="{
        'border-radius': `${rounded / 2}rem`,
        'border-style': borderStyle,
        'border-width': borderWidth ? `${borderWidth}px` : `${size * 0.125}px`,
        'border-color': borderColor ? borderColor : `color-mix(in srgb, ${iconColor} 80%, transparent 60%)`
      }"
      @click="editable ? showIconSelector = true : () => {}"
    >
      <img
        v-if="iconPath?.startsWith('assets')"
        :src="imageMap[iconPath]"
        class="rounded-none h-full w-full">
      <div
        v-else  
        class="rounded-none h-full w-full colorable-icon-color flex justify-center items-center"
        :style="`background-color: ${iconColor};`"
      >
        <UIcon :name="iconPath" class="main-icon w-full h-full" :class="contrastTextColor" />
        <UIcon :name="iconPath" class="shadow-icon w-full h-full" :class="contrastTextColor" />
      </div>
    </div>

    <!-- Color Picker -->
    <div v-if="editable" class="absolute -top-0.5 -left-1">
      <div>
        <color-picker
          v-slot="{ color, show }"
          :with-alpha="true"
          :with-hex-input="true"
          :with-rgb-input="true"
          :with-eye-dropper="true"
          :storage-key="`color-picker`"
          :with-colors-history="true"
          :color="iconColor"
          @update:color="iconColor = ($event as string)"
        >
          <div
            class="w-5 h-5 border border-neutral-200 rounded-sm cursor-pointer"
            :style="{ 'background-color': color.value! }"
            @click="show"
          />
        </color-picker>
      </div>
    </div>
    <ChoiceIconModal
      v-if="showIconSelector"
      v-model="iconPath"
      :icon-color="iconColor!"
      @close="showIconSelector = false"
    />
  </div>
</template>

<script lang="ts" setup>

// ---------- State ----------
interface Props {
  editable?: boolean
  iconPathValue?: string
  iconColorValue?: string
  size?: number
  rounded?: number,
  borderWidth?: number,
  borderStyle?: string,
  borderColor?: string
}

const props = withDefaults(defineProps<Props>(), {
  iconPathValue: 'assets/accounts/coins.png',
  iconColorValue: '#00aec4',
  editable: false,
  size: 16,
  rounded: 3,
  borderWidth: undefined,
  borderStyle: 'solid',
  borderColor: undefined
})

const emit = defineEmits<{
  'update:iconPathValue': [iconPathValue: string | null],
  'update:iconColorValue': [iconColorValue: string | null],
  'icon-click': []
}>()

// ---------- Data ----------
// 是否顯示圖示選擇器
const showIconSelector = ref(false)
// 圖示路徑
const iconPath = computed({
  get: () => props.iconPathValue,
  set: (value) => emit('update:iconPathValue', value)
})
// 圖示顏色
const iconColor = computed({
  get: () => props.iconColorValue,
  set: (value) => emit('update:iconColorValue', value)
})

// 計算對比色
const contrastTextColor = computed(() => {
  const color = iconColor.value
  if (!color) return 'text-white'
  
  const parseColor = (c: string) => {
    // 處理 HEX
    if (c.startsWith('#')) {
      let hex = c.slice(1)
      if (hex.length === 3) hex = hex.split('').map(x => x + x).join('')
      if (hex.length === 8) hex = hex.slice(0, 6)
      if (hex.length === 6) {
        return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))
      }
    }
    // 處理 RGB/RGBA
    const match = c.match(/rgba?\(([^)]+)\)/)
    if (match) {
      const values = match[1]?.split(',').map(v => parseFloat(v.trim())) ?? []
      if (values.length >= 3) return values.slice(0, 3)
    }
    return [255, 255, 255] // 預設白色
  }
  
  const [r, g, b] = parseColor(color)
  const brightness = (r! * 299 + g! * 587 + b! * 114) / 1000
  return brightness > 128
    ? 'text-neutral-800/70 dark:text-neutral-800/70'
    : 'text-neutral-100/80 dark:text-neutral-100/80'
})
</script>

<style>
.colorable-icon-color {
  display: inline-grid;
  grid-template: 1fr / 1fr;
  padding: calc(v-bind(size) * 0.5px);
}

.colorable-icon-color > .main-icon {
  grid-area: 1 / 1;
  z-index: 1;
}

.colorable-icon-color > .shadow-icon {
  grid-area: 1 / 1;
  transform: translate(1px, 2px);
  background-color: rgba(0, 0, 0, 1);
  z-index: 0;
  filter: blur(40px);
}
</style>
