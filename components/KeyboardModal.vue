<template>
  <div ref="keyboardModalEl" id="keyboard-panel" role="dialog">
    <div id="keyboard-content" class="d-flex flex-column bg-primary p-3">
      <!-- Toolbar -->
      <div class="row justify-content-center align-items-center mb-2">
        <!-- left toolbar -->
        <div class="col-auto text-start">
          <div class="d-inline fs-h4 mx-2">
            <client-only>
              <font-awesome-icon
                class="mx-auto cursor-pointer"
                :icon="['fas', 'arrow-left']"
                @click="keyboardData.switchShowKeyboardModal()"
              />
            </client-only>
          </div>
        </div>

        <!-- preview area -->
        <div id="keyboard-preview-text-wrapper" class="col">
          <input readonly :value="calculateAmountText">
        </div>

        <!-- right toolbar -->
        <div class="col-auto text-end">
          <div class="d-inline fs-h4 mx-2">
            <client-only>
              <font-awesome-icon
                class="mx-auto cursor-pointer"
                :icon="['fas', 'check']"
                @click="calculateAmountText = submitButtonHandler(calculateAmountText)"
              />
            </client-only>
          </div>
        </div>
      </div>

      <!-- Button -->
      <div class="row flex-grow-1 p-0 m-0">
        <div v-for="(rows, indexI) in keyboardButtons" :key="indexI" class="row p-0 m-0">
          <div v-for="(col, indexJ) in rows" :key="indexJ" class="keyboard-btn-wrapper col p-0 m-0">
            <div :class="col.text===''? 'keyboard-btn-placeholder': 'keyboard-btn'" @click="calculateAmountText = col.handler(calculateAmountText)">
              {{ col.text }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { onClickOutside } from '@vueuse/core'
import keyboardButton from "~/models/keyboard_button";
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

// 設定點擊鍵盤外的區域，關閉鍵盤
const keyboardModalEl = ref()
onClickOutside(keyboardModalEl, (e) => keyboardData.value.switchShowKeyboardModal())

// 設定鍵盤的初始值
const calculateAmountText = ref(`${keyboardData.value.amount}`)

// 設定鍵盤的計算結果
const submitButtonHandler = (text: string) => {
  try {
    const value = new Function(`return ${text}`)();
    const tempAmount = parseFloat(value)
    if (!isNaN(tempAmount)) {
      if (tempAmount === Infinity) {
        return "NaN"
      } else {
        keyboardData.value.setAmount(tempAmount)
        return value;
      }
    } else {
      return "NaN"
    }
  } catch(e) {
    return "NaN"
  }
}

// 設定鍵盤的按鈕
const keyboardButtons: keyboardButton[][] = [
  [
    new keyboardButton("C").withHandler(() => "0"),
    new keyboardButton("←").withHandler((text: string) => (text.length === 1 ? "0" : text.slice(0, -1))),
    new keyboardButton(""),
    new keyboardButton("×").withOperatorHandler("*")
  ],
  [
    new keyboardButton("7"),
    new keyboardButton("8"),
    new keyboardButton("9"),
    new keyboardButton("÷").withOperatorHandler("/")
  ],
  [
    new keyboardButton("4"),
    new keyboardButton("5"),
    new keyboardButton("6"),
    new keyboardButton("－").withOperatorHandler("-")
  ],
  [
    new keyboardButton("1"),
    new keyboardButton("2"),
    new keyboardButton("3"),
    new keyboardButton("＋").withOperatorHandler("+")
  ],
  [
    new keyboardButton("0"),
    new keyboardButton("00"),
    new keyboardButton("．").withOperatorHandler("."),
    new keyboardButton("＝").withHandler(submitButtonHandler)
  ]
]
</script>
