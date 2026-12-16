/** 一段：頁面的每一段共用的寫法，動作、收合的一段與表單的欄，以及一頁的段排成設定的卡；每一頁、頂列、導覽與任務追蹤都用這幾個 */

import type { AppEvent, QueryEvent, ToggleChange } from '@/types/app'
import type { ActionProps } from '@/types/page'
import type { IconId } from '@/types/parts'
import type {
  ChoiceSection,
  FindSection,
  GroupSection,
  HeadingSection,
  InputSection,
  PressSection,
  Section,
  SectionBlock,
  SectionUi,
  ToggleSection,
} from '@/types/sections'
import type { ChoiceOption, Env } from '@/types/widgets'

/** 快捷鍵：新增、修改、隱藏金額、任務追蹤的收合與搜尋，Mod 是 Mac 的 ⌘、其餘的 Ctrl */
const SHORTCUTS = { form: 'E', mask: 'H', new: 'N', search: 'Mod+K', tracker: 'T' } as const

/** 表單的欄的那幾種段 */
const FIELDISH = new Set<SectionUi>(['input', 'press', 'choice', 'toggle', 'stepper', 'slider'])

/**
 * 一個動作：沒有圖示時只寫名稱。
 * @param key 鍵
 * @param name 名稱
 * @param icon 圖示，沒有時只寫名稱
 * @param event 按了發出的事件
 * @param more 其餘的屬性
 * @returns 動作的屬性
 */
export function action(
  key: string,
  name: string,
  icon: IconId | undefined,
  event: AppEvent,
  more: Partial<ActionProps> = {},
): ActionProps {
  return { key, name, ...(icon ? { icon } : {}), ...more, on: { press: event } }
}

/**
 * 一個編輯的模式的開關：頁首只有圖示的動作，在模式裡是完成、打勾、主要的。
 * @param env 環境
 * @param key 鍵
 * @param name 名稱
 * @param icon 圖示
 * @param event 按了發出的事件
 * @param on 在模式裡
 * @returns 動作的屬性
 */
export function modeAction(
  env: Env,
  key: string,
  name: string,
  icon: IconId,
  event: AppEvent,
  on: boolean,
): ActionProps {
  return action(key, on ? env.say({ key: 'blocks.done' }) : name, on ? 'ph:check' : icon, event, {
    iconOnly: true,
    ...(on ? { kind: 'primary' } : {}),
  })
}

/**
 * 在模式裡頁首其餘的動作多的屬性：停用。
 * @param on 在模式裡
 * @returns 多的屬性
 */
export function inMode(on: boolean): { disabled?: true } {
  return on ? { disabled: true } : {}
}

/**
 * 排序：按了進入排序的模式，在模式裡是完成；科目與資料源同一顆。
 * @param env 環境
 * @param sorting 在排序的模式裡
 * @returns 動作的屬性
 */
export function sortAction(env: Env, sorting: boolean): ActionProps {
  return modeAction(
    env,
    'sort',
    env.say({ key: 'blocks.sort' }),
    'ph:arrows-down-up',
    { type: 'sort' },
    sorting,
  )
}

/**
 * 空的狀態裡唯一能做的那一顆：和頁首的是同一個動作，寫名稱、主要的顏色。
 * @param a 頁首的動作
 * @returns 動作的屬性
 */
export function lead(a: ActionProps): ActionProps {
  return { ...a, iconOnly: false, kind: 'primary' }
}

/**
 * 快捷鍵：新增與修改、隱藏金額、任務追蹤的收合與搜尋各一個鍵。
 * @param name 哪一個
 * @returns 鍵
 */
export function shortcutOf(name: keyof typeof SHORTCUTS): string {
  return SHORTCUTS[name]
}

/**
 * 一段收合列與它底下的東西：底下是列、分開的清單的卡、成就卡、資訊卡或一張推導圖，數量是它們的個數；收合的那一段不帶底下的東西；一開始收起的那一段在收合的裡面時是展開的。
 * @param key 鍵
 * @param name 名稱
 * @param closed 收合的
 * @param more 底下的東西與其餘的屬性
 * @param start 一開始展開
 * @returns 一段
 */
export function group(
  key: string,
  name: string,
  closed: string[],
  more: Omit<GroupSection, 'key' | 'name' | 'on' | 'open' | 'ui'>,
  start = true,
): GroupSection {
  const open = start !== closed.includes(key)
  const { board, cards, flow, prizes, rows, ...rest } = more
  const inside = rows
    ? { rows }
    : cards
      ? { cards }
      : prizes
        ? { prizes }
        : board
          ? { board }
          : flow
            ? { flow }
            : {}
  return {
    count: (rows ?? cards ?? prizes ?? board ?? flow?.nodes ?? []).length,
    key,
    name,
    ui: 'group',
    ...rest,
    on: { press: { id: key, type: 'fold' } },
    open,
    ...(open ? inside : {}),
  }
}

/**
 * 輸入框：改了發出設定那一個欄位的事件，有給事件時照它。
 * @param key 鍵
 * @param name 名稱
 * @param value 值
 * @param more 其餘的屬性
 * @returns 一段
 */
export function input(
  key: string,
  name: string,
  value: string | undefined,
  more: Partial<Omit<InputSection, 'key' | 'name' | 'on' | 'ui' | 'value'>> = {},
): InputSection {
  return {
    key,
    name,
    ui: 'input',
    value: value ?? '',
    ...more,
    on: { change: more.event ?? { field: key, type: 'set' } },
  }
}

/**
 * 按了開挑選的一列：表單、設定與入帳都用這一種；打開什麼是字時按了打開那一個挑選，是事件時照它送出。
 * @param key 鍵
 * @param name 名稱
 * @param value 現在的值
 * @param what 打開什麼或按了的事件
 * @param more 其餘的屬性
 * @returns 一段
 */
export function press(
  key: string,
  name: string,
  value: string | undefined,
  what: string | AppEvent,
  more: Partial<Omit<PressSection, 'key' | 'name' | 'on' | 'ui' | 'value'>> = {},
): PressSection {
  return {
    key,
    name,
    ui: 'press',
    ...(value === undefined ? {} : { value }),
    ...more,
    on: {
      press: typeof what === 'string' ? { type: 'open', what } : what,
      ...(more.clear ? { clear: more.clear } : {}),
    },
  }
}

/**
 * 一排選項裡的一個。
 * @param key 鍵
 * @param name 名稱
 * @param selected 選了
 * @param event 按了發出的事件
 * @returns 選項
 */
export function option(
  key: string,
  name: string,
  selected: boolean,
  event: AppEvent,
): ChoiceOption {
  return { key, name, ...(selected ? { selected: true } : {}), on: { press: event } }
}

/**
 * 一排選項。
 * @param key 鍵
 * @param name 名稱
 * @param options 選項
 * @param more 其餘的屬性
 * @returns 一段
 */
export function choice(
  key: string,
  name: string,
  options: ChoiceOption[],
  more: Partial<Omit<ChoiceSection, 'key' | 'name' | 'options' | 'ui'>> = {},
): ChoiceSection {
  return { key, name, options, ui: 'choice', ...more }
}

/**
 * 搜尋的一格：打字送出打的字，剛打開這一頁時游標放進去。
 * @param key 鍵，和打開它的事件的 what 相同
 * @param hint 提示
 * @param value 打的字
 * @param event 打字的事件
 * @returns 一段
 */
export function find(
  key: string,
  hint: string,
  value: string | undefined,
  event: QueryEvent,
): FindSection {
  return { hint, key, on: { change: event }, ui: 'find', value: value ?? '' }
}

/**
 * 開關：可以帶一句說明。
 * @param key 鍵
 * @param name 名稱
 * @param value 開
 * @param event 換開關的事件
 * @param note 說明
 * @returns 一段
 */
export function toggle(
  key: string,
  name: string,
  value: boolean | undefined,
  event: ToggleChange,
  note?: string,
): ToggleSection {
  return {
    key,
    name,
    ui: 'toggle',
    ...(note ? { note } : {}),
    on: { change: event },
    value: Boolean(value),
  }
}

/**
 * 表單的一欄：欄的那幾種段，有名稱的標籤的挑選與滾輪，寫成「名稱：值」的一句。
 * @param x 一段，沒有時是沒有
 * @returns 是一欄時是 true
 */
export function isField(x: Section | undefined): boolean {
  if (!x) return false
  if (FIELDISH.has(x.ui)) return true
  if ((x.ui === 'tags' || x.ui === 'wheels') && x.name) return true
  return x.ui === 'say' && x.text.includes('：')
}

/**
 * 排好每一段：排在一起的欄放進同一張設定的卡，緊接在前面、沒有動作的小標當卡的標題。
 * @param xs 每一段
 * @returns 每一塊
 */
export function arrange(xs: Section[]): SectionBlock[] {
  const out: SectionBlock[] = []
  let rows: Section[] | undefined
  let title: HeadingSection | undefined

  // 收起一張卡：有欄時放進去
  const flush = (): void => {
    const first = title?.key ?? rows?.[0]?.key
    if (rows && first) out.push({ key: `${first}.card`, rows, title })
    rows = undefined
    title = undefined
  }

  // 一段一段排
  xs.forEach((x, i) => {
    if (x.ui === 'heading' && !x.action && isField(xs[i + 1])) {
      flush()
      title = x
      rows = []
    } else if (isField(x)) (rows ??= []).push(x)
    else {
      flush()
      out.push({ key: x.key, one: x })
    }
  })
  flush()
  return out
}

/**
 * 設定的卡裡的列：有預覽的選項帶著打開那一頁的一列時，那一列是卡裡的下一列。
 * @param x 一段
 * @returns 一列或兩列
 */
export function settingRows(x: Section): Section[] {
  if (x.ui !== 'looks' || !x.open) return [x]
  const { open, ...rest } = x
  return [rest, open]
}
