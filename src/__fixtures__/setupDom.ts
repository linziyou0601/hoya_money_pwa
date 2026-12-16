/** 元件測試的準備：每一個元件測試都裝好語系；jsdom 沒有量大小的觀察者，補一個不會通知的 */

import { config } from '@vue/test-utils'

import { i18n } from '@/locales'

// 語系
config.global.plugins = [i18n]

// 量大小的觀察者：要測通知的測試自己換掉
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    /** 停止觀察 */
    disconnect(): void {}
    /** 開始觀察 */
    observe(): void {}
    /** 不再觀察一個元素 */
    unobserve(): void {}
  }
}
