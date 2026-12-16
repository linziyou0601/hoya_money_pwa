/** 科目的表單的草稿與事件：一個科目的草稿，事件修改草稿，儲存時交出寫入的動作；畫成一頁的是表單的科目的表單 */

import type { AppEvent, FormResult, NodeDraft } from '@/types/app'
import type { LedgerNode } from '@/types/ledger'
import type { Env } from '@/types/widgets'
import type { Draft } from '@/types/write'

import { badgeWith } from '@/utils/widgets/picks'

/**
 * 改科目的一個欄位：值的型別對時換上，沒有值時移除那個欄位。
 * @param body 科目
 * @param field 欄位
 * @param value 值
 * @returns 新的科目
 */
function setField(body: Draft<LedgerNode>, field: string, value: unknown): Draft<LedgerNode> {
  const next = { ...body }
  const text = typeof value === 'string' && value !== '' ? value : undefined
  if (field === 'name') next.name = typeof value === 'string' ? value : ''
  if (field === 'up') next.up = text ?? null
  if (field === 'worth') next.worth = typeof value === 'number' ? value : undefined
  if (field === 'hidden') next.hidden = value === true ? true : undefined
  if (field === 'unit') next.unit = text
  if (field === 'note') next.note = text
  if (next.worth === undefined) delete next.worth
  if (next.hidden === undefined) delete next.hidden
  if (next.unit === undefined) delete next.unit
  if (next.note === undefined) delete next.note
  return next
}

/**
 * 新的科目的草稿：名稱是空的，在一個上層底下或最上層。
 * @param up 上層的識別，最上層是 null
 * @returns 草稿
 */
export function addNodeDraft(up: string | null): NodeDraft {
  return { body: { name: '', up }, problems: [] }
}

/**
 * 修改的科目的草稿：整個科目帶進來。
 * @param node 科目
 * @returns 草稿
 */
export function editNodeDraft(node: LedgerNode): NodeDraft {
  return { body: structuredClone(node), existing: true, problems: [] }
}

/**
 * 科目的表單的事件：改一個欄位、清掉自己的沿用上層、開挑選、改徽章的一樣、儲存、刪除與寫入交回來；改徽章時還沒有自己的徽章由沿用上層的那一個開始。
 * @param draft 草稿
 * @param e 事件
 * @param env 環境
 * @returns 新的草稿與動作
 */
export function nodeDraftEvent(draft: NodeDraft, e: AppEvent, env: Env): FormResult<NodeDraft> {
  const body = draft.body
  switch (e.type) {
    case 'set':
      return {
        draft: {
          ...draft,
          body: setField(body, e.field, e.value),
          open: e.field === 'up' || e.field === 'unit' ? undefined : draft.open,
        },
      }
    case 'inherit': {
      const next = { ...body }
      if (e.field === 'badge') delete next.badge
      if (e.field === 'worth') delete next.worth
      if (e.field === 'unit') delete next.unit
      return { draft: { ...draft, body: next, open: e.field === 'badge' ? draft.open : undefined } }
    }
    case 'open':
      return { draft: { ...draft, open: draft.open === e.what ? undefined : e.what } }

    // 改徽章的一樣：選圖示之後回到選擇徽章那一頁
    case 'badge': {
      const base = body.badge ?? (body.up ? env.book.badgeOf(body.up) : undefined)
      return {
        draft: {
          ...draft,
          body: { ...body, badge: badgeWith(base, e.part, e.value) },
          open: e.part === 'main' ? 'badge' : draft.open,
        },
      }
    }
    case 'save':
      return {
        action: {
          body: structuredClone(body),
          kind: 'node',
          write: draft.existing ? 'update' : 'add',
        },
        draft,
      }
    case 'delete':
      return body.id === undefined
        ? { draft }
        : { action: { id: body.id, kind: 'node', write: 'remove' }, draft }
    case 'written':
      return { draft: { ...draft, done: !(e.problems ?? []).length, problems: e.problems ?? [] } }
    default:
      return { draft }
  }
}
