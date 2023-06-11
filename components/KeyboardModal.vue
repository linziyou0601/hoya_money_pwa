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
        <SlidableFontDiv
          class="col bg-secondary px-3"
          :text-style="'text-primary py-2 fs-h3 fw-500 text-end'"
          :content="calculateAmountText"
        />

        <!-- right toolbar -->
        <div class="col-auto text-end">
          <div class="d-inline fs-h4 mx-2">
            <client-only>
              <font-awesome-icon
                class="mx-auto cursor-pointer"
                :icon="['fas', 'check']"
                @click="
                  calculateAmountText = submitButtonHandler(calculateAmountText)
                "
              />
            </client-only>
          </div>
        </div>
      </div>

      <!-- Button -->
      <div class="row flex-grow-1 p-0 m-0">
        <div
          v-for="(rows, indexI) in keyboardButtons"
          :key="indexI"
          class="row p-0 m-0"
        >
          <div
            v-for="(col, indexJ) in rows"
            :key="indexJ"
            class="keyboard-btn-wrapper col p-0 m-0"
          >
            <div
              :class="
                col.text === '' ? 'keyboard-btn-placeholder' : 'keyboard-btn'
              "
              @click="calculateAmountText = col.handler(calculateAmountText)"
            >
              {{ col.text }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { onClickOutside, onKeyStroke } from "@vueuse/core";
import keyboardButton from "~/models/keyboard_button";
import KeyboardData from "~/models/keyboard_data";
const { useKeyboardData } = useStates();
const keyboardData: globalThis.Ref<KeyboardData> = useKeyboardData();

// 設定點擊鍵盤外的區域，關閉鍵盤
const keyboardModalEl = ref();
onClickOutside(keyboardModalEl, (e) =>
  keyboardData.value.switchShowKeyboardModal()
);

// 設定鍵盤的初始值
const calculateAmountText = ref(`${keyboardData.value.amount}`);

// 設定鍵盤的計算結果
const submitButtonHandler = (text: string) => {
  try {
    const value = new Function(`return ${text}`)();
    const tempAmount = parseFloat(value);
    if (!isNaN(tempAmount)) {
      if (tempAmount === Infinity) {
        return "NaN";
      } else {
        keyboardData.value.setAmount(tempAmount);
        return value;
      }
    } else {
      return "NaN";
    }
  } catch (e) {
    return "NaN";
  }
};

// 設定鍵盤的按鈕
const keyboardButtonMap: any = {
  empty: new keyboardButton(""),
  "1": new keyboardButton("1"),
  "2": new keyboardButton("2"),
  "3": new keyboardButton("3"),
  "4": new keyboardButton("4"),
  "5": new keyboardButton("5"),
  "6": new keyboardButton("6"),
  "7": new keyboardButton("7"),
  "8": new keyboardButton("8"),
  "9": new keyboardButton("9"),
  "0": new keyboardButton("0"),
  "00": new keyboardButton("00"),
  ".": new keyboardButton("．").withOperatorHandler("."),
  "+": new keyboardButton("＋").withOperatorHandler("+"),
  "-": new keyboardButton("－").withOperatorHandler("-"),
  "*": new keyboardButton("×").withOperatorHandler("*"),
  "/": new keyboardButton("÷").withOperatorHandler("/"),
  "=": new keyboardButton("＝").withHandler(submitButtonHandler),
  C: new keyboardButton("C").withHandler(() => "0"),
  "←": new keyboardButton("←").withHandler((text: string) =>
    text.length === 1 ? "0" : text.slice(0, -1)
  ),
};
const keyboardButtons: keyboardButton[][] = [
  [
    keyboardButtonMap["C"],
    keyboardButtonMap["←"],
    keyboardButtonMap["empty"],
    keyboardButtonMap["*"],
  ],
  [
    keyboardButtonMap["7"],
    keyboardButtonMap["8"],
    keyboardButtonMap["9"],
    keyboardButtonMap["/"],
  ],
  [
    keyboardButtonMap["4"],
    keyboardButtonMap["5"],
    keyboardButtonMap["6"],
    keyboardButtonMap["-"],
  ],
  [
    keyboardButtonMap["1"],
    keyboardButtonMap["2"],
    keyboardButtonMap["3"],
    keyboardButtonMap["+"],
  ],
  [
    keyboardButtonMap["0"],
    keyboardButtonMap["00"],
    keyboardButtonMap["."],
    keyboardButtonMap["="],
  ],
];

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
  ],
  (e) => {
    e.preventDefault();
    if (e.key === "Escape") {
      keyboardData.value.switchShowKeyboardModal();
    } else if (e.key === "Enter") {
      calculateAmountText.value = keyboardButtonMap["="].handler(
        calculateAmountText.value
      );
    } else if (e.key === "Backspace") {
      calculateAmountText.value = keyboardButtonMap["←"].handler(
        calculateAmountText.value
      );
    } else {
      calculateAmountText.value = keyboardButtonMap[e.key].handler(
        calculateAmountText.value
      );
    }
  }
);
</script>
