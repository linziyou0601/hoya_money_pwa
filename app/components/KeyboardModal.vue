<template>
  <UModal
    default-open
    :dismissible="false"
    :overlay="false"
    fullscreen
    :ui="{
      content: 'bg-transparent shadow-none border-0! ring-0! justify-end items-center pb-6'
    }"
  >
    <template #content>
      <div ref="keyboardModalEl" class="flex flex-col items-center justify-center glass-lg bg-neutral-200/20 dark:bg-neutral-800/20 rounded-3xl p-3 gap-1 h-74 w-70 overflow-x-hidden backdrop-blur-lg">
        <div class="w-full text-xs text-muted font-mono flex flex-col-reverse justify-start max-h-12 overflow-y-scroll">
          <div class="break-all text-right tracking-wide">{{ displaySmallValue }}</div>
        </div>
        <div class="w-full text-xl font-mono flex flex-col-reverse justify-start overflow-x-scroll">
          <div class="text-right tracking-wide">{{ displayNormalValue }}</div>
        </div>
        <div class="grid grid-cols-5 gap-2 w-full">
          <template v-for="(row, index) in KEYBOARD_BUTTONS" :key="index">
            <div
              v-for="button in row"
              :key="button.label"
              class="flex justify-center items-center rounded-full cursor-pointer transition-all duration-100 ease-out"
              :class="{
                'bg-white/80 dark:bg-primary-400/20 active:bg-white/60 active:dark:bg-primary-400/10 active:scale-95': button.variant === 'primary',
                'bg-gray-100/60 dark:bg-gray-600/50 active:bg-gray-100/40 active:dark:bg-gray-700/30 active:scale-95': button.variant === 'gray',
                'bg-yellow-500/50 dark:bg-yellow-500/30 active:bg-yellow-600/40 active:dark:bg-yellow-600/20 active:scale-95': button.variant === 'yellow',
                [button.rowSpan]: true,
              }"
              @click="button.onClick">
              {{ button.label }}
            </div>
          </template>
        </div>
      </div>
    </template>
  </UModal>
</template>

<script lang="ts" setup>
import { onClickOutside, onKeyStroke } from "@vueuse/core";

interface Props {
  initialValue?: number
}
const props = withDefaults(defineProps<Props>(), {
  initialValue: 0
});
const emit = defineEmits<{
  'close': [],
  'confirm': [value: number]
}>();

// ---------- Data ----------
// 計算中的數值
const calculatingValue = ref(props.initialValue?.toString() || '0')
// 計算後的數值
const calculatedValue = computed(() => {
  try {
    // 取得計算中的數值
    const expression = calculatingValue.value;
    // 如果末尾是 +、-、*、/，則移除
    const normalizedExpression = expression.replace(/[+\-*/]$/, '');
    // 計算數值
    const value = new Function(`return ${normalizedExpression}`)();
    const tempAmount = parseFloat(value);
    if (!isNaN(tempAmount)) {
      if (tempAmount === Infinity || tempAmount === -Infinity) {
        return "NaN";
      } else {
        return value.toString();
      }
    } else {
      return "NaN";
    }
  } catch (e) {
    console.error('Invalid expression', e)
    return "NaN";
  }
})
// 千分位計算中的數值
const thousandthsCalculatingValue = computed(() => {
  return calculatingValue.value.replace(/\d+(\.\d+)?/g, (match) => {
    if (match.includes('.')) {
      // 如果包含小數點，則分別處理整數和小數部分
      const [integerPart, decimalPart] = match.split('.')
      const formattedInteger = formatDecimal({ value: parseInt(integerPart!) })
      return `${formattedInteger}.${decimalPart}`
    } else {
      // 只有整數部分需要千分位
      const num = parseInt(match)
      return formatDecimal({ value: num })
    }
  })
})
// 上排的數值，用來顯示計算過程的值
const displaySmallValue = computed(() => {
  if (calculatedValue.value === calculatingValue.value) {
    return ''
  }
  return thousandthsCalculatingValue.value
})
// 下排的數值，用來顯示計算後的數值
const displayNormalValue = computed(() => {
  return formatDecimal({
    value: parseFloat(calculatedValue.value),
    maximumFractionDigits: 100
  })
})
// 鍵盤的按鈕
const KEYBOARD_BUTTONS: {
  label: string
  variant: 'primary' | 'gray' | 'yellow'
  rowSpan: 'row-span-2' | 'aspect-square'
  onClick: () => void
}[][] = [
  [
    {
      label: '7',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('7')
    },
    {
      label: '8',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('8')
    },
    {
      label: '9',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('9')
    },
    {
      label: '×',
      variant: 'yellow',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('*')
    },
    {
      label: 'C',
      variant: 'gray',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('clear')
    }
  ],
  [
    {
      label: '4',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('4')
    },
    {
      label: '5',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('5')
    },
    {
      label: '6',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('6')
    },
    {
      label: '÷',
      variant: 'yellow',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('/')
    },
    {
      label: '←',
      variant: 'gray',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('backspace')
    }
  ],
  [
    {
      label: '1',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('1')
    },
    {
      label: '2',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('2')
    },
    {
      label: '3',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('3')
    },
    {
      label: 'ー',
      variant: 'yellow',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('-')
    },
    {
      label: '＝',
      variant: 'yellow',
      rowSpan: 'row-span-2',
      onClick: () => handleKeyPress('enter')
    }
  ],
  [
    {
      label: '0',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('0')
    },
    {
      label: '00',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('00')
    },
    {
      label: '．',
      variant: 'primary',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('.')
    },
    {
      label: '＋',
      variant: 'yellow',
      rowSpan: 'aspect-square',
      onClick: () => handleKeyPress('+')
    }
  ]
]

// ---------- Functions ----------
/**
 * 處理鍵盤的按鈕
 * @param key 按鈕的值
 */
const handleKeyPress = (key: string) => {
  // 如果是NaN，則先清除
  if (calculatingValue.value === 'NaN') {
    calculatingValue.value = '0'
  }

  // 處理數字
  if (/[0-9]/.test(key)) {
    // 如果目前全為0或是NaN，則直接替換
    if (/^0+$/.test(calculatingValue.value)) {
      calculatingValue.value = key
    }
    // 如果目前有數字，則在後面加上
    else {
      calculatingValue.value += key
    }
    // 如果加完後全為0，則替換為0
    if (/^0+$/.test(calculatingValue.value)) {
      calculatingValue.value = '0'
    }
    return
  }
  
  // 處理小數點
  if (key === '.') {
    // 如果目前沒有小數點，則加上
    if (!calculatingValue.value.includes('.')) {
      calculatingValue.value += '.'
    }
    return
  }

  // 處理運算子
  if (['+', '-', '*', '/'].includes(key)) {
    // 如果末尾不是運算子，則加上
    if (!['+', '-', '*', '/'].some(ch => calculatingValue.value.endsWith(ch))) {
      calculatingValue.value += key
    }
    // 如果末尾是運算子，則替換為新的運算子
    else {
      calculatingValue.value = calculatingValue.value.slice(0, -1) + key
    }
    return
  }

  // 處理退格鍵
  if (key === 'backspace') {
    const value = calculatingValue.value || '0'
    calculatingValue.value = value.slice(0, -1) || '0'
    return
  }

  // 處理清除鍵
  if (key === 'clear') {
    calculatingValue.value = '0'
    return
  }

  // 處理等號鍵
  if (key === 'enter') {
    calculatingValue.value = calculatedValue.value
    if (calculatingValue.value !== 'NaN') {
      emit('confirm', parseFloat(calculatingValue.value))
      // 等待100ms後再關閉鍵盤，避免快速點擊鍵盤時，鍵盤關閉後資料未更新
      setTimeout(() => {
        emit('close')
      }, 100)
    }
    return
  }

  // 處理ESC鍵
  if (key === 'esc') {
    emit('close')
    return
  }
}

// ---------- Lifecycle ----------
// 設定點擊鍵盤外的區域，觸發等於鍵，然後關閉鍵盤
const keyboardModalEl = ref();
onClickOutside(keyboardModalEl, (_) => {
  handleKeyPress('enter')
  emit('close')
});

// 設定鍵盤的按鈕按鍵事件
onKeyStroke(
  [
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    ".",
    "+",
    "-",
    "*",
    "/",
    "=",
    "Enter",
    "Backspace",
    "Escape",
    "Delete",
  ],
  (e) => {
    e.preventDefault();
    if (e.key === "Escape") {
      handleKeyPress('esc')
    } else if (e.key === "Enter") {
      handleKeyPress('enter')
    } else if (e.key === "Backspace") {
      handleKeyPress('backspace')
    } else if (e.key === "Delete") {
      handleKeyPress('clear')
    } else {
      handleKeyPress(e.key)
    }
  }
)
</script>
