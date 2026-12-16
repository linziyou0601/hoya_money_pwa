/** 主頁的展示與承諾：每一列與每一格的鍵、徽章的色系，與徽章的圖示或它照的應用程式的那一頁，展示的畫面在一欄時最高的高；名稱與說明在語系的 home */

import type { RouteKey } from '@/types/app'
import type { Hue } from '@/types/ledger'
import type { IconId } from '@/types/parts'

/** 展示的每一列，照閱讀的順序：鍵、徽章的色系、展示的是應用程式的哪一頁，徽章的圖示照那一頁，與一欄時畫面最高是幾行按鈕的高；畫面照鍵由例子帳本畫出來，最高的高照那一頁要看得到的停在段與段之間：記一筆到從與到，面板到前兩列的卡，市場整頁，科目到資產的每一列 */
export const LANDING_SHOWCASE = [
  { hue: 'sky', key: 'record', place: 'entries', rows: 19.5 },
  { hue: 'violet', key: 'boards', place: 'boards', rows: 12 },
  { hue: 'orange', key: 'market', place: 'market', rows: 13 },
  { hue: 'teal', key: 'nodes', place: 'nodes', rows: 18.5 },
] as const satisfies ReadonlyArray<{ hue: Hue; key: string; place: RouteKey; rows: number }>

/** 承諾的每一格：鍵、徽章的色系與圖示；說的是應用程式的某一頁時寫那一頁，徽章的圖示照那一頁 */
export const LANDING_PROMISES = [
  { hue: 'sky', icon: 'ph:device-mobile', key: 'device' },
  { hue: 'blue', key: 'own', place: 'sync' },
  { hue: 'teal', icon: 'ph:code', key: 'open' },
] as const satisfies ReadonlyArray<
  { hue: Hue; key: string } & ({ icon: IconId } | { place: RouteKey })
>
