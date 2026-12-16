/** 測試用的路由：網站的每一條路徑各接一個空的元件，用記憶體裡的歷史 */

import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import { SITE_PATHS } from '@/constants/site'

/** 空的元件 */
const EMPTY = { template: '<div />' }

/**
 * 測試用的路由。
 * @returns 路由
 */
export function testRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [SITE_PATHS.home, SITE_PATHS.privacy, SITE_PATHS.terms, SITE_PATHS.app].map((path) => ({
      component: EMPTY,
      path,
    })),
  })
}
