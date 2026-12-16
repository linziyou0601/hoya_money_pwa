/** lensUse.ts 的測試：用途的介面與內建的清單、開啟了沒有、讀出的狀態與分級的數 */

import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'

import examples from '@/__fixtures__/examples.json'
import { namedIn } from '@/__fixtures__/lensReads'
import { say } from '@/__fixtures__/say'
import { ADDED_LENSES, exampleLedger, worldInput } from '@/__fixtures__/smallWorld'
import { list } from '@/__fixtures__/tableText'
import { BUILTIN } from '@/constants/builtinLenses'
import { hasParams } from '@/utils/lens/lensSpec'

import { isOpen, isPeriodic, stateOf, tierCount, useProblems } from '../lensUse'

/** 這一層畫上的例子與表 */
const X7 = examples.examples7

/** 例子的帳本：小帳本存了人新增的鏡頭 */
const LEDGER = exampleLedger()

/** 例子的帳本的求值與全部的鏡頭 */
const INPUT = worldInput(LEDGER)

/** 空的帳本：沒有交易、規則與鏡頭 */
const EMPTY: Ledger = { ...exampleLedger([]), entries: [], rules: [] }

/** 只記收支、有預算的帳本：沒有規則，鏡頭只有預算 */
const FLOW_ONLY: Ledger = {
  ...exampleLedger(ADDED_LENSES.filter((l) => l.show === 'budget')),
  rules: [],
}

/** 少了目標值的目標 */
const NO_AIM: Lens = {
  id: 'x',
  name: 'x',
  in: 'TWD',
  show: 'goal',
  take: 'worth()',
  test: [['value >= aim', 'good']],
}

/** 分了組的目標 */
const GROUPED: Lens = {
  id: 'x',
  name: 'x',
  in: 'TWD',
  show: 'goal',
  by: ['node'],
  take: 'worth()',
  aim: 1,
  test: [['1', 'good']],
}

/** 整個期間一段的任務 */
const WHOLE_TASK: Lens = {
  id: 'x',
  name: 'x',
  in: 'TWD',
  show: 'task',
  take: 'entries()',
  test: [['1', 'good']],
}

/** 沒有條件的成就卡 */
const UNTESTED_CARD: Lens = { id: 'x', name: 'x', in: 'TWD', show: 'card', take: 'entries()' }

/** 沒有條件的燈號 */
const UNTESTED_SIGNAL: Lens = { id: 'x', name: 'x', in: 'TWD', show: 'signal', take: 'entries()' }

/** 畫上的表的每一列：名稱與少了一樣的鏡頭 */
const NEEDS_CASES: Array<[string, Lens]> = [
  ['目標，沒有目標值', NO_AIM],
  ['目標，分了組', GROUPED],
  ['任務，整個期間一段', WHOLE_TASK],
  ['成就卡，沒有條件', UNTESTED_CARD],
  ['燈號，沒有條件', UNTESTED_SIGNAL],
]

/**
 * 內建的一個鏡頭。
 * @param id 識別
 * @returns 鏡頭
 * @throws 內建的清單裡沒有這一個識別時
 */
function builtin(id: string): Lens {
  const lens = BUILTIN.find((l) => l.id === id)
  if (!lens) throw new Error(`no builtin lens ${id}`)
  return lens
}

/**
 * 一個鏡頭的問題換成正體中文的字。
 * @param lens 鏡頭
 * @returns 每一個問題的字
 */
function saidProblems(lens: Lens): string[] {
  return useProblems(lens).map(say)
}

/**
 * 一本帳的任務與成就卡，開啟的與還沒開啟的。
 * @param ledger 帳本
 * @returns 開啟的與還沒開啟的識別，任務在前
 */
function openOf(ledger: Ledger): { open: string[]; closed: string[] } {
  const all = worldInput(ledger).all
  const listed = [...all.filter((l) => l.show === 'task'), ...all.filter((l) => l.show === 'card')]
  return {
    closed: listed.filter((l) => !isOpen(l, all, ledger)).map((l) => l.id),
    open: listed.filter((l) => isOpen(l, all, ledger)).map((l) => l.id),
  }
}

/**
 * 篩選裡指名的東西：科目、單位、標籤、規則、備註與 every 的起算日，值是參數的不算。
 * @param lens 鏡頭
 * @returns 指名了的鍵
 */
function jsonSpecificOf(lens: Lens): string[] {
  const named = namedIn(lens.where)
  const every = (lens.by ?? []).some((k) => typeof k === 'object' && 'every' in k)
  return every ? [...named, 'every'] : named
}

describe('lensUse.ts', () => {
  describe('isPeriodic', () => {
    it('分組的鍵有日曆的粒度或 every → 一期一段，只有分列的鍵或沒有分組 → 整個期間一段', () => {
      expect(isPeriodic(builtin('@task_book'))).toBe(true)
      expect(isPeriodic(builtin('@d_paid'))).toBe(true)
      expect(isPeriodic(INPUT.evaluator.lensById('bud_food'))).toBe(true)
      expect(isPeriodic(builtin('@assets'))).toBe(false)
      expect(isPeriodic(builtin('@h_days'))).toBe(false)
    })
  })

  describe('useProblems', () => {
    it('宣告了目標、任務、成就卡與燈號的鏡頭 → 都合格', () => {
      const shown = INPUT.all.filter((l) =>
        ['goal', 'task', 'card', 'signal'].includes(l.show ?? ''),
      )
      expect(shown.filter((l) => useProblems(l).length).map((l) => l.id)).toEqual([])
    })

    it('例子的帳本 → 宣告的目標、任務與成就卡的數目和清單相同', () => {
      const count = (show: string): number => INPUT.all.filter((l) => l.show === show).length
      expect({ card: count('card'), goal: count('goal'), task: count('task') }).toEqual({
        card: 120,
        goal: 3,
        task: 11,
      })
    })

    it('目標少了目標值 → 要有一個數字的目標值', () => {
      expect(saidProblems(NO_AIM)).toEqual(['目標要有一個數字的目標值'])
    })

    it('目標的目標值是日期對數字 → 要有一個數字的目標值', () => {
      const lens: Lens = {
        id: 'x',
        name: 'x',
        in: 'TWD',
        show: 'goal',
        take: 'balance()',
        aim: { '2026-10-31': 1 },
        test: [['1', 'good']],
      }
      expect(saidProblems(lens)).toEqual(['目標要有一個數字的目標值'])
    })

    it('目標分了組 → 不能分組', () => {
      expect(saidProblems(GROUPED)).toEqual(['目標是一個值，不能分組'])
    })

    it('目標一期一段又沒有條件 → 要有條件，不能一期一段', () => {
      const lens: Lens = {
        id: 'x',
        name: 'x',
        in: 'TWD',
        show: 'goal',
        by: ['month'],
        take: 'worth()',
        aim: 1,
      }
      expect(saidProblems(lens)).toEqual(['目標要有條件', '目標是到現在為止的一個值，不能一期一段'])
    })

    it('任務整個期間一段 → 要一期一段', () => {
      expect(saidProblems(WHOLE_TASK)).toEqual(['任務要一期一段'])
    })

    it('任務一期一段、沒有條件 → 要有條件', () => {
      const lens: Lens = {
        id: 'x',
        name: 'x',
        in: 'TWD',
        show: 'task',
        by: ['week'],
        take: 'count()',
      }
      expect(saidProblems(lens)).toEqual(['任務要有條件'])
    })

    it('成就卡沒有條件 → 要有條件', () => {
      expect(saidProblems(UNTESTED_CARD)).toEqual(['成就卡要有條件'])
    })

    it('沒有宣告用途或用途沒有要求 → 沒有問題', () => {
      expect(useProblems(builtin('@netWorth'))).toEqual([])
      expect(useProblems({ ...builtin('@netWorth'), show: 'checkpoint' })).toEqual([])
    })

    it('形狀符合任務、沒有宣告任務的鏡頭 → 形狀分辨不出意圖', () => {
      const shaped = INPUT.all.filter(
        (l) => l.show !== 'task' && useProblems({ ...l, show: 'task' }).length === 0,
      )
      expect(shaped.map((l) => l.id)).toEqual(
        expect.arrayContaining([
          '@bookedMonths',
          '@d_paid',
          '@f_save30',
          '@sig_ebb',
          'bud_food',
          'stmt_card',
        ]),
      )
    })

    it('畫上的表：宣告了用途、有問題的鏡頭 → 每一個問題的字相同', () => {
      const got = NEEDS_CASES.map(([name, lens]) => [name, list(saidProblems(lens))])
      expect(got).toEqual(X7.tables.needs.rows)
    })

    it('內建的鏡頭 → 沒有指名科目、標籤、規則，也沒有起算日', () => {
      expect(BUILTIN.filter((l) => jsonSpecificOf(l).length).map((l) => l.id)).toEqual([])
    })

    it('內建的鏡頭 → 沒有參數的世界讀的與習慣、任務、成就卡、燈號的數目和清單相同，帶參數的是 K 線的指標與技術分析的燈號', () => {
      const count = (show: string | undefined, params = false): number =>
        BUILTIN.filter((l) => l.show === show && hasParams(l) === params).length
      expect([count(undefined), count('task'), count('card'), count('signal')]).toEqual([
        21, 11, 120, 5,
      ])
      expect(BUILTIN.filter(hasParams).map((l) => l.show)).toEqual([
        ...Array.from({ length: 8 }, () => 'kline'),
        ...Array.from({ length: 5 }, () => 'signal'),
      ])
    })
  })

  describe('isOpen', () => {
    it('例子的帳本 → 任務與成就卡都開啟', () => {
      expect(openOf(LEDGER).closed).toEqual([])
    })

    it('空的帳本 → 只讀交易的開啟，讀規則、對帳點、預算與目標的還沒開啟', () => {
      expect(openOf(EMPTY).closed).toEqual([
        '@task_realize',
        '@task_reconcile',
        '@task_budget',
        '@task_review',
        '@p_budget',
        '@p_match',
        '@p_checks',
        '@p_goals',
        '@p_realize',
        '@p_budget_run3',
        '@p_budget_run6',
        '@p_budget_run12',
        '@p_budget_run24',
        '@p_match_run3',
        '@p_match_run6',
        '@p_match_run12',
        '@p_budget_year',
        '@p_match_year',
      ])
    })

    it('只記收支、有預算的帳本 → 讀規則、對帳點與目標的還沒開啟', () => {
      expect(openOf(FLOW_ONLY).closed).toEqual([
        '@task_realize',
        '@task_reconcile',
        '@task_review',
        '@p_match',
        '@p_checks',
        '@p_goals',
        '@p_realize',
        '@p_match_run3',
        '@p_match_run6',
        '@p_match_run12',
        '@p_match_year',
      ])
    })

    it('讀到自己的鏡頭 → 走過的當成開啟', () => {
      const loop: Lens = { id: 'loop', name: 'loop', in: 'TWD', from: 'loop', take: 'count()' }
      expect(isOpen(loop, [loop], LEDGER)).toBe(true)
    })

    it('讀到不在清單裡的鏡頭 → 還沒開啟', () => {
      const lens: Lens = { id: 'x', name: 'x', in: 'TWD', take: 'result("gone")' }
      expect(isOpen(lens, [lens], LEDGER)).toBe(false)
    })

    it('畫上的表：開啟了沒有 → 每一本帳開啟的與還沒開啟的相同', () => {
      const row = (name: string, ledger: Ledger): string[] => {
        const { closed, open } = openOf(ledger)
        return [name, list(open), list(closed)]
      }
      expect([
        row('例子的帳本', LEDGER),
        row('空的帳本', EMPTY),
        row('只記收支、有預算', FLOW_ONLY),
      ]).toEqual(X7.tables.open.rows)
    })
  })

  describe('stateOf', () => {
    it('目標值是數字的目標 → 值、還差多少與進度', () => {
      const lens = INPUT.evaluator.lensById('goal_save')
      const state = stateOf(lens, INPUT.evaluator.resultOf(lens))
      expect({ ...state, progress: Math.round((state.progress ?? 0) * 1e4) / 1e4 }).toEqual({
        done: false,
        left: 40528,
        progress: 0.8649,
        value: 259472,
      })
    })

    it('目標值是 0 → 進度是 null', () => {
      const lens = INPUT.evaluator.lensById('goal_save')
      const state = stateOf({ ...lens, aim: 0 }, INPUT.evaluator.resultOf(lens))
      expect([state.left, state.progress]).toEqual([0, null])
    })

    it('一期一段、有目標值的任務 → 這一期的值、成立過幾期、連續幾期與一共幾期', () => {
      const lens = builtin('@task_book')
      expect(stateOf(lens, INPUT.evaluator.resultOf(lens))).toEqual({
        done: false,
        left: 3,
        periods: 11,
        progress: 0,
        streak: 0,
        times: 7,
        value: 0,
      })
    })

    it('分了組的一期一段 → 今天成立的列數與成立過幾期', () => {
      const lens = builtin('@d_paid')
      expect(stateOf(lens, INPUT.evaluator.resultOf(lens))).toEqual({
        done: false,
        periods: 3,
        rows: 0,
        streak: 0,
        times: 0,
      })
    })
  })

  describe('tierCount', () => {
    it('分了組、一期一段與其餘的鏡頭 → 列數、成立過幾期與值', () => {
      const state = { done: false, rows: 2, times: 5, value: 27 }
      expect([
        tierCount(builtin('@d_paid'), state),
        tierCount(builtin('@f_save30'), state),
        tierCount(builtin('@h_days'), state),
      ]).toEqual([2, 5, 27])
    })

    it('狀態裡沒有那一個數 → 0', () => {
      expect(tierCount(builtin('@f_save30'), { done: false })).toBe(0)
    })
  })
})
