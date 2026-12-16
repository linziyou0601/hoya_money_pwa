/** 用途的介面：鏡頭宣告了用途時要合格的形狀、開啟了沒有，與目標、任務、成就卡共用的讀出 */

import type { Ledger } from '@/types/ledger'
import type { ByKey, Lens } from '@/types/lens'
import type { Message } from '@/types/message'
import type { LensResult } from '@/types/result'
import type { LensState } from '@/types/world'

import { GRAINS, SOURCES } from '@/constants/lens'
import { message } from '@/utils/ledger/message'
import { isFiniteNumber } from '@/utils/ledger/value'
import { hasParams, keyName, refsOf, sourcesOf } from '@/utils/lens/lensSpec'
import { whereValues } from '@/utils/lens/match'

/** 一期一段的分組的鍵：日曆的粒度與 every */
const TIME: string[] = [...GRAINS, 'every']

/** 用途 → 要求：宣告了這個用途的鏡頭要合格的形狀，交出每一個問題 */
const NEEDS: Record<string, (lens: Lens) => Message[]> = {
  goal: (lens) => [
    ...(isFiniteNumber(lens.aim) ? [] : [message('world.problems.goalAim')]),
    ...(lens.test?.length ? [] : [message('world.problems.goalTest')]),
    ...(isPeriodic(lens) ? [message('world.problems.goalPeriodic')] : []),
    ...(rowKeys(lens).length ? [message('world.problems.goalGrouped')] : []),
  ],
  task: (lens) => [
    ...(isPeriodic(lens) ? [] : [message('world.problems.taskPeriodic')]),
    ...(lens.test?.length ? [] : [message('world.problems.taskTest')]),
  ],
  card: (lens) => (lens.test?.length ? [] : [message('world.problems.cardTest')]),
  signal: (lens) => (lens.test?.length ? [] : [message('world.problems.signalTest')]),
}

/**
 * 分組的鍵裡一期一段的那幾個：日曆的粒度與 every。
 * @param lens 鏡頭
 * @returns 一期一段的鍵
 */
function timeKeys(lens: Lens): ByKey[] {
  return (lens.by ?? []).filter((k) => TIME.includes(keyName(k)))
}

/**
 * 分組的鍵裡分列的那幾個：一期一段以外的。
 * @param lens 鏡頭
 * @returns 分列的鍵
 */
function rowKeys(lens: Lens): ByKey[] {
  return (lens.by ?? []).filter((k) => !TIME.includes(keyName(k)))
}

/**
 * 判斷一個鏡頭一期一段：分組的鍵有日曆的粒度或 every。
 * @param lens 鏡頭
 * @returns 一期一段時是 true
 */
export function isPeriodic(lens: Lens): boolean {
  return timeKeys(lens).length > 0
}

/**
 * 鏡頭照它宣告的用途要合格的形狀，不合格的每一個問題。
 * @param lens 鏡頭
 * @returns 每一個問題，沒有宣告用途或用途沒有要求時是空的
 */
export function useProblems(lens: Lens): Message[] {
  const need = lens.show === undefined ? undefined : NEEDS[lens.show]
  return need ? need(lens) : []
}

/**
 * 判斷一個鏡頭開啟了：它讀的每一種人設定的東西都在帳本裡，別的鏡頭與有週期的規則。
 * @param lens 鏡頭
 * @param all 全部的鏡頭
 * @param ledger 帳本
 * @param seen 這一次判斷已經走過的鏡頭的識別，讀回走過的鏡頭時當成開啟
 * @returns 開啟了時是 true
 */
export function isOpen(
  lens: Lens,
  all: readonly Lens[],
  ledger: Ledger,
  seen: Set<string> = new Set(),
): boolean {
  if (seen.has(lens.id)) return true
  seen.add(lens.id)
  const opened = (id: string): boolean => {
    const found = all.find((l) => l.id === id)
    return found !== undefined && isOpen(found, all, ledger, seen)
  }

  // 每一個來源：預計的要有週期的規則，別的鏡頭的結果要有讀得到的用途與開啟的鏡頭，指名的鏡頭要開啟
  for (const source of sourcesOf(lens.from)) {
    if (source === 'dues' && !ledger.rules.some((r) => r.phases.some((p) => p.rrule))) return false
    if (source === 'results') {
      const shows = whereValues(lens.where, 'shows')
      const shown = all.some(
        (l) => l.id !== lens.id && !hasParams(l) && l.show !== undefined && shows.includes(l.show),
      )
      if (shows.length && !shown) return false
      if (!whereValues(lens.where, 'lenses').every(opened)) return false
    }
    if (!SOURCES.some((s) => s === source) && !opened(source)) return false
  }

  // 算式裡用 result 讀的每一個鏡頭也要開啟
  return refsOf(lens).every(opened)
}

/**
 * 讀出目標、任務與成就卡共用的狀態：今天那一段成立了沒有、值與離目標值多少、成立過幾期與連續幾期、今天成立的列數。
 * @param lens 鏡頭
 * @param result 鏡頭的結果
 * @returns 狀態，目標值是數字時才有離目標值多少，一期一段時才有期數，分了組時才有列數
 */
export function stateOf(lens: Lens, result: LensResult): LensState {
  const state: LensState = { done: result.level === 'good' }
  const aim = lens.aim
  if (isFiniteNumber(aim) && isFiniteNumber(result.value)) {
    state.value = result.value
    state.left = Math.max(0, aim - result.value)
    state.progress = aim > 0 ? Math.min(1, Math.max(0, result.value / aim)) : null
  } else if (!isPeriodic(lens) && isFiniteNumber(result.value)) state.value = result.value

  // 分了組：今天那一段成立的列數
  if (rowKeys(lens).length) {
    state.rows = result.rows.filter((row) => row.levels[result.todayIndex] === 'good').length
  }

  // 一期一段：到今天為止成立過幾期、連續幾期，連續的期數由上一期往回數，這一期成立時再加一
  if (isPeriodic(lens) && result.rows.length) {
    const today = result.todayIndex
    const good = (i: number): boolean => result.cellLevel(i) === 'good'
    let times = 0
    for (let i = 0; i <= today; i++) if (good(i)) times++
    let streak = 0
    for (let i = today - 1; i >= 0 && good(i); i--) streak++
    state.times = times
    state.streak = streak + (good(today) ? 1 : 0)
    state.periods = today + 1
  }
  return state
}

/**
 * 分級的數：分了組的數今天成立的列數，一期一段的數成立過幾期，其餘數值。
 * @param lens 鏡頭
 * @param state 鏡頭讀出的狀態
 * @returns 數，狀態裡沒有那一個數時是 0
 */
export function tierCount(lens: Lens, state: LensState): number {
  return (rowKeys(lens).length ? state.rows : isPeriodic(lens) ? state.times : state.value) ?? 0
}
