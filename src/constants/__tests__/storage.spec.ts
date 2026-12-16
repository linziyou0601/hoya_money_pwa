/** storage.ts 的測試：備份的上限是正的整數，備份的提醒問的天數長過按否之後不再問的天數，部署設定給的 Google 用戶端 ID 去掉頭尾的空白、沒有設定時是空字串 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { BACKUP_LIMIT, BACKUP_QUIET_DAYS, BACKUP_STALE_DAYS } from '../storage'

describe('storage.ts', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('備份的上限 → 正的整數', () => {
    expect([Number.isInteger(BACKUP_LIMIT), BACKUP_LIMIT > 0]).toEqual([true, true])
  })

  it('備份的提醒 → 超過七天沒有備份才問，按否之後三天內不再問', () => {
    expect([BACKUP_STALE_DAYS, BACKUP_QUIET_DAYS]).toEqual([7, 3])
  })

  it('Google 用戶端 ID → 部署設定給的值去掉頭尾的空白；沒有設定或只有空白時是空字串', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', ' site.apps.googleusercontent.com ')
    vi.resetModules()
    const given = (await import('../storage')).GOOGLE_CLIENT_ID
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '  ')
    vi.resetModules()
    const blank = (await import('../storage')).GOOGLE_CLIENT_ID
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', undefined)
    vi.resetModules()
    const unset = (await import('../storage')).GOOGLE_CLIENT_ID
    expect([given, blank, unset]).toEqual(['site.apps.googleusercontent.com', '', ''])
  })
})
