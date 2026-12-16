/** 路由：網站的主頁、隱私權政策、服務條款與應用程式，隱私權政策與服務條款共用一個頁面、由路由帶入是哪一份，每一頁用到時才載入；其餘的路徑導回主頁，換頁時回到最上面，網址帶著錨點時捲到那一段、上緣留那一段的捲動外距，系統要求減少動態時直接到位，上一頁與下一頁回到原本捲到的地方 */

import { createRouter, createWebHistory } from 'vue-router'

import { SITE_PATHS } from '@/constants/site'

/** 應用程式的路由 */
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { component: () => import('@/views/HomeView.vue'), path: SITE_PATHS.home },
    {
      component: () => import('@/views/LegalView.vue'),
      path: SITE_PATHS.privacy,
      props: { doc: 'privacy' },
    },
    {
      component: () => import('@/views/LegalView.vue'),
      path: SITE_PATHS.terms,
      props: { doc: 'terms' },
    },
    { component: () => import('@/views/AppView.vue'), path: SITE_PATHS.app },
    { path: '/:rest(.*)*', redirect: SITE_PATHS.home },
  ],
  scrollBehavior: (to, _from, saved) => {
    if (saved) return saved
    const el = to.hash ? document.getElementById(decodeURIComponent(to.hash.slice(1))) : null
    if (!el) return { top: 0 }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const top = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
    return { behavior: still ? 'instant' : 'smooth', el, top }
  },
})

export default router
