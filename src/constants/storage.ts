/** 儲存的地方：每一個儲存空間最多留幾份備份，多久沒有備份就問要不要備份，按否之後多久不再問，部署設定給的 Google 用戶端 ID */

/** 一個儲存空間最多留幾份備份，多出來時刪掉最舊的 */
export const BACKUP_LIMIT = 20

/** 最新的一份備份超過幾天時，打開時問要不要備份 */
export const BACKUP_STALE_DAYS = 7

/** 備份的提醒按否之後幾天內不再問 */
export const BACKUP_QUIET_DAYS = 3

/** 正式站的 Google OAuth 用戶端 ID：部署設定的 VITE_GOOGLE_CLIENT_ID，去掉頭尾的空白，沒有設定時是空字串，由自架的人在表單裡填自己的 */
export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? ''
