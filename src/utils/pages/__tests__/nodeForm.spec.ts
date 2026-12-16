/** nodeForm.ts 的測試：新的與修改的科目的草稿，與科目的表單的事件 */

import { describe, expect, it } from 'vitest'

import type { AppEvent, NodeDraft } from '@/types/app'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { widgetEnv } from '@/__fixtures__/widgetEnv'

import { addNodeDraft, editNodeDraft, nodeDraftEvent } from '../nodeForm'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/**
 * 一串事件交給科目的草稿。
 * @param draft 草稿
 * @param events 事件
 * @returns 最後的草稿
 */
function go(draft: NodeDraft, ...events: AppEvent[]): NodeDraft {
  return events.reduce((d, e) => nodeDraftEvent(d, e, ENV).draft, draft)
}

describe('nodeForm.ts', () => {
  describe('addNodeDraft', () => {
    it('在銀行底下 → 名稱是空的、上層是銀行', () => {
      expect(addNodeDraft('bankG')).toEqual({ body: { name: '', up: 'bankG' }, problems: [] })
    })
  })

  describe('editNodeDraft', () => {
    it('餐飲 → 整個科目帶進來，儲存交出修改', () => {
      const food = LEDGER.nodes.find((n) => n.id === 'food')
      if (!food) throw new Error('沒有餐飲')
      const action = nodeDraftEvent(editNodeDraft(food), { type: 'save' }, ENV).action
      expect(action && 'write' in action ? action.write : null).toBe('update')
    })
  })

  describe('nodeDraftEvent', () => {
    it('選了圖示、紅色，再按不用圖示 → 徽章沒有主體，其餘照選的', () => {
      expect(
        go(
          addNodeDraft('bankG'),
          { part: 'main', type: 'badge', value: 'ph:bank' },
          { part: 'hue', type: 'badge', value: 'red' },
          { part: 'main', type: 'badge', value: null },
        ).body.badge,
      ).toEqual({ hue: 'red' })
    })

    it('改上層與清掉預設的單位 → 挑選收起，沒有值的欄位移除', () => {
      const d = go(
        addNodeDraft(null),
        { type: 'open', what: 'up' },
        { field: 'up', type: 'set', value: 'bankG' },
        { field: 'unit', type: 'set', value: 'USD' },
        { field: 'unit', type: 'inherit' },
      )
      expect([d.open, d.body]).toEqual([undefined, { name: '', up: 'bankG' }])
    })
  })
})
