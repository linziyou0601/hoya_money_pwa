import { defineNuxtPlugin } from 'nuxt/app'
// import { useBackHandler } from '~/composables/useBackHandler'

/**
* 整合返回事件攔截器插件
* 
* @description 
* 提供全域的返回事件攔截機制，攔截瀏覽器/PWA 的返回操作，
* 讓應用可以自訂返回行為（如：關閉 Modal、退出編輯模式等），
* 避免使用者誤觸導致頁面離站。
*/
export default defineNuxtPlugin(() => {
  // const { handle, hasHandlers } = useBackHandler()

  // /**
  //  * 處理 popstate 事件的核心邏輯
  //  * 
  //  * @description
  //  * 社群最常用的模式：不管 event.state 內容是什麼，
  //  * 只要有 handlers 就先嘗試攔截，攔截成功就 pushState 回去
  //  */
  // const onPopState = async (event) => {
  //   console.debug('[BackHandler] popstate triggered, event.state:', event.state)
  //   console.debug('[BackHandler] hasHandlers:', hasHandlers())

  //   // 若沒有任何已註冊的處理器，直接放行讓瀏覽器處理預設返回
  //   if (!hasHandlers()) {
  //     console.debug('[BackHandler] No handlers registered, allowing default back behavior')
  //     return
  //   }

  //   try {
  //     // 呼叫處理器堆疊，按 LIFO 順序詢問每個處理器
  //     const handled = await handle()
  //     console.debug('[BackHandler] Handler result:', handled)

  //     if (handled) {
  //       // 有處理器成功攔截了返回事件
  //       // 推回一個 history state，阻止真正的返回
  //       history.pushState(null, '', window.location.href)
  //       console.debug('[BackHandler] Back intercepted and history restored')
  //     } else {
  //       // 所有處理器都回傳 false，表示不攔截
  //       console.debug('[BackHandler] No handler intercepted, allowing default back behavior')
  //     }
  //   } catch (error) {
  //     console.error('[BackHandler] Error during back handling:', error)
  //     console.debug('[BackHandler] Error occurred, allowing default back behavior')
  //   }
  // }

  // // 註冊全域 popstate 事件監聽器
  // window.addEventListener('popstate', onPopState)

  // 註冊全域 beforeunload 事件監聽器
  // window.addEventListener('beforeunload', (event) => {
  //   event.preventDefault()
  //   event.returnValue = ''
  // })

  // // 初始化瀏覽器歷史記錄
  // // 推入一個 state，確保第一次返回時有東西可以 pop
  // try {
  //   history.pushState(null, '', window.location.href)
  //   console.debug('[BackHandler] History state initialized successfully')
  // } catch (error) {
  //   console.warn('[BackHandler] History state initialization failed:', error)
  // }
})