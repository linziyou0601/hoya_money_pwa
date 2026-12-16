/** 流量分析：部署設定給了 GA4 的評估 ID 時，網站與應用程式載入 gtag，只送頁面瀏覽，每換一頁送一次，不送其他事件；沒有評估 ID 時不載入 */

import type { Router } from 'vue-router'

import { nextTick } from 'vue'

import { ANALYTICS_ID } from '@/constants/site'

/** gtag 的程式的網址 */
const SCRIPT = 'https://www.googletagmanager.com/gtag/js'

/**
 * 取出頁面的 dataLayer：沒有時建一個放在 window 上。
 * @returns dataLayer
 */
function layerOf(): unknown[] {
  const found: unknown = Reflect.get(window, 'dataLayer')
  const layer: unknown[] = Array.isArray(found) ? found : []
  Reflect.set(window, 'dataLayer', layer)
  return layer
}

/**
 * 載入 gtag 並開始送頁面瀏覽：第一頁與之後每換一頁各送一次 page_view，標題照換頁之後的網頁標題；評估 ID 是空字串時不載入、不送。
 * @param router 路由
 * @param id GA4 的評估 ID，預設是部署設定給的
 */
export function startAnalytics(router: Router, id = ANALYTICS_ID): void {
  if (!id) return
  const layer = layerOf()

  // gtag 只認 arguments 物件，不認陣列
  function gtag(..._args: unknown[]): void {
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments)
  }
  gtag('js', new Date())
  gtag('config', id, { send_page_view: false })
  const script = document.createElement('script')
  script.async = true
  script.src = `${SCRIPT}?id=${id}`
  document.head.append(script)

  // 換頁之後等網頁標題寫好再送
  router.afterEach((to, _from, failure) => {
    if (failure) return
    void nextTick(() => {
      gtag('event', 'page_view', {
        page_location: location.href,
        page_path: to.fullPath,
        page_title: document.title,
      })
    })
  })
}
