/**
 * 返回事件攔截器：原理與流程
 *
 * 設計目標
 * - 在 PWA/瀏覽器環境下模擬 App 的「返回先關彈窗/退出編輯」體驗。
 * - 集中管理返回行為，避免每頁各自掛 `popstate` 造成重複或衝突。
 *
 * 核心概念
 * - 採用「處理器堆疊」（stack）的模式，後註冊者優先處理（LIFO）。
 * - 處理器回傳 `true` 代表「我已處理返回」（例如關閉頂層 Modal），即停止向下傳遞。
 * - 處理器回傳 `false` 代表「我不處理」，交由下一個處理器或預設返回。
 *
 * 生命周期與運作
 * 1) 全域只會由 plugin（`app/plugins/back-handler.client.ts`）掛一次 `window.popstate` 監聽。
 * 2) 使用者觸發返回（硬體鍵或滑動手勢）→ 瀏覽器觸發 `popstate`。
 * 3) plugin 轉呼叫 `useBackHandler().handle()`：
 *    - 自堆疊頂端（最後註冊者）開始詢問每個處理器。
 *    - 任一處理器回傳 `true`：plugin 會 `history.pushState(...)` 把歷史補回去，避免真的跳走。
 *    - 全部回傳 `false`：不攔截，讓瀏覽器進行預設返回。
 * 4) 註冊與解除：
 *    - `register(handler)` 會把處理器放到堆疊，並回傳 `unregister()` 讓元件在卸載時清理，避免記憶體洩漏或重複處理。
 *    - 處理器不是一次性（非 one-shot）；會持續有效直到呼叫 `unregister()` 或元件卸載時手動移除。
 *
 * 典型使用方式
 * - 打開 Modal 時 `history.pushState(...)`，並註冊處理器：收到返回 → 關閉 Modal → 回傳 `true`。
 * - 元件卸載時務必呼叫 `unregister()`，保持堆疊乾淨。
 */
type BackHandler = () => boolean | Promise<boolean>

const handlerStack: BackHandler[] = []

export function useBackHandler() {
  /**
   * 註冊返回事件攔截器
   * @param handler 返回事件攔截器
   * @returns 取消註冊函數，用於頁面註銷時移除攔截器
   */
  const register = (handler: BackHandler): (() => void) => {
    handlerStack.push(handler)
    return () => {
      const index = handlerStack.indexOf(handler)
      if (index >= 0) handlerStack.splice(index, 1)
    }
  }

  /**
   * 處理返回事件
   * @returns 是否處理了返回事件
   */
  const handle = async (): Promise<boolean> => {
    for (let i = handlerStack.length - 1; i >= 0; i--) {
      try {
        const handled = await handlerStack[i]!()
        if (handled) return true
      } catch (e) {
        // 忽略單一 handler 失敗，繼續詢問下一個
        console.warn('Back handler error:', e)
      }
    }
    return false
  }

  /**
   * 是否有返回事件攔截器
   * @returns 是否有返回事件攔截器
   */
  const hasHandlers = (): boolean => handlerStack.length > 0

  return { register, handle, hasHandlers }

}


