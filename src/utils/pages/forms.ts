/** 表單：每一張表單是一份草稿，事件修改草稿，儲存時交出寫入的動作；草稿畫成一頁，開著挑選時整塊換成挑選那一頁，數字鍵盤、月曆與滾輪彈出在整塊上面。記帳單、科目、規則、鏡頭、單位、資料源、儲存的地方、入帳時填參數與設定 */

import type {
  AppEvent,
  Cred,
  DraftCommon,
  FormResult,
  LensDraft,
  MarketOption,
  NodeDraft,
  PlugListing,
  RealizeDraft,
  RuleDraft,
  RuleLine,
  RulePhase,
  SettingsBlockOptions,
  SheetDraft,
  SourceDraft,
  StorageDraft,
  StoreOption,
  UnitDraft,
} from '@/types/app'
import type { DayEvent } from '@/types/app'
import type { StorageTarget } from '@/types/file'
import type { Badge, Line, PricingStep, Rule, Source, Unit } from '@/types/ledger'
import type { ByKey, DateSpan, Lens, LineKind, Range, Test, Where } from '@/types/lens'
import type { Message, MessageKey } from '@/types/message'
import type { ActionProps, PagePop, PageView } from '@/types/page'
import type { KeeperLook, LockedPick } from '@/types/screen'
import type {
  CalendarSection,
  GroupSection,
  LooksSection,
  PressSection,
  Section,
  SliderSection,
} from '@/types/sections'
import type {
  Env,
  IconSetGroup,
  ListRowProps,
  LookArt,
  LookOption,
  PadProps,
} from '@/types/widgets'
import type { Draft } from '@/types/write'

import { BUDGET_TEST, BY_NAMES } from '@/constants/lens'
import {
  KEEPER_HEADWEAR,
  KEEPER_OUTFITS,
  KEEPER_PROPS,
  KEEPERS,
  SCREEN,
  SKIES,
  STYLES,
} from '@/constants/screen'
import { APP_COMMIT, APP_VERSION } from '@/constants/site'
import { CONFIG } from '@/constants/world'
import { WEEK } from '@/constants/write'
import { action, choice, input, option, press, toggle } from '@/utils/blocks/sections'
import { keeperLook } from '@/utils/blocks/shell'
import { fileOf } from '@/utils/file/saveFile'
import { dayNumber, dayText, instantOf, isDayText, localOf } from '@/utils/ledger/date'
import { over, sumOf, times } from '@/utils/ledger/decimal'
import { locatedOf, message } from '@/utils/ledger/message'
import { linesFacts } from '@/utils/ledger/posting'
import { cleaned } from '@/utils/ledger/value'
import { hasParams, isCutKey, keyName } from '@/utils/lens/lensSpec'
import { amountText, decimalsIn, shareText, weekdayNames } from '@/utils/parts/format'
import { figureCard } from '@/utils/widgets/cards'
import {
  dateCells,
  endRows,
  entryHead,
  linesList,
  pathLines,
  problemLines,
} from '@/utils/widgets/fields'
import {
  factNames,
  fnItems,
  formulaEdit,
  formulaLabel,
  formulaParts,
  formulaText,
  isLensSlot,
  keyed,
  lensNamesOf,
  padOf,
  testText,
} from '@/utils/widgets/formula'
import {
  badgePicker,
  badgeSummary,
  badgeWith,
  calendarOf,
  cyclePicker,
  iconGroups,
  nodeTree,
  noteSuggestions,
  searchList,
  spanWith,
  tagPicker,
  tagUses,
  unitItems,
} from '@/utils/widgets/picks'
import { ruleFace, templateAmount } from '@/utils/widgets/rows'
import {
  amountOf,
  cycleFrom,
  cycleRule,
  cycleText,
  dotted,
  faceOf,
  fullDay,
  kindName,
  lensName,
  levelName,
  lookOf,
  moneyText,
  monthSpan,
  nameOf,
  ownFace,
  pathOf,
  reasonOf,
  rowName,
  shortDay,
  typedValue,
  valueOf,
  weekdayName,
  weekStartOf,
} from '@/utils/widgets/shared'
import { lockOf } from '@/utils/world/unlock'
import { phaseOn, templateLines } from '@/utils/write/rule'
import { realize } from '@/utils/write/write'

import { nodeDraftEvent } from './nodeForm'
import { customKey, isCustom, readSpec, specLines, specVersion } from './openApi'
import { lensUses, systemLenses } from './panels'
import { sheetDraftEvent, sheetView, templateSheetDraft } from './sheet'

/** 鏡頭的分段：不分段、每天、每週、每月、每年、一筆一段 */
const CUTS: Array<[string, MessageKey]> = [
  ['', 'pages.forms.lens.cuts.none'],
  ['day', 'pages.forms.lens.cuts.day'],
  ['week', 'pages.forms.lens.cuts.week'],
  ['month', 'pages.forms.lens.cuts.month'],
  ['year', 'pages.forms.lens.cuts.year'],
  ['entry', 'pages.forms.lens.cuts.entry'],
]

/** 可以選起算日的分段與它的週期的頻率 */
const CUT_FREQS = [
  ['week', 'WEEKLY'],
  ['month', 'MONTHLY'],
  ['year', 'YEARLY'],
] as const

/** 鏡頭的分組：不分組、類別、科目、標籤、單位、種類 */
const GROUPS: Array<[string, MessageKey]> = [
  ['', 'pages.forms.lens.groups.none'],
  ['level', 'pages.forms.lens.groups.level'],
  ['node', 'pages.forms.lens.groups.node'],
  ['tag', 'pages.forms.lens.groups.tag'],
  ['unit', 'pages.forms.lens.groups.unit'],
  ['kind', 'pages.forms.lens.groups.kind'],
]

/** 鏡頭的來源：已記的明細、預計的每一期與兩邊一起；別的寫法在表單上沒有選項 */
const FROMS: Array<[string, MessageKey, Lens['from']]> = [
  ['lines', 'pages.forms.lens.froms.lines', undefined],
  ['dues', 'pages.forms.lens.froms.dues', 'dues'],
  ['both', 'pages.forms.lens.froms.both', ['lines', 'dues']],
]

/** 鏡頭算什麼：合計、餘額、現值、筆數 */
const TAKES: Array<[string, MessageKey]> = [
  ['sum(amount)', 'pages.forms.lens.takes.sum'],
  ['balance()', 'pages.forms.lens.takes.balance'],
  ['worth()', 'pages.forms.lens.takes.worth'],
  ['count()', 'pages.forms.lens.takes.count'],
]

/** 鏡頭的判定：不判定、不超過目標值、達到目標值 */
const TESTS: Array<[string, MessageKey, Test[] | undefined]> = [
  ['none', 'pages.forms.lens.tests.none', undefined],
  ['under', 'pages.forms.lens.tests.under', BUDGET_TEST],
  ['reach', 'pages.forms.lens.tests.reach', [['value >= aim', 'good']]],
]

/** 鏡頭的期間：全部、最近一年、最近一季、最近一個月；自訂的起訖另外寫 */
const RANGES: Array<[string, MessageKey, Range | undefined]> = [
  ['all', 'pages.forms.lens.ranges.all', undefined],
  ['year', 'pages.forms.lens.ranges.year', { last: { n: 1, unit: 'year' } }],
  ['quarter', 'pages.forms.lens.ranges.quarter', { last: { n: 3, unit: 'month' } }],
  ['month', 'pages.forms.lens.ranges.month', { last: { n: 1, unit: 'month' } }],
]

/** 鏡頭的明細的種類 */
const KINDS: LineKind[] = ['outflow', 'inflow', 'transfer', 'exchange', 'regroup']

/** 設定的每一段：鍵、名稱、一開始展開 */
const SETTING_SECTIONS: Array<['screen' | 'island' | 'ledger', MessageKey, boolean]> = [
  ['screen', 'pages.forms.settings.screen', true],
  ['island', 'pages.forms.settings.island', true],
  ['ledger', 'pages.forms.settings.ledger', false],
]

/**
 * 一個值與另一個值寫成 JSON 相同。
 * @param a 一個值
 * @param b 另一個值
 * @returns 相同時是 true
 */
function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

/**
 * 儲存：標題列最後的那一顆，只有圖示、主要的，按 Enter 也是。
 * @param env 環境
 * @returns 動作的屬性
 */
function saveAction(env: Env): ActionProps {
  return action(
    'save',
    env.say({ key: 'pages.sheet.save' }),
    'ph:check',
    { type: 'save' },
    {
      iconOnly: true,
      kind: 'primary',
      shortcut: 'Enter',
    },
  )
}

/**
 * 表單標題列的動作：既有的多一顆刪除，最後是儲存。
 * @param env 環境
 * @param existing 修改既有的
 * @returns 每一個動作
 */
function formActions(env: Env, existing: boolean | undefined): ActionProps[] {
  return [
    ...(existing
      ? [
          action(
            'delete',
            env.say({ key: 'pages.sheet.delete' }),
            'ph:trash',
            { type: 'delete' },
            {
              iconOnly: true,
              kind: 'danger',
            },
          ),
        ]
      : []),
    saveAction(env),
  ]
}

/**
 * 挑選那一頁：整塊換成它，按返回回到表單。
 * @param name 名稱
 * @param body 每一段
 * @returns 一頁的屬性
 */
function pickPage(name: string, body: Section[]): PageView {
  return { actions: [], body, key: 'pick', lead: 'back', name }
}

/**
 * 問題放在哪一格：放在格子旁邊的缺少欄位寫成這一欄必須填寫，放不到任何一格的留給整筆的問題。
 * @param env 環境
 * @param problems 問題
 * @param fieldOf 一句問題放在哪一格，對不到的是 whole
 * @returns 一格的問題，那一格沒有問題時是沒有；與放不到的
 */
function placed(
  env: Env,
  problems: Message[],
  fieldOf: (p: Message) => string,
): { of: (field: string) => string | undefined; rest: string[] } {
  const text = (p: Message): string =>
    locatedOf(p).problem.key === 'problems.fieldMissing'
      ? env.say({ key: 'pages.forms.required' })
      : env.say(p)
  return {
    of: (field) =>
      problems
        .filter((p) => fieldOf(p) === field)
        .map(text)
        .join(env.say({ key: 'widgets.comma' })) || undefined,
    rest: problems.filter((p) => fieldOf(p) === 'whole').map((p) => env.say(p)),
  }
}

/**
 * 缺少的或寫錯的是哪一個欄位。
 * @param p 一句問題
 * @returns 欄位，其餘的問題是沒有
 */
function missingOf(p: Message): string | undefined {
  const q = locatedOf(p).problem
  return q.key === 'problems.fieldMissing' ? String(q.params?.key) : undefined
}

/**
 * 每一種表單都有的事件：開與關挑選、展開與收起一段、返回、月曆翻月與寫入交回來。
 * @param draft 草稿
 * @param e 事件
 * @returns 新的草稿，其餘的事件是沒有
 */
function common<D extends DraftCommon>(draft: D, e: AppEvent): D | undefined {
  if (e.type === 'open')
    return { ...draft, month: undefined, open: draft.open === e.what ? undefined : e.what }
  if (e.type === 'fold') {
    const now = draft.unfolded ?? []
    return {
      ...draft,
      unfolded: now.includes(e.id) ? now.filter((x) => x !== e.id) : [...now, e.id],
    }
  }
  if (e.type === 'back')
    return { ...draft, month: undefined, open: draft.open === 'icon' ? 'badge' : undefined }
  if (e.type === 'month') return { ...draft, month: e.value }
  if (e.type === 'written')
    return { ...draft, done: !(e.problems ?? []).length, problems: e.problems ?? [] }
  return undefined
}

/**
 * 進階那一段：名稱旁寫填了幾個，一開始收起，展開時底下是那幾欄；有問題時一定展開。
 * @param env 環境
 * @param key 鍵
 * @param draft 草稿
 * @param fields 那幾欄
 * @param options 填了幾個與一定要展開
 * @param options.count 填了幾個
 * @param options.show 一定要展開
 * @returns 一段
 */
function advanced(
  env: Env,
  key: string,
  draft: DraftCommon,
  fields: Section[],
  options: { count: number; show: boolean },
): GroupSection {
  const open = options.show || (draft.unfolded ?? []).includes(key)
  return {
    key,
    name: env.say({ key: 'pages.forms.advanced' }),
    ui: 'group',
    ...(options.count ? { count: options.count } : {}),
    on: { press: { id: key, type: 'fold' } },
    open,
    ...(open ? { fields } : {}),
  }
}

/**
 * 徽章那一欄：左邊是現在的徽章，寫色系、底形與裝飾，按了開選擇徽章那一頁。
 * @param env 環境
 * @param badge 自己的徽章，沒有時是沒有
 * @param options 名稱、上層的徽章與問題
 * @param options.name 名稱
 * @param options.inherited 上層的徽章
 * @param options.problem 問題
 * @returns 一段
 */
function badgeField(
  env: Env,
  badge: Badge | undefined,
  options: { name: string; inherited?: Badge; problem?: string },
): PressSection {
  const { inherited, name, problem } = options
  const s = badgeSummary(env, badge, { inherited, name })
  return press('badge', env.say({ key: 'pages.forms.badge' }), s.text, 'badge', {
    face: s.face,
    ...(problem ? { problem } : {}),
  })
}

/**
 * 選擇徽章那一頁：整個徽章的挑選，選圖示由這一頁再往下一層。
 * @param env 環境
 * @param badge 自己的徽章，沒有時是沒有
 * @param options 名稱、上層的徽章與問題
 * @param options.name 名稱
 * @param options.inherited 上層的徽章
 * @param options.problem 問題
 * @returns 一頁的屬性
 */
function badgePage(
  env: Env,
  badge: Badge | undefined,
  options: { name: string; inherited?: Badge; problem?: string },
): PageView {
  const { inherited, name, problem } = options
  return pickPage(env.say({ key: 'pages.forms.pickBadge' }), [
    {
      key: 'badge',
      picker: badgePicker(env, badge, { inherited, name }),
      ui: 'badge',
      ...(problem ? { problem } : {}),
    },
  ])
}

/**
 * 選圖示那一頁：照分類一段一段往下捲，打字篩選。
 * @param env 環境
 * @param icons 挑圖示時的每一個分類
 * @param badge 現在的徽章，沒有時是沒有
 * @returns 一頁的屬性
 */
function iconPage(env: Env, icons: IconSetGroup[], badge: Badge | undefined): PageView {
  return pickPage(env.say({ key: 'pages.forms.pickIcon' }), [
    {
      grid: {
        groups: iconGroups(env, icons, badge?.main),
        hint: env.say({ key: 'pages.forms.searchIcons' }),
        query: '',
      },
      key: 'icons',
      ui: 'icons',
    },
  ])
}

/**
 * 月曆的一段：翻到草稿記著的月份，沒有時是選取的那一天的月份；選了一天發出交進來的事件。
 * @param env 環境
 * @param draft 草稿
 * @param draft.month 月曆翻到的月份
 * @param picked 選取的那一天，沒有時是沒有
 * @param pick 選了一天的事件
 * @returns 一段
 */
function calendar(
  env: Env,
  draft: { month?: string },
  picked: string | undefined,
  pick: DayEvent,
): CalendarSection {
  const c = calendarOf(env, {
    month: draft.month ?? (picked ?? env.today).slice(0, 7),
    ...(picked ? { picked } : {}),
  })
  return { calendar: { ...c, on: { ...c.on, pick } }, key: 'calendar', ui: 'calendar' }
}

/**
 * 驗證那一段：照驗證的方式，不用驗證沒有欄位，金鑰一格，OAuth2 一張狀態的卡，還沒登入與過期時下面一顆整排寬的登入、按鈕照宣告的字，正在等登入的視窗時寫正在登入、不能按；資料源與儲存的地方共用。
 * @param env 環境
 * @param auth 驗證的方式，沒有時不用驗證
 * @param draft 草稿
 * @param draft.secret 打的金鑰
 * @param cred 本裝置上的憑證
 * @param login 登入的按鈕的字，沒有宣告時寫登入
 * @returns 每一段
 */
function authOf(
  env: Env,
  auth: string | undefined,
  draft: { secret?: string },
  cred: Cred,
  login?: string,
): Section[] {
  const { say } = env
  if (auth === 'key')
    return [
      input('secret', say({ key: 'pages.forms.auth.secret' }), draft.secret, {
        event: { type: 'secret' },
        hint: say({ key: cred.has ? 'pages.forms.auth.replace' : 'pages.forms.auth.device' }),
      }),
    ]
  if (auth !== 'oauth2') return []
  const note = say({ key: 'pages.forms.auth.tokenDevice' })

  // 登入了：帳號與登出
  if (cred.has && !cred.expired)
    return [
      {
        key: 'login',
        rows: [
          {
            act: {
              name: say({ key: 'pages.forms.auth.logout' }),
              on: { press: { type: 'logout' } },
            },
            badge: { main: 'ph:user-check' },
            hue: 'teal',
            key: 'login',
            name: cred.who ?? say({ key: 'pages.forms.auth.in' }),
            note,
          },
        ],
        ui: 'cards',
      },
    ]

  // 還沒登入與過期了：狀態的卡，下面一顆整排寬的登入，按鈕的字再長也不擠到卡上的字
  const card: ListRowProps = cred.has
    ? {
        badge: { main: 'ph:warning' },
        hue: 'red',
        key: 'login',
        name: cred.who ?? say({ key: 'pages.forms.auth.expired' }),
        note: say({ key: 'pages.forms.auth.expired' }),
        problem: say({ key: 'pages.forms.auth.loginFirst' }),
      }
    : {
        badge: { main: 'ph:sign-in' },
        hue: 'ink',
        key: 'login',
        name: say({ key: 'pages.forms.auth.out' }),
        note,
      }
  const name = cred.busy
    ? say({ key: 'pages.app.doing.login' })
    : cred.has
      ? say({ key: 'pages.forms.auth.again' })
      : (login ?? say({ key: 'pages.forms.auth.login' }))
  const held = cred.busy ? { disabled: true } : {}
  return [
    { key: 'login', rows: [card], ui: 'cards' },
    {
      actions: [
        action('signIn', name, 'ph:sign-in', { type: 'login' }, { kind: 'primary', ...held }),
      ],
      key: 'signIn',
      ui: 'buttons',
    },
  ]
}

/**
 * 自訂的服務那一段：網址、檢查服務的按鈕、讀到的幾句，讀不到或不合規格寫問題，讀到之後照規格的驗證多驗證那一段。
 * @param env 環境
 * @param draft 草稿
 * @param discover 檢查服務那一格的問題，沒有時是沒有
 * @param cred 本裝置上的憑證
 * @param urlProblem 網址的問題，沒有時是沒有
 * @returns 每一段
 */
function customOf(
  env: Env,
  draft: SourceDraft | StorageDraft,
  discover: string | undefined,
  cred: Cred,
  urlProblem?: string,
): Section[] {
  const { say } = env
  const spec = draft.spec
  const problem = spec && 'problem' in spec ? say(spec.problem) : discover
  return [
    input('url', say({ key: 'pages.forms.custom.url' }), draft.body.url, {
      hint: 'https://',
      ...(urlProblem ? { problem: urlProblem } : {}),
    }),
    {
      actions: [
        action('discover', say({ key: 'pages.forms.custom.discover' }), 'ph:plugs-connected', {
          type: 'discover',
        }),
      ],
      key: 'discover',
      ui: 'buttons',
    },
    ...(problem
      ? [{ key: 'specProblem', lines: [problem], ui: 'problems' as const }]
      : spec
        ? specLines(env, spec).map((text, k) => ({ key: `spec${k}`, text, ui: 'say' as const }))
        : []),
    ...(spec && !('problem' in spec) ? authOf(env, spec.auth, draft, cred) : []),
  ]
}

/**
 * 正在修改的階段：選了的那一個，沒有選時是最後一個。
 * @param draft 規則的草稿
 * @returns 第幾個
 */
function phaseAt(draft: RuleDraft): number {
  const n = draft.body.phases.length - 1
  return Math.min(draft.ph ?? n, n)
}

/**
 * 正在修改的那一個階段。
 * @param draft 規則的草稿
 * @returns 階段
 */
function phaseOf(draft: RuleDraft): RulePhase {
  return draft.body.phases[phaseAt(draft)] ?? { lines: [], since: '' }
}

/**
 * 改正在修改的那一個階段。
 * @param draft 規則的草稿
 * @param f 改的函式
 * @returns 新的草稿
 */
function withPhase(draft: RuleDraft, f: (ph: RulePhase) => RulePhase): RuleDraft {
  const at = phaseAt(draft)
  return {
    ...draft,
    body: { ...draft.body, phases: draft.body.phases.map((ph, i) => (i === at ? f(ph) : ph)) },
  }
}

/**
 * 改目前這一筆範本的明細。
 * @param draft 規則的草稿
 * @param f 改的函式
 * @returns 新的草稿
 */
function withLine(draft: RuleDraft, f: (l: RuleLine) => RuleLine): RuleDraft {
  return withPhase(draft, (ph) => ({
    ...ph,
    lines: ph.lines.map((l, i) => (i === draft.cur ? f(l) : l)),
  }))
}

/**
 * 打數字或算式時的字：正在打的；還沒打時是這一筆現在的數字或算式，0 是空的。
 * @param draft 規則的草稿
 * @returns 字
 */
function typedOf(draft: RuleDraft): string {
  const l = phaseOf(draft).lines[draft.cur]
  const now =
    l === undefined
      ? ''
      : typeof l.amount === 'number'
        ? l.amount
          ? String(l.amount)
          : ''
        : l.amount
  return draft.typing?.text ?? now
}

/**
 * 規則的表單這一筆的數字：只寫了數字時存成數字，照這一筆的單位四捨五入；其餘存成算式，算出來的結果由核心照單位四捨五入。
 * @param draft 規則的草稿
 * @param text 打的字
 * @param env 環境
 * @returns 數字或算式
 */
function amountFrom(draft: RuleDraft, text: string, env: Env): number | string {
  if (!/^-?\d+(\.\d+)?$/.test(text.trim())) return text
  const unit = phaseOf(draft).lines[draft.cur]?.unit
  return typedValue(text, unit === undefined ? undefined : env.book.decimalsOf(unit)) ?? 0
}

/**
 * 規則的表單打一個鍵：照算式的編輯。
 * @param draft 規則的草稿
 * @param key 鍵
 * @returns 新的草稿
 */
function typeKey(draft: RuleDraft, key: string): RuleDraft {
  return {
    ...draft,
    typing: formulaEdit(typedOf(draft), draft.typing?.cursor ?? typedOf(draft).length, key),
  }
}

/**
 * 規則的表單打完：只有數字時存成照單位四捨五入的數字，其餘存成算式；鍵盤收起。
 * @param draft 規則的草稿
 * @param env 環境
 * @returns 新的草稿
 */
function commitAmount(draft: RuleDraft, env: Env): RuleDraft {
  const text = draft.typing?.text
  if (text === undefined) return { ...draft, open: undefined }
  return {
    ...withLine(draft, (l) => ({ ...l, amount: amountFrom(draft, text, env) || 0 })),
    open: undefined,
    typing: undefined,
  }
}

/**
 * 一個鍵是分段的哪一個選項：照週期分段的，週期和從起算日算起的每週、每月或每年相同時是那一個，其餘照鍵的名稱。
 * @param key 分段或分組的鍵
 * @returns 選項的鍵，表單上沒有選項時是空的
 */
function cutOf(key: ByKey): string {
  if (typeof key !== 'object' || !('every' in key))
    return CUTS.find(([k]) => k === keyName(key))?.[0] ?? ''
  const { rrule, since } = key.every
  const plain = Number(since.slice(8)) <= 28
  const hit = CUT_FREQS.find(
    ([, freq]) => rrule === cycleFrom(freq, since) || (plain && rrule === `FREQ=${freq}`),
  )
  return hit?.[0] ?? ''
}

/**
 * 分段從起算日算起：每週、每月與每年換成照週期一段，沒有起算日與其他的分段照原來的鍵。
 * @param key 分段的鍵
 * @param since 起算日，沒有時照日曆
 * @returns 分段的鍵，不分段時是沒有
 */
function cutFrom(key: ByKey | undefined, since: string | undefined): ByKey | undefined {
  const freq = CUT_FREQS.find(([k]) => k === key)?.[1]
  return freq === undefined || since === undefined
    ? key
    : { every: { rrule: cycleFrom(freq, since), since } }
}

/**
 * 鏡頭的分段的鍵與分組的鍵：各取第一個在表裡的，帶參數的物件原樣留著，其餘的也原樣留著。
 * @param by 分段與分組的鍵
 * @returns 分段與分組的名稱與鍵、分段的起算日，與其餘的鍵
 */
function byOf(by: Lens['by']): {
  cut: string
  group: string
  since?: string
  cutKey?: ByKey
  groupKey?: ByKey
  rest: ByKey[]
} {
  const keys = by ?? []
  const cut = keys.find((k) => cutOf(k) !== '')
  const group = keys.find((k) => GROUPS.some(([key]) => key && key === keyName(k)))
  return {
    cut: cut === undefined ? '' : cutOf(cut),
    ...(cut === undefined ? {} : { cutKey: cut }),
    ...(typeof cut === 'object' && 'every' in cut ? { since: cut.every.since } : {}),
    group: group === undefined ? '' : keyName(group),
    ...(group === undefined ? {} : { groupKey: group }),
    rest: keys.filter((k) => k !== cut && k !== group),
  }
}

/**
 * 鏡頭的期間是自訂的起訖時的那一段。
 * @param range 鏡頭的期間
 * @returns 起訖，別的寫法時是沒有
 */
function spanOf(range: Lens['range']): DateSpan | undefined {
  return range !== undefined && 'span' in range ? range.span : undefined
}

/**
 * 一排選項裡的一個放進滾輪：滾輪的每一格要有鍵。
 * @param o 選項
 * @returns 滾輪的一格
 */
function withKey<T extends { key?: string; name: string }>(o: T): T & { key: string } {
  return { ...o, key: o.key ?? o.name }
}

/**
 * 打的字是數字時的數字。
 * @param text 打的字
 * @returns 數字，空的或寫的是字時是沒有
 */
function numberOf(text: string): number | undefined {
  const n = Number(text)
  return text.trim() === '' || !Number.isFinite(n) ? undefined : n
}

/**
 * 分段或分組的鍵：名稱在鍵的清單裡的換成那個鍵。
 * @param name 名稱
 * @returns 鍵，不在清單裡時是沒有
 */
function byKeyOf(name: string): ByKey | undefined {
  return BY_NAMES.find((k) => k === name)
}

/**
 * 改鏡頭的一個欄位：名稱與算式是字；用途、來源、期間與判定照表單上的選項，不在選項裡的不改。
 * @param body 鏡頭
 * @param field 欄位
 * @param value 值
 * @returns 新的鏡頭
 */
function setLens(body: Draft<Lens>, field: string, value: unknown): Draft<Lens> {
  const next = { ...body }
  if (field === 'name') next.name = typeof value === 'string' ? value : ''
  if (field === 'take' && typeof value === 'string' && value) next.take = value
  if (field === 'show') next.show = typeof value === 'string' && value ? value : undefined
  if (field === 'from') {
    const hit = FROMS.find(([, , v]) => same(v, value))
    if (hit) next.from = hit[2]
  }
  if (field === 'range') {
    const hit = RANGES.find(([, , v]) => same(v, value))
    if (hit) next.range = hit[2]
  }
  if (field === 'test') {
    const hit = TESTS.find(([, , v]) => same(v, value))
    if (hit) next.test = hit[2]
  }
  if (field === 'in' && typeof value === 'string' && value) next.in = value
  if (next.show === undefined) delete next.show
  if (next.from === undefined) delete next.from
  if (next.range === undefined) delete next.range
  if (next.test === undefined) delete next.test
  return next
}

/**
 * 改一列的目標值：打的百分比存成比例，目標值原本寫的是數字或別的寫法時換成只有這一列；沒有打時那一列沒有目標，每一列都沒有目標時不寫目標值。
 * @param body 鏡頭
 * @param row 列的識別
 * @param percent 打的百分比，沒有打時是沒有
 * @returns 新的鏡頭
 */
function setRowAim(body: Draft<Lens>, row: string, percent: number | undefined): Draft<Lens> {
  const kept = typeof body.aim === 'object' ? Object.entries(body.aim) : []
  const rows = [
    ...kept.filter(([id]) => id !== row),
    ...(percent === undefined ? [] : [[row, over(percent, 100)] as const]),
  ]
  const next: Draft<Lens> = { ...body, aim: Object.fromEntries(rows) }
  if (!rows.length) delete next.aim
  return next
}

/**
 * 打一列的目標值時鍵盤上的字：打了的照打的，沒有打時是那一列現在的目標寫成百分比，沒有目標時是空的。
 * @param aim 目標值
 * @param row 列的識別
 * @param typed 打了的字，沒有打時是沒有
 * @returns 字
 */
function rowTextOf(aim: Lens['aim'], row: string | undefined, typed: string | undefined): string {
  if (typed !== undefined) return typed
  const share = typeof aim === 'object' && row !== undefined ? aim[row] : undefined
  return share === undefined ? '' : String(times(share, 100))
}

/**
 * 鏡頭算得出來的每一列，加上目標值裡已經有、算出來的列裡沒有的列：算不出來時只有已經有的。
 * @param env 環境
 * @param lens 鏡頭
 * @param known 目標值裡已經有的列的識別
 * @returns 每一列的識別與名稱
 */
function aimRows(env: Env, lens: Lens, known: string[]): Array<{ id: string; name: string }> {
  const found = ((): Array<{ id: string; name: string }> => {
    try {
      return env.evaluator.resultOf(lens).rows.map((r) => ({ id: r.id, name: r.label }))
    } catch {
      return []
    }
  })()
  const rest = known
    .filter((id) => !found.some((r) => r.id === id))
    .map((id) => ({ id, name: rowName(env.book, id) }))
  return [...found, ...rest]
}

/**
 * 記帳單排成一頁：整筆的問題、範本、表頭、多筆時的明細清單、加入明細、這一筆的從與到、歸帳的日期與標籤與分攤、多筆時刪除這一筆、關聯的規則；選從與到、單位時整塊換成挑選那一頁，其餘的挑選與數字鍵盤彈出在整塊上面。
 * @param env 環境
 * @param draft 草稿
 * @returns 一頁的屬性
 */
export function sheetFormBlock(env: Env, draft: SheetDraft): PageView {
  const { book, ledger, say } = env
  const v = sheetView(env, draft)
  const cur = draft.cur
  const line = draft.entry.lines[cur] ?? { amount: 0, unit: ledger.unit }
  const open = draft.open
  const local = localOf(draft.entry.at, env.tz)
  const end = open === 'from' ? ('from' as const) : open === 'to' ? ('to' as const) : undefined
  const units =
    open === 'unit' ? ('unit' as const) : open === 'toUnit' ? ('toUnit' as const) : undefined

  // 選從與到、單位：整塊換成挑選那一頁
  if (end) {
    const items = nodeTree(env, end).map((it) => ({
      ...it,
      on: { press: { index: cur, node: it.key, type: end } },
    }))
    return pickPage(say({ key: end === 'from' ? 'pages.forms.pickFrom' : 'pages.forms.pickTo' }), [
      {
        key: 'search',
        list: searchList(env, items, {
          hint: say({ key: 'pages.forms.searchNodes' }),
          ...(line[end] ? { picked: line[end] } : {}),
        }),
        ui: 'search',
      },
    ])
  }
  if (units) {
    const items = unitItems(env).map((it) => ({
      ...it,
      on: { press: { code: it.key, field: units, index: cur, type: 'unit' as const } },
    }))
    return pickPage(say({ key: 'pages.forms.pickUnit' }), [
      {
        key: 'search',
        list: searchList(env, items, {
          hint: say({ key: 'pages.forms.searchUnits' }),
          ...(line[units] ? { picked: line[units] } : {}),
        }),
        ui: 'search',
      },
    ])
  }

  // 彈出的一層：名稱寫在它的上面一列，對著按了打開它的那一格
  const typed = draft.typing?.field === 'toAmount' ? 'toAmount' : 'amount'
  const typedUnit = (typed === 'toAmount' ? line.toUnit : line.unit) ?? line.unit
  const two = (k: number): string => String(k).padStart(2, '0')
  const pop = ((): PagePop | undefined => {
    const place = (name: string, body: Section[], more: Partial<PagePop> = {}): PagePop => ({
      anchor: open,
      body,
      dismiss: { type: 'back' },
      key: open ?? '',
      name,
      ...more,
    })
    if (open === 'day')
      return place(say({ key: 'widgets.sheet.day' }), [
        calendar(env, draft, local.day, { field: 'at', type: 'day' }),
      ])
    if (open === 'on')
      return place(say({ key: 'widgets.sheet.on' }), [
        calendar(env, draft, line.on, { field: 'on', type: 'day' }),
        {
          actions: [
            action('sameDay', say({ key: 'widgets.sheet.sameDay' }), undefined, {
              index: cur,
              type: 'on',
              value: null,
            }),
          ],
          key: 'sameDay',
          ui: 'buttons',
        },
      ])
    if (open === 'time') {
      const [hh = '00', mm = '00'] = local.time.split(':')
      const column = (name: MessageKey, n: number, at: (k: string) => string, now: string) => ({
        name: say({ key: name }),
        options: Array.from({ length: n }, (_, k) => ({
          key: two(k),
          name: two(k),
          ...(two(k) === now ? { selected: true } : {}),
          on: { press: { type: 'time' as const, value: at(two(k)) } },
        })),
      })
      return place(say({ key: 'widgets.sheet.time' }), [
        {
          columns: [
            column('pages.forms.hour', 24, (k) => `${k}:${mm}`, hh),
            column('pages.forms.minute', 60, (k) => `${hh}:${k}`, mm),
          ],
          joint: ':',
          key: 'clock',
          ui: 'wheels',
        },
      ])
    }
    if (open === 'tags')
      return place(say({ key: 'widgets.sheet.tags' }), [
        {
          key: 'tags',
          tags: {
            ...tagPicker(env, line.tags ?? [], { query: draft.query ?? '' }),
            on: { change: { index: cur, type: 'tags' }, query: { type: 'query' } },
          },
          ui: 'tags',
        },
      ])

    // 關聯的規則：每一條規則一列，選取現在關聯的那一條；下面一顆不關聯
    if (open === 'rule')
      return place(say({ key: 'pages.forms.stampRule' }), [
        {
          key: 'rules',
          list: searchList(
            env,
            ledger.rules.map((r) => ({
              key: r.id,
              ...ruleFace(book, r),
              name: r.name,
              note:
                cycleText(env, r.phases.at(-1)?.rrule) ??
                say({
                  key: r.phases.some((p) => p.rrule)
                    ? 'pages.forms.paused'
                    : 'pages.forms.template',
                }),
              on: { press: { type: 'stamp', value: r.id } },
            })),
            {
              hint: say({ key: 'pages.forms.searchRules' }),
              ...(draft.entry.rule ? { picked: draft.entry.rule } : {}),
            },
          ),
          ui: 'search',
        },
        {
          actions: [
            action('unstamp', say({ key: 'pages.forms.unstamp' }), undefined, {
              type: 'stamp',
              value: null,
            }),
          ],
          key: 'unstamp',
          ui: 'buttons',
        },
      ])

    // 分攤：幾個月是 1 到 120 的滑桿、第一期的年與月，按了換成那幾期
    if (open === 'spread') {
      const n = draft.plan?.n ?? 12
      const first = draft.plan?.first ?? (line.on ?? local.day).slice(0, 7)
      const [fy = '', fm = ''] = first.split('-')
      const years = Array.from({ length: 7 }, (_, k) =>
        String(Number(local.day.slice(0, 4)) - 3 + k),
      )
      return place(say({ key: 'pages.forms.spread' }), [
        {
          key: 'spreadN',
          labels: [1, 60, 120],
          max: 120,
          min: 1,
          name: say({ key: 'pages.forms.months' }),
          on: { change: { field: 'n', type: 'plan' } },
          step: 1,
          ticks: 12,
          ui: 'slider',
          value: n,
        },
        {
          columns: [
            {
              name: say({ key: 'pages.forms.firstYear' }),
              options: years.map((y) =>
                withKey(
                  option(y, y, y === fy, { field: 'first', type: 'plan', value: `${y}-${fm}` }),
                ),
              ),
            },
            {
              name: say({ key: 'pages.forms.month' }),
              options: Array.from({ length: 12 }, (_, k) =>
                withKey(
                  option(two(k + 1), two(k + 1), two(k + 1) === fm, {
                    field: 'first',
                    type: 'plan',
                    value: `${fy}-${two(k + 1)}`,
                  }),
                ),
              ),
            },
          ],
          joint: '/',
          key: 'spreadFirst',
          name: say({ key: 'pages.forms.firstPeriod' }),
          ui: 'wheels',
        },
        {
          actions: [
            action(
              'spread',
              say({
                key: 'pages.forms.spreadGo',
                params: { month: Number(fm), n, year: Number(fy) },
              }),
              'ph:calendar-dots',
              { first, index: cur, n, type: 'spread' },
              { kind: 'primary' },
            ),
          ],
          key: 'spreadGo',
          ui: 'buttons',
        },
      ])
    }

    // 數字鍵盤：上面一列是單位，按了開選單位；點外面時把算式算完
    if (open === 'keypad')
      return {
        ...place(
          say({
            key: line.toUnit
              ? typed === 'toAmount'
                ? 'pages.sheet.inAmount'
                : 'pages.sheet.outAmount'
              : 'pages.sheet.amount',
          }),
          [
            {
              key: 'unitRow',
              rows: [
                press(
                  'unitRow',
                  say({
                    key:
                      typed === 'toAmount'
                        ? 'pages.forms.inUnit'
                        : line.toUnit
                          ? 'pages.forms.outUnit'
                          : 'pages.forms.unitName',
                  }),
                  typedUnit,
                  typed === 'toAmount' ? 'toUnit' : 'unit',
                ),
              ],
              ui: 'card',
            },
            {
              key: 'keypad',
              pad: padOf(env, draft.typing?.text ?? '', {
                decimals: book.decimalsOf(typedUnit) ?? 0,
                unit: typedUnit,
              }),
              ui: 'keypad',
            },
          ],
        ),
        align: 'end',
        anchor: typed,
        bare: true,
        dismiss: { type: 'commit' },
      }
    return undefined
  })()

  // 表身：歸帳的日期只影響來去的理由那一端，兩端都是帳戶時不放；分成幾期的寫合併
  const many = draft.entry.lines.length > 1
  const cells = dateCells(env, v)
  const cell = (key: string): { value: string; press: AppEvent; problem?: string } => {
    const c = cells.find((x) => x.key === key)
    return {
      press: c?.on.press ?? { type: 'open', what: key },
      value: c?.value ?? '',
      ...(c?.problem ? { problem: c.problem } : {}),
    }
  }
  const group = v.form.find((x) => x.ui === 'button' && x.key === 'merge')
  const bothHeld =
    line.from !== undefined &&
    line.to !== undefined &&
    book.isHeld(line.from) &&
    book.isHeld(line.to)
  const on = cell('on')
  const more: Section[] = [
    ...(bothHeld
      ? []
      : [
          press(
            'on',
            say({ key: 'widgets.sheet.on' }),
            on.value,
            on.press,
            on.problem ? { problem: on.problem } : {},
          ),
        ]),
    press('tags', say({ key: 'widgets.sheet.tags' }), cell('tags').value, cell('tags').press),
    group && group.ui === 'button'
      ? press(
          'merge',
          say({ key: 'pages.sheet.merge' }),
          say({ key: 'pages.forms.periodsOf', params: { n: group.count ?? 0 } }),
          group.on.press,
        )
      : press('spread', say({ key: 'pages.forms.spread' }), say({ key: 'pages.forms.noSpread' }), {
          type: 'open',
          what: 'spread',
        }),
  ]

  // 範本：新增的交易最上面一排是每一條沒有週期的規則，徽章的圖示與色系照範本的樣子
  const fresh = draft.entry.id === undefined && draft.day === undefined
  const templates = fresh
    ? ledger.rules
        .filter((r) => !r.phases.some((p) => p.rrule))
        .map((r) => {
          const f = ruleFace(book, r)
          return {
            hue: f.hue,
            key: r.id,
            name: r.name,
            ...(f.badge.main ? { icon: f.badge.main } : {}),
            on: { press: { id: r.id, type: 'template' as const } },
          }
        })
    : []
  const problems = problemLines(v)
  const rule = ledger.rules.find((r) => r.id === draft.entry.rule)
  return {
    actions: [
      ...v.actions
        .filter((a) => a.key !== 'save')
        .map((a) =>
          action(a.key ?? '', a.title ?? a.label ?? '', a.icon, a.on.press ?? { type: 'close' }, {
            iconOnly: true,
            ...(a.kind ? { kind: a.kind } : {}),
          }),
        ),
      saveAction(env),
    ],
    body: [
      ...(problems.length ? [{ key: 'problems', lines: problems, ui: 'problems' as const }] : []),
      ...(templates.length ? [{ items: templates, key: 'templates', ui: 'chips' as const }] : []),
      {
        head: { ...entryHead(env, v), suggest: noteSuggestions(env, draft.entry) },
        key: 'head',
        pin: true,
        ui: 'entry-head',
      },
      ...(many
        ? [{ card: true, key: 'lines', rows: linesList(env, v).rows, ui: 'list' as const }]
        : []),
      {
        actions: [action('add', say({ key: 'pages.forms.line' }), 'ph:plus', { type: 'add' })],
        key: 'add',
        ui: 'buttons',
      },
      ...(many
        ? [
            {
              key: 'lineHead',
              name: say({ key: 'pages.forms.nth', params: { n: cur + 1 } }),
              ui: 'heading' as const,
            },
          ]
        : []),
      { key: 'ends', rows: endRows(env, v), ui: 'end-rows' },
      { key: 'more', rows: more, ui: 'card' },
      ...(many
        ? [
            {
              actions: [
                action(
                  'remove',
                  say({ key: 'pages.forms.line' }),
                  'ph:trash',
                  { index: cur, type: 'remove' },
                  {
                    kind: 'danger',
                  },
                ),
              ],
              key: 'remove',
              ui: 'buttons' as const,
            },
          ]
        : []),
      ...(ledger.rules.length
        ? [
            {
              key: 'whole',
              rows: [
                press(
                  'rule',
                  say({ key: 'pages.forms.stampRule' }),
                  rule?.name ?? say({ key: 'pages.forms.none' }),
                  {
                    type: 'open',
                    what: 'rule',
                  },
                ),
              ],
              ui: 'card' as const,
            },
          ]
        : []),
    ],
    key: 'sheet',
    lead: 'close',
    name: v.title,
    ...(v.done ? { done: true } : {}),
    ...(pop ? { pop } : {}),
  }
}

/**
 * 記帳單的事件：月曆選的日子、打的時間、範本與標籤的關鍵字換成記帳單的事件，其餘原樣交給記帳單；有參數的範本交出套用的動作。
 * @param draft 草稿
 * @param e 事件
 * @param env 環境
 * @returns 新的草稿與動作
 */
export function sheetFormEvent(draft: SheetDraft, e: AppEvent, env: Env): FormResult<SheetDraft> {
  const local = localOf(draft.entry.at, env.tz)
  switch (e.type) {
    case 'month':
      return { draft: { ...draft, month: e.value } }
    case 'query':
      return { draft: { ...draft, query: e.value } }
    case 'back':
      return { draft: { ...draft, open: undefined } }

    // 範本：沒有參數時照核心的範本填好這一筆、帶範本的戳記；有參數時交出套用的動作
    case 'template': {
      const rule = env.ledger.rules.find((r) => r.id === e.id)
      const ph = rule?.phases.at(-1)
      if (!rule || !ph) return { draft }
      if ((ph.vars ?? []).length)
        return { action: { day: local.day, rule: rule.id, type: 'apply' }, draft }
      const lines = templateLines(env.book, ph, {
        dayNumber: dayNumber(local.day),
        days: 1,
        known: linesFacts(env.book),
        params: {},
      })
      return {
        draft: templateSheetDraft(env, { lines, note: ph.note ?? rule.name, rule: rule.id }),
      }
    }
    case 'day':
      return e.field === 'at'
        ? sheetDraftEvent(
            { ...draft, month: undefined, open: undefined },
            { type: 'at', value: instantOf(e.value ?? local.day, local.time, env.tz) },
            env,
          )
        : sheetDraftEvent(
            { ...draft, month: undefined },
            { index: draft.cur, type: 'on', value: e.value },
            env,
          )
    case 'time':
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(e.value)
        ? sheetDraftEvent(draft, { type: 'at', value: instantOf(local.day, e.value, env.tz) }, env)
        : { draft }
    case 'tags':
      return sheetDraftEvent({ ...draft, query: undefined }, e, env)
    default:
      return sheetDraftEvent(draft, e, env)
  }
}

/**
 * 科目的表單：整筆的問題、這個科目現在的樣子、名稱、上層、帳戶或分類、帳戶的計入比例、徽章、進階；選填的沒有填寫時沿用上層，那一格寫上層現在的值；選上層、單位、併入與徽章時整塊換成挑選那一頁。
 * @param env 環境
 * @param draft 草稿
 * @param icons 挑圖示時的每一個分類
 * @returns 一頁的屬性
 */
export function nodeFormBlock(env: Env, draft: NodeDraft, icons: IconSetGroup[] = []): PageView {
  const { book, say } = env
  const b = draft.body
  const up = b.up ? book.nodes.get(b.up) : undefined
  const at = placed(env, draft.problems, (p) => {
    const q = locatedOf(p).problem.key
    if (locatedOf(p).at?.key === 'problems.atBadge') return 'badge'
    if (q === 'problems.upMissing' || q === 'problems.upLoops') return 'up'
    if (q === 'problems.worthRange') return 'worth'
    if (q === 'problems.defaultUnitMissing') return 'unit'
    if (q === 'problems.noteText') return 'note'
    if (q === 'problems.nameText' || missingOf(p) === 'name') return 'name'
    return 'whole'
  })
  const upWorth = up ? book.ratioOf(up.id) : undefined
  const upUnit = up ? book.unitOf(up.id) : undefined
  const upBadge = up ? book.badgeOf(up.id) : undefined
  const badge = b.badge ?? upBadge
  const name = b.name || say({ key: 'pages.forms.newName' })
  const node = (id: string, event: AppEvent): ListRowProps => ({
    key: id,
    ...faceOf(book, id),
    name: nameOf(book, id),
    note: pathOf(env.book, id) || env.say({ key: 'pages.top' }),
    on: { press: event },
  })

  // 挑選那一頁：上層是自己以外、不在自己底下的科目；併入是自己以外的每一個科目
  if (draft.open === 'up') {
    const under = (id: string | null): string[] =>
      book
        .kidsOf(id)
        .filter((n) => !n.hidden && n.id !== b.id)
        .flatMap((n) => [n.id, ...under(n.id)])
    return pickPage(say({ key: 'pages.forms.node.pickUp' }), [
      {
        key: 'search',
        list: searchList(
          env,
          under(null).map((id) => node(id, { field: 'up', type: 'set', value: id })),
          {
            hint: say({ key: 'pages.forms.searchNodes' }),
            ...(b.up ? { picked: b.up } : {}),
          },
        ),
        ui: 'search',
      },
    ])
  }
  if (draft.open === 'unit')
    return pickPage(say({ key: 'pages.forms.pickUnit' }), [
      {
        key: 'search',
        list: searchList(
          env,
          unitItems(env).map((it) => ({
            ...it,
            on: { press: { field: 'unit', type: 'set', value: it.key } },
          })),
          { hint: say({ key: 'pages.forms.searchUnits' }), ...(b.unit ? { picked: b.unit } : {}) },
        ),
        ui: 'search',
      },
    ])
  if (draft.open === 'merge') {
    const all = (id: string | null): string[] =>
      book
        .kidsOf(id)
        .filter((n) => !n.hidden)
        .flatMap((n) => [n.id, ...all(n.id)])
    return pickPage(say({ key: 'pages.forms.node.pickMerge' }), [
      {
        key: 'search',
        list: searchList(
          env,
          all(null)
            .filter((id) => id !== b.id)
            .map((id) => node(id, { to: id, type: 'merge' })),
          { hint: say({ key: 'pages.forms.searchNodes' }) },
        ),
        ui: 'search',
      },
    ])
  }
  if (draft.open === 'icon') return iconPage(env, icons, badge)
  if (draft.open === 'badge')
    return badgePage(env, b.badge, { inherited: upBadge, name, problem: at.of('badge') })

  // 帳戶或分類：上層是帳戶時底下的也都是帳戶，分類停用；帳戶的計入比例是一條滑桿
  const held = b.worth !== undefined || upWorth !== undefined
  const kind = choice(
    'kind',
    say({ key: 'pages.forms.node.kind' }),
    [
      held
        ? { key: 'held', name: say({ key: 'pages.forms.node.held' }), selected: true }
        : option('held', say({ key: 'pages.forms.node.held' }), false, {
            field: 'worth',
            type: 'set',
            value: 1,
          }),
      {
        ...option('reason', say({ key: 'pages.forms.node.reason' }), !held, {
          field: 'worth',
          type: 'inherit',
        }),
        ...(upWorth !== undefined ? { disabled: true } : {}),
      },
    ],
    {
      equal: true,
      note: say({
        key: upWorth !== undefined ? 'pages.forms.node.heldBelow' : 'pages.forms.node.kindNote',
      }),
      ...(at.of('worth') ? { problem: at.of('worth') } : {}),
    },
  )
  const worth: SliderSection = {
    key: 'worth',
    labels: [0, 0.5, 1],
    max: 1,
    min: 0,
    name: say({ key: 'pages.forms.node.worth' }),
    note:
      b.worth === undefined && upWorth !== undefined
        ? say({ key: 'pages.forms.node.worthInherit', params: { worth: upWorth } })
        : say({ key: 'pages.forms.node.worthNote' }),
    on: { change: { field: 'worth', type: 'set' } },
    step: 0.1,
    ui: 'slider',
    value: b.worth ?? upWorth ?? 1,
  }
  const unitText =
    b.unit ??
    (upUnit
      ? say({ key: 'pages.forms.node.unitInherit', params: { unit: upUnit } })
      : say({ key: 'pages.forms.node.inherit' }))
  return {
    actions: formActions(env, draft.existing),
    body: [
      ...(at.rest.length ? [{ key: 'problems', lines: at.rest, ui: 'problems' as const }] : []),
      {
        key: 'face',
        rows: [
          {
            key: 'face',
            ...(badge ? lookOf(badge) : { badge: { name }, hue: 'ink' as const }),
            name: b.name || say({ key: 'pages.forms.noName' }),
            note: up
              ? book
                  .chain(up.id)
                  .reverse()
                  .map((x) => x.name)
                  .join(' / ')
              : say({ key: 'pages.top' }),
            value: say({ key: held ? 'pages.forms.node.held' : 'pages.forms.node.reason' }),
          },
        ],
        ui: 'list',
      },
      input(
        'name',
        say({ key: 'pages.forms.name' }),
        b.name,
        at.of('name') ? { problem: at.of('name') } : {},
      ),
      press(
        'up',
        say({ key: 'pages.forms.node.up' }),
        up?.name ?? say({ key: 'pages.top' }),
        'up',
        {
          ...(up ? { clear: { field: 'up', type: 'set', value: null } } : { faint: true }),
          ...(at.of('up') ? { problem: at.of('up') } : {}),
        },
      ),
      kind,
      ...(held ? [worth] : []),
      ...(held && b.worth !== undefined && upWorth !== undefined
        ? [
            {
              actions: [
                action(
                  'inherit',
                  say({ key: 'pages.forms.node.worthBack', params: { worth: upWorth } }),
                  'ph:arrow-counter-clockwise',
                  { field: 'worth', type: 'inherit' },
                ),
              ],
              key: 'worthBack',
              ui: 'buttons' as const,
            },
          ]
        : []),
      badgeField(env, b.badge, {
        inherited: upBadge,
        name,
        ...(at.of('badge') ? { problem: at.of('badge') } : {}),
      }),

      // 進階：少用的預設的單位、封存、備註與併入
      advanced(
        env,
        'advanced',
        draft,
        [
          press('unit', say({ key: 'pages.forms.node.unit' }), unitText, 'unit', {
            ...(b.unit ? { clear: { field: 'unit', type: 'inherit' } } : { faint: true }),
            ...(at.of('unit') ? { problem: at.of('unit') } : {}),
          }),
          toggle(
            'hidden',
            say({ key: 'pages.forms.node.hidden' }),
            b.hidden,
            { field: 'hidden', type: 'set' },
            say({ key: 'pages.forms.node.hiddenNote' }),
          ),
          input(
            'note',
            say({ key: 'pages.forms.note' }),
            b.note,
            at.of('note') ? { problem: at.of('note') } : {},
          ),
          ...(draft.existing
            ? [
                press(
                  'merge',
                  say({ key: 'pages.forms.node.merge' }),
                  say({ key: 'pages.forms.node.pick' }),
                  'merge',
                  {
                    faint: true,
                    note: say({ key: 'pages.forms.node.mergeNote' }),
                  },
                ),
              ]
            : []),
        ],
        {
          count: [b.unit, b.hidden, b.note].filter(Boolean).length,
          show: Boolean(at.of('unit') || at.of('note')),
        },
      ),
    ],
    key: 'nodeForm',
    lead: 'close',
    name: say({ key: draft.existing ? 'pages.forms.node.edit' : 'pages.forms.node.add' }),
    ...(draft.done ? { done: true } : {}),
  }
}

/**
 * 科目的表單的事件：每一種表單都有的照共用的，選了併入哪一個科目時收起那一頁、交出併入的動作，其餘交給科目的草稿。
 * @param draft 草稿
 * @param e 事件
 * @param env 環境
 * @returns 新的草稿與動作
 */
export function nodeFormEvent(draft: NodeDraft, e: AppEvent, env: Env): FormResult<NodeDraft> {
  const c = common(draft, e)
  if (c) return { draft: c }
  if (e.type === 'merge' && e.to !== undefined && draft.body.id !== undefined)
    return {
      action: { from: draft.body.id, to: e.to, type: 'merge' },
      draft: { ...draft, open: undefined },
    }
  return nodeDraftEvent(draft, e, env)
}

/**
 * 新的規則的草稿：一個由今天起、每個月今天這一號的階段，沒有那一號的月份取月底，一筆空的明細。
 * @param env 環境
 * @returns 草稿
 */
export function addRuleDraft(env: Env): RuleDraft {
  const rrule = cycleRule({
    byday: [],
    bymonth: null,
    freq: 'MONTHLY',
    interval: 1,
    monthday: String(Number(env.today.slice(8))),
    rest: {},
    weekend: 'none',
  })
  return {
    body: {
      name: '',
      phases: [
        {
          lines: [{ amount: 0, unit: env.ledger.unit }],
          since: env.today,
          ...(rrule ? { rrule } : {}),
        },
      ],
    },
    cur: 0,
    problems: [],
  }
}

/**
 * 修改的規則的草稿：整條規則帶進來，記著一開始有幾個階段。
 * @param rule 規則
 * @returns 草稿
 */
export function editRuleDraft(rule: Rule): RuleDraft {
  return {
    body: structuredClone(rule),
    cur: 0,
    existing: true,
    phasesAt: rule.phases.length,
    problems: [],
  }
}

/**
 * 規則的表單的事件：名稱、結束的那一天、階段的週期與起日、明細、數字與算式的鍵盤、參數、標籤、徽章、選與加減階段、儲存與刪除。
 * @param draft 草稿
 * @param e 事件
 * @param env 環境
 * @returns 新的草稿與動作
 */
export function ruleFormEvent(draft: RuleDraft, e: AppEvent, env: Env): FormResult<RuleDraft> {
  // 函式與全部參數的清單按返回時回到鍵盤
  if (e.type === 'back' && (draft.open === 'fn' || draft.open === 'vars') && draft.typing)
    return { draft: { ...draft, open: 'amount' } }
  const c = common(draft, e)
  if (c) return { draft: c }
  const text = (value: unknown): string | undefined =>
    typeof value === 'string' && value.trim() !== '' ? value : undefined

  // 每一種事件
  switch (e.type) {
    case 'set': {
      const body = { ...draft.body }
      if (e.field === 'name') body.name = typeof e.value === 'string' ? e.value : ''
      if (e.field === 'until') body.until = text(e.value)
      if (body.until === undefined) delete body.until
      if (e.field === 'note')
        return {
          draft: withPhase(draft, (ph) => {
            const next = { ...ph, note: text(e.value) }
            if (next.note === undefined) delete next.note
            return next
          }),
        }
      return { draft: { ...draft, body } }
    }
    case 'cycle':
      return {
        draft: withPhase(draft, (ph) => {
          const next = { ...ph, rrule: e.value }
          if (!next.rrule) delete next.rrule
          return next
        }),
      }
    case 'vars': {
      const vars = (e.value ?? '').split(/[、,\s]+/).filter(Boolean)
      return {
        draft: withPhase(draft, (ph) => {
          const next: RulePhase = { ...ph, vars }
          if (!vars.length) delete next.vars
          return next
        }),
      }
    }
    case 'day': {
      const day = e.value ?? env.today
      const d =
        e.field === 'until'
          ? { ...draft, body: { ...draft.body, until: day } }
          : withPhase(draft, (ph) => ({ ...ph, since: day }))
      return { draft: { ...d, month: undefined, open: undefined } }
    }
    case 'line':
      return { draft: { ...draft, cur: e.index } }
    case 'lineName':
      return {
        draft: withLine(draft, (l) => {
          const next = { ...l, name: text(e.value)?.trim() }
          if (next.name === undefined) delete next.name
          return next
        }),
      }
    case 'addLine': {
      const ph = phaseOf(draft)
      return {
        draft: {
          ...withPhase(draft, (p) => ({
            ...p,
            lines: [...p.lines, { amount: 0, unit: p.lines.at(-1)?.unit ?? env.ledger.unit }],
          })),
          cur: ph.lines.length,
        },
      }
    }
    case 'removeLine':
      return {
        draft: {
          ...withPhase(draft, (p) => ({ ...p, lines: p.lines.filter((_, i) => i !== draft.cur) })),
          cur: Math.max(0, draft.cur - 1),
        },
      }
    case 'end':
      return { draft: { ...withLine(draft, (l) => ({ ...l, [e.end]: e.node })), open: undefined } }
    case 'swap':
      return {
        draft: withLine(draft, (l) => {
          const next: RuleLine = { ...l, from: l.to, to: l.from }
          if (next.from === undefined) delete next.from
          if (next.to === undefined) delete next.to
          return next
        }),
      }
    case 'amount':
      return {
        draft: withLine(draft, (l) => ({ ...l, amount: amountFrom(draft, e.value ?? '', env) })),
      }

    // 鍵盤：等於是打完；函式與全部參數打開那一張清單；其餘照算式的編輯
    case 'key': {
      if (e.key === '=') return { draft: commitAmount(draft, env) }
      if (e.key === 'fn' || e.key === 'vars')
        return {
          draft: {
            ...draft,
            open: e.key,
            typing: { cursor: draft.typing?.cursor ?? typedOf(draft).length, text: typedOf(draft) },
          },
        }
      return { draft: typeKey(draft, e.key ?? '') }
    }
    case 'cursor':
      return { draft: { ...draft, typing: { cursor: e.at, text: typedOf(draft) } } }
    case 'token':
      return { draft: { ...typeKey(draft, `token:${e.text}`), open: 'amount' } }
    case 'fn':
      return { draft: { ...typeKey(draft, `fn:${e.name}`), open: 'amount' } }
    case 'commit':
      return { draft: commitAmount(draft, env) }

    // 參數一個一個加與刪：名稱不重複、有字
    case 'addVar': {
      const name = (e.value ?? '').trim()
      const now = phaseOf(draft).vars ?? []
      const d =
        name && !now.includes(name)
          ? withPhase(draft, (ph) => ({ ...ph, vars: [...now, name] }))
          : draft
      return { draft: { ...d, open: undefined } }
    }
    case 'removeVar':
      return {
        draft: withPhase(draft, (ph) => {
          const left = (ph.vars ?? []).filter((v) => v !== e.name)
          const next: RulePhase = { ...ph, vars: left }
          if (!left.length) delete next.vars
          return next
        }),
      }
    case 'unit':
      return { draft: { ...withLine(draft, (l) => ({ ...l, unit: e.code })), open: undefined } }
    case 'tags':
      return {
        draft: {
          ...withLine(draft, (l) => {
            const tags = e.value ?? []
            const next: RuleLine = { ...l, tags }
            if (!tags.length) delete next.tags
            return next
          }),
          query: undefined,
        },
      }
    case 'query':
      return { draft: { ...draft, query: e.value } }
    case 'badge':
      return {
        draft: {
          ...draft,
          body: { ...draft.body, badge: badgeWith(draft.body.badge, e.part, e.value) },
          open: e.part === 'main' ? 'badge' : draft.open,
        },
      }
    case 'inherit': {
      const body = { ...draft.body }
      delete body.badge
      return { draft: { ...draft, body } }
    }
    case 'pickPhase':
      return { draft: { ...draft, cur: 0, ph: e.index } }

    // 新的階段：照最後一個階段再加一個，由今天起，最後一個由今天以後開始時由它的隔天起
    case 'newPhase': {
      const last = draft.body.phases.at(-1)
      if (!last) return { draft }
      const since = last.since < env.today ? env.today : dayText(dayNumber(last.since) + 1)
      return {
        draft: {
          ...draft,
          body: {
            ...draft.body,
            phases: [...draft.body.phases, { ...structuredClone(last), since }],
          },
          cur: 0,
          ph: draft.body.phases.length,
        },
      }
    }

    // 刪除這個階段：只有這一次加的新階段可以刪除
    case 'removePhase': {
      const at = phaseAt(draft)
      if (at < (draft.phasesAt ?? 1)) return { draft }
      return {
        draft: {
          ...draft,
          body: { ...draft.body, phases: draft.body.phases.filter((_, i) => i !== at) },
          cur: 0,
          ph: undefined,
        },
      }
    }
    case 'save':
      return {
        action: {
          body: cleaned(draft.body),
          kind: 'rule',
          write: draft.existing ? 'update' : 'add',
        },
        draft,
      }
    case 'delete':
      return draft.body.id === undefined
        ? { draft }
        : { action: { id: draft.body.id, kind: 'rule', write: 'removeRule' }, draft }
    default:
      return { draft }
  }
}

/**
 * 規則的表單：和記帳單同一個骨架，名稱、修改哪一個階段、表頭、明細、從與到、算式裡的名字與標籤、入帳時要填的參數、徽章；數字可以是算式。
 * @param env 環境
 * @param draft 草稿
 * @param icons 挑圖示時的每一個分類
 * @returns 一頁的屬性
 */
export function ruleFormBlock(env: Env, draft: RuleDraft, icons: IconSetGroup[] = []): PageView {
  const { book, say, today } = env
  const b = draft.body
  const ph = phaseOf(draft)
  const cur = Math.max(0, Math.min(draft.cur, ph.lines.length - 1))
  const line: RuleLine = ph.lines[cur] ?? { amount: 0, unit: env.ledger.unit }
  const open = draft.open
  const many = ph.lines.length > 1
  const vars = ph.vars ?? []
  const named = (id: string): string => nameOf(book, id)
  const inLines = (p: Message): boolean =>
    locatedOf(p).at?.key === 'problems.atPhaseLine' ||
    ['problems.varsText', 'problems.templateNone'].includes(locatedOf(p).problem.key)
  const fieldOf = (p: Message): string => {
    const q = locatedOf(p).problem.key
    if (q === 'problems.nameText' || missingOf(p) === 'name') return 'name'
    if (q === 'problems.rruleParse' || q === 'problems.rruleUnit') return 'cycle'
    if (q === 'problems.untilEarly') return 'until'
    if (q === 'problems.phasesOrder') return 'since'
    return inLines(p) ? 'lines' : 'whole'
  }
  const at = placed(env, draft.problems, fieldOf)

  // 選科目與單位時整塊換成挑選那一頁
  const end = open === 'from' ? 'from' : open === 'to' ? 'to' : undefined
  if (end)
    return pickPage(say({ key: end === 'from' ? 'pages.forms.pickFrom' : 'pages.forms.pickTo' }), [
      {
        key: 'search',
        list: searchList(
          env,
          nodeTree(env, end).map((it) => ({
            ...it,
            on: { press: { end, node: it.key, type: 'end' as const } },
          })),
          {
            hint: say({ key: 'pages.forms.searchNodes' }),
            ...(line[end] ? { picked: line[end] } : {}),
          },
        ),
        ui: 'search',
      },
    ])
  if (open === 'unit')
    return pickPage(say({ key: 'pages.forms.pickUnit' }), [
      {
        key: 'search',
        list: searchList(
          env,
          unitItems(env).map((it) => ({
            ...it,
            on: { press: { code: it.key, type: 'unit' as const } },
          })),
          { hint: say({ key: 'pages.forms.searchUnits' }), picked: line.unit },
        ),
        ui: 'search',
      },
    ])
  if (open === 'icon') return iconPage(env, icons, b.badge)
  if (open === 'badge')
    return badgePage(env, b.badge, { name: b.name || say({ key: 'pages.forms.newName' }) })

  // 從與到：選了科目的那一端下面一行是數字或算式與幣別，兩端同一個幣別
  const amountShown =
    typeof line.amount === 'number'
      ? moneyText(env, line.amount, book.decimalsOf(line.unit) ?? 0)
      : formulaText(line.amount)
  const ends = (['from', 'to'] as const).map((k) => {
    const id = line[k]
    const side = say({ key: k === 'from' ? 'pages.sheet.from' : 'pages.sheet.to' })
    const [top, main] =
      id === undefined
        ? [null, say({ key: k === 'from' ? 'pages.forms.chooseFrom' : 'pages.forms.chooseTo' })]
        : pathLines(book, id)
    return {
      key: k,
      main,
      side,
      top: top ? dotted(env, [side, top]) : side,
      ...(id === undefined ? { empty: true } : faceOf(book, id)),
      ...(id === undefined
        ? {}
        : {
            amount: {
              field: 'amount',
              text: amountShown,
              ...(typeof line.amount === 'number'
                ? {}
                : { parts: formulaParts(env, line.amount, { nodeName: named, vars }) }),
              on: { press: { type: 'open' as const, what: 'amount' } },
            },
            unit: {
              field: 'unit',
              name: line.unit,
              on: { press: { type: 'open' as const, what: 'unit' } },
            },
          }),
      on: { press: { type: 'open' as const, what: k } },
    }
  })

  // 表頭：寫了數字的明細照單位的合計，有算式的寫在下面一句；都是算式時大字寫第一筆的算式
  const nums = ph.lines.filter((l) => typeof l.amount === 'number')
  const unit0 = (nums[0] ?? ph.lines[0])?.unit ?? env.ledger.unit
  const sum = sumOf(
    nums.filter((l) => l.unit === unit0).map((l) => (typeof l.amount === 'number' ? l.amount : 0)),
  )
  const formulas = ph.lines.length - nums.length
  const later = say(
    vars.length
      ? { key: 'pages.forms.rule.afterVars', params: { names: vars } }
      : { key: 'pages.forms.rule.eachPeriod' },
  )
  const head = {
    name: many
      ? say({ key: 'pages.forms.rule.everyOf', params: { n: ph.lines.length } })
      : say({ key: 'pages.forms.rule.every' }),
    note: {
      hint: b.name || say({ key: 'pages.forms.rule.name' }),
      name: say({ key: 'pages.forms.rule.note' }),
      on: { change: { field: 'note', type: 'set' as const } },
      value: ph.note ?? '',
    },
    ...(formulas && nums.length
      ? { sub: say({ key: 'pages.forms.rule.someFormulas', params: { n: formulas, rest: later } }) }
      : !nums.length
        ? { sub: later }
        : {}),
    total: nums.length
      ? { decimals: book.decimalsOf(unit0) ?? 0, unit: unit0, value: sum }
      : { parts: formulaParts(env, String(ph.lines[0]?.amount ?? ''), { nodeName: named, vars }) },
    when: [
      {
        icon: 'ph:repeat' as const,
        key: 'cycle',
        name: cyclePicker(env, ph.rrule).text,
        on: { press: { type: 'open' as const, what: 'cycle' } },
      },
      {
        icon: 'ph:calendar-blank' as const,
        key: 'since',
        name: say({ key: 'pages.forms.rule.since', params: { day: fullDay(ph.since) } }),
        on: { press: { type: 'open' as const, what: 'since' } },
      },
      {
        icon: 'ph:calendar-x' as const,
        key: 'until',
        name: b.until
          ? say({ key: 'pages.forms.rule.until', params: { day: fullDay(b.until) } })
          : say({ key: 'pages.forms.rule.noEnd' }),
        on: { press: { type: 'open' as const, what: 'until' } },
      },
    ],
  }

  // 打數字或算式：試算的一句；全部參數是參數、這一期的天數與前面取了名字的明細
  const typed = typedOf({ ...draft, cur })
  const used = vars.filter((v) => typed.split(/[^\p{L}\p{N}_]+/u).includes(v))
  const trial = ((): string | undefined => {
    if (!typed) return undefined
    const v = valueOf(typed)
    if (v !== undefined)
      return say({
        key: 'pages.forms.rule.trial',
        params: { amount: moneyText(env, v, book.decimalsOf(line.unit) ?? 0) },
      })
    return say(
      used.length
        ? { key: 'pages.forms.rule.afterVars', params: { names: used } }
        : { key: 'pages.forms.rule.eachPeriod' },
    )
  })()
  const tokens: ListRowProps[] = [
    ...vars.map((v) => ({
      hue: 'sky' as const,
      icon: 'ph:brackets-curly' as const,
      key: v,
      name: v,
      note: say({ key: 'pages.forms.rule.varNote' }),
      on: { press: { text: v, type: 'token' as const } },
    })),
    {
      icon: 'ph:calendar',
      key: 'days',
      name: say({ key: 'pages.forms.rule.days' }),
      note: say({ key: 'pages.forms.rule.eachPeriod' }),
      on: { press: { text: 'days', type: 'token' } },
    },
    ...ph.lines.slice(0, cur).flatMap((l) =>
      l.name
        ? [
            {
              icon: 'ph:list-numbers' as const,
              key: l.name,
              name: l.name,
              note: say({ key: 'pages.forms.rule.lineNote' }),
              on: { press: { text: l.name, type: 'token' as const } },
            },
          ]
        : [],
    ),
  ]

  // 彈出的一層：週期、起日與結束的那一天、標籤、數字或算式、函式與全部參數、新增參數、算式裡的名字
  const pops: Record<string, [MessageKey, Section[]]> = {
    amount: [
      'pages.forms.rule.amount',
      [
        {
          key: 'unitRow',
          rows: [press('unitRow', say({ key: 'pages.forms.unitName' }), line.unit, 'unit')],
          ui: 'card',
        },
        {
          key: 'keypad',
          pad: padOf(env, typed, {
            cursor: draft.typing?.cursor ?? typed.length,
            formula: true,
            nodeName: named,
            vars,
            ...(trial ? { trial } : {}),
          }),
          ui: 'keypad',
        },
      ],
    ],
    cycle: [
      'pages.forms.rule.cycle',
      [
        {
          cycle: cyclePicker(env, ph.rrule),
          key: 'cycle',
          ui: 'cycle',
          ...(at.of('cycle') ? { problem: at.of('cycle') } : {}),
        },
      ],
    ],
    fn: [
      'pages.forms.pickFn',
      [
        {
          key: 'fns',
          list: searchList(env, fnItems(env), { hint: say({ key: 'pages.forms.searchFns' }) }),
          ui: 'search',
        },
      ],
    ],
    lineName: [
      'pages.forms.rule.lineName',
      [
        input('lineName', say({ key: 'pages.forms.rule.lineName' }), line.name, {
          event: { type: 'lineName' },
          hideName: true,
          hint: say({ key: 'pages.forms.rule.lineNameHint' }),
          note: say({ key: 'pages.forms.rule.lineNameNote' }),
        }),
      ],
    ],
    newVar: [
      'pages.forms.rule.newVar',
      [
        input('newVar', say({ key: 'pages.forms.rule.varName' }), '', {
          commit: true,
          event: { type: 'addVar' },
          hint: say({ key: 'pages.forms.rule.varHint' }),
        }),
      ],
    ],
    since: [
      'pages.forms.rule.sinceName',
      [calendar(env, draft, ph.since, { field: 'since', type: 'day' })],
    ],
    tags: [
      'widgets.sheet.tags',
      [
        {
          key: 'tags',
          tags: {
            ...tagPicker(env, line.tags ?? [], { query: draft.query ?? '' }),
            on: { change: { type: 'tags' }, query: { type: 'query' } },
          },
          ui: 'tags',
        },
      ],
    ],
    until: [
      'pages.forms.rule.untilName',
      [
        calendar(env, draft, b.until, { field: 'until', type: 'day' }),
        {
          actions: [
            action('noEnd', say({ key: 'pages.forms.rule.noEnd' }), undefined, {
              field: 'until',
              type: 'set',
              value: null,
            }),
          ],
          key: 'noEnd',
          ui: 'buttons',
        },
      ],
    ],
    vars: [
      'pages.forms.rule.allVars',
      [
        {
          key: 'allVars',
          list: searchList(env, tokens, { hint: say({ key: 'pages.forms.searchVars' }) }),
          ui: 'search',
        },
      ],
    ],
  }
  const popOf = open === undefined ? undefined : pops[open]
  const pop: PagePop | undefined = popOf && {
    anchor: open === 'fn' || open === 'vars' ? 'amount' : open,
    body: popOf[1],
    dismiss: open === 'amount' ? { type: 'commit' } : { type: 'back' },
    key: open ?? '',
    name: say({ key: popOf[0] }),
  }

  // 一筆範本的明細畫成一列：名稱是來去的理由那一端，說明是從哪裡到哪裡、名字與標籤
  const lineRow = (l: RuleLine, i: number): ListRowProps => {
    const ready = l.from !== undefined && l.to !== undefined
    const reason = ready ? reasonOf(book, { from: l.from, to: l.to, unit: l.unit }) : undefined
    const pair =
      l.from !== undefined && l.to !== undefined
        ? say({ key: 'widgets.pair', params: { from: named(l.from), to: named(l.to) } })
        : undefined
    const note = dotted(env, [
      pair,
      l.name ? say({ key: 'pages.forms.rule.named', params: { name: l.name } }) : undefined,
      ...(l.tags ?? []).map((tag) => say({ key: 'widgets.tag', params: { tag } })),
    ])
    const tail =
      ready && l.from !== undefined && l.to !== undefined
        ? templateAmount(env, { ...l, from: l.from, to: l.to })
        : {
            value:
              typeof l.amount === 'number'
                ? String(l.amount)
                : say({ key: 'pages.forms.rule.formula' }),
          }
    return {
      key: String(i),
      ...(ready && (reason ?? l.to)
        ? faceOf(book, reason ?? l.to ?? '')
        : { badge: { name: '?' }, hue: 'ink' }),
      name: !ready ? say({ key: 'pages.sheet.noNodes' }) : reason ? named(reason) : (pair ?? ''),
      ...(note ? { note } : {}),
      ...tail,
      ...(i === cur ? { selected: true } : {}),
      on: { press: { index: i, type: 'line' } },
    }
  }
  const isNew = phaseAt(draft) >= (draft.phasesAt ?? b.phases.length)
  return {
    actions: formActions(env, draft.existing),
    body: [
      ...(at.rest.length ? [{ key: 'problems', lines: at.rest, ui: 'problems' as const }] : []),
      input(
        'name',
        say({ key: 'pages.forms.name' }),
        b.name,
        at.of('name') ? { problem: at.of('name') } : {},
      ),

      // 修改哪一個階段：既有的規則每一個階段一個選項，這一次加的新階段可以刪除
      ...(draft.existing || b.phases.length > 1
        ? [
            choice(
              'phase',
              say({ key: 'pages.forms.rule.phase' }),
              b.phases.map((p, i) =>
                option(
                  `p${i}`,
                  say({
                    key: p.rrule ? 'pages.forms.rule.phaseSince' : 'pages.forms.rule.phasePaused',
                    params: { day: shortDay(p.since, today) },
                  }),
                  i === phaseAt(draft),
                  { index: i, type: 'pickPhase' },
                ),
              ),
              {
                note: say({
                  key: isNew ? 'pages.forms.rule.phaseNew' : 'pages.forms.rule.phaseNote',
                }),
              },
            ),
            {
              actions: [
                action('newPhase', say({ key: 'pages.forms.rule.newPhase' }), 'ph:plus', {
                  type: 'newPhase',
                }),
                ...(isNew
                  ? [
                      action(
                        'removePhase',
                        say({ key: 'pages.forms.rule.removePhase' }),
                        'ph:trash',
                        { type: 'removePhase' },
                        {
                          iconOnly: true,
                          kind: 'danger',
                        },
                      ),
                    ]
                  : []),
              ],
              key: 'phaseActions',
              ui: 'buttons' as const,
            },
          ]
        : []),
      { head, key: 'head', pin: true, ui: 'entry-head' },
      ...(at.of('since') || at.of('until')
        ? [
            {
              key: 'dayProblems',
              lines: [at.of('since'), at.of('until')].filter((x) => x !== undefined),
              ui: 'problems' as const,
            },
          ]
        : []),
      ...(many
        ? [{ card: true, key: 'lines', rows: ph.lines.map(lineRow), ui: 'list' as const }]
        : []),
      {
        actions: [
          action('addLine', say({ key: 'pages.forms.line' }), 'ph:plus', { type: 'addLine' }),
        ],
        key: 'add',
        ui: 'buttons',
      },
      ...(many
        ? [
            {
              key: 'lineHead',
              name: say({ key: 'pages.forms.nth', params: { n: cur + 1 } }),
              ui: 'heading' as const,
            },
          ]
        : []),
      ...(at.of('lines')
        ? [
            {
              key: 'lineProblems',
              lines: draft.problems.filter(inLines).map((p) => say(p)),
              ui: 'problems' as const,
            },
          ]
        : []),
      { key: 'ends', rows: ends, ui: 'end-rows' },
      {
        key: 'more',
        rows: [
          press(
            'lineName',
            say({ key: 'pages.forms.rule.lineName' }),
            line.name ?? say({ key: 'pages.forms.none' }),
            'lineName',
          ),
          press(
            'tags',
            say({ key: 'widgets.sheet.tags' }),
            (line.tags ?? [])
              .map((tag) => say({ key: 'widgets.tag', params: { tag } }))
              .join(' ') || say({ key: 'pages.forms.none' }),
            'tags',
          ),
        ],
        ui: 'card',
      },
      ...(many
        ? [
            {
              actions: [
                action(
                  'removeLine',
                  say({ key: 'pages.forms.line' }),
                  'ph:trash',
                  { type: 'removeLine' },
                  { kind: 'danger' },
                ),
              ],
              key: 'remove',
              ui: 'buttons' as const,
            },
          ]
        : []),

      // 入帳時要填的參數：一個一列，右邊一顆危險的刪除；下面一顆加入參數
      {
        key: 'varsHead',
        name: say({ key: 'pages.forms.rule.varsHead' }),
        quiet: true,
        ui: 'heading',
      },
      ...(vars.length
        ? [
            {
              card: true,
              key: 'vars',
              rows: vars.map((v) => ({
                act: {
                  iconOnly: true,
                  icon: 'ph:trash' as const,
                  kind: 'danger' as const,
                  name: say({ key: 'pages.forms.rule.dropVar', params: { name: v } }),
                  on: { press: { name: v, type: 'removeVar' as const } },
                },
                hue: 'sky' as const,
                icon: 'ph:brackets-curly' as const,
                key: v,
                name: v,
              })),
              ui: 'list' as const,
            },
          ]
        : []),
      {
        actions: [
          action('addVar', say({ key: 'pages.forms.rule.var' }), 'ph:plus', {
            type: 'open',
            what: 'newVar',
          }),
        ],
        key: 'newVar',
        ui: 'buttons',
      },
      badgeField(env, b.badge, { name: b.name || say({ key: 'pages.forms.newName' }) }),
    ],
    key: 'ruleForm',
    lead: 'close',
    name: say({ key: draft.existing ? 'pages.forms.rule.edit' : 'pages.forms.rule.add' }),
    ...(draft.done ? { done: true } : {}),
    ...(pop ? { pop } : {}),
  }
}

/**
 * 新的鏡頭的草稿：每個月支出的合計，看分類那一邊。
 * @param env 環境
 * @returns 草稿
 */
export function addLensDraft(env: Env): LensDraft {
  return {
    body: {
      by: ['month'],
      in: env.ledger.unit,
      name: '',
      take: 'sum(amount)',
      where: { held: false, kinds: ['outflow'] },
    },
    problems: [],
  }
}

/**
 * 修改的鏡頭的草稿：整個鏡頭帶進來。
 * @param lens 鏡頭
 * @returns 草稿
 */
export function editLensDraft(lens: Lens): LensDraft {
  return { body: structuredClone(lens), existing: true, problems: [] }
}

/**
 * 鏡頭的表單的事件：用途、來源、期間、判定與算什麼照表單上的選項，種類可以複選，帳戶或分類、底下的科目與標籤、單位、分段與分組、算式與目標值的鍵盤、徽章、儲存與刪除。
 * @param draft 草稿
 * @param e 事件
 * @returns 新的草稿與動作
 */
export function lensFormEvent(draft: LensDraft, e: AppEvent): FormResult<LensDraft> {
  // 函式與全部名稱的清單按返回時回到鍵盤
  if (e.type === 'back' && (draft.open === 'fn' || draft.open === 'vars'))
    return { draft: { ...draft, open: 'take' } }

  // 打開一列的目標值：記下是哪一列，鍵盤從那一列現在的目標開始
  if (e.type === 'open' && e.what === 'aimRow')
    return { draft: { ...draft, open: e.what, row: e.row, typing: undefined } }
  const c = common(draft, e)
  if (c) return { draft: c }
  const b = draft.body
  const where: Where = b.where ?? {}

  // 改篩選的一個條件：空的清單與沒有值的條件移除，都沒有條件時沒有篩選
  const setWhere = (next: Where): LensDraft => {
    const w: Where = { ...next }
    if (w.kinds !== undefined && !w.kinds.length) delete w.kinds
    if (w.under !== undefined && !w.under.length) delete w.under
    if (w.tags !== undefined && !w.tags.length) delete w.tags
    if (w.held === undefined) delete w.held
    const body: Draft<Lens> = { ...b, where: w }
    if (!Object.keys(w).length) delete body.where
    return { ...draft, body }
  }
  const toggled = <T>(list: T[] | undefined, x: T): T[] =>
    (list ?? []).includes(x) ? (list ?? []).filter((y) => y !== x) : [...(list ?? []), x]
  const takeText = draft.typing?.text ?? (typeof b.take === 'string' ? b.take : '')
  const takeCursor = draft.typing?.cursor ?? takeText.length
  const aimText = draft.typing?.text ?? (typeof b.aim === 'number' ? String(b.aim) : '')
  const rowText = rowTextOf(b.aim, draft.row, draft.typing?.text)

  // 換分段與分組的鍵：其餘的鍵原樣留著，一個鍵都沒有時不分段也不分組
  const current = byOf(b.by)
  const setBy = (cut: ByKey | undefined, group: ByKey | undefined): Draft<Lens> => {
    const keys = [
      ...(group === undefined ? [] : [group]),
      ...current.rest,
      ...(cut === undefined ? [] : [cut]),
    ]
    const body: Draft<Lens> = { ...b, by: keys }
    if (!keys.length) delete body.by
    return body
  }

  // 打完：算式存進算什麼，目標值存成數字，一列的目標值存成比例
  const commitTake = (): LensDraft => ({
    ...draft,
    body: draft.typing ? { ...b, take: draft.typing.text } : b,
    open: undefined,
    typing: undefined,
  })
  const commitAim = (): LensDraft => {
    const text = draft.typing?.text
    const body = { ...b, aim: text === undefined ? b.aim : typedValue(text) }
    if (body.aim === undefined) delete body.aim
    return { ...draft, body, open: undefined, typing: undefined }
  }
  const commitRow = (): LensDraft => {
    const { row, typing } = draft
    const percent = typing === undefined ? undefined : typedValue(typing.text)
    const filled = typing !== undefined && typing.text.trim() !== ''
    const fits = percent !== undefined && percent >= 0 && percent <= 100
    const body =
      typing === undefined || row === undefined || (filled && !fits)
        ? b
        : setRowAim(b, row, percent)
    return { ...draft, body, open: undefined, row: undefined, typing: undefined }
  }

  // 每一種事件
  switch (e.type) {
    case 'set':
      return { draft: { ...draft, body: setLens(b, e.field, e.value) } }
    case 'aim': {
      const body = { ...b, aim: numberOf(e.value ?? '') }
      if (body.aim === undefined) delete body.aim
      return { draft: { ...draft, body } }
    }
    case 'kind': {
      const kind = KINDS.find((k) => k === e.value)
      return kind ? { draft: setWhere({ ...where, kinds: toggled(where.kinds, kind) }) } : { draft }
    }
    case 'held':
      return { draft: setWhere({ ...where, held: e.value }) }
    case 'under':
      return { draft: setWhere({ ...where, under: toggled(where.under, e.node) }) }
    case 'clearUnder':
      return { draft: setWhere({ ...where, under: [] }) }
    case 'tags':
      return { draft: { ...setWhere({ ...where, tags: e.value ?? [] }), query: undefined } }
    case 'query':
      return { draft: { ...draft, query: e.value } }
    case 'unit':
      return { draft: { ...draft, body: { ...b, in: e.code }, open: undefined } }

    // 分段與分組：只換按的那一個，沒有換的與按了同一個選項的鍵原樣留著；換分段時起算日留著
    case 'by': {
      if (current[e.part] === e.value) return { draft }
      const key = byKeyOf(e.value)
      const body =
        e.part === 'cut'
          ? setBy(cutFrom(key, current.since), current.groupKey)
          : setBy(current.cutKey, key)
      return { draft: { ...draft, body } }
    }

    // 自訂的期間，與月曆上選的一天：期間的一頭或分段的起算日，沒有給那一天時分段照日曆
    case 'span':
      return e.value ? { draft: { ...draft, body: { ...b, range: { span: e.value } } } } : { draft }
    case 'day': {
      const closed = { ...draft, month: undefined, open: undefined }
      if (e.field === 'cutSince') {
        const cut = cutFrom(byKeyOf(current.cut), e.value)
        return { draft: { ...closed, body: setBy(cut, current.groupKey) } }
      }
      const span = spanOf(b.range)
      if (!span || !e.value || (e.field !== 'since' && e.field !== 'until')) return { draft }
      const range = { span: spanWith(span, e.field, e.value) }
      return { draft: { ...closed, body: { ...b, range } } }
    }
    case 'badge':
      return {
        draft: {
          ...draft,
          body: { ...b, badge: badgeWith(b.badge, e.part, e.value) },
          open: e.part === 'main' ? 'badge' : draft.open,
        },
      }
    case 'inherit': {
      const body = { ...b }
      delete body.badge
      return { draft: { ...draft, body } }
    }

    // 鍵盤：目標值與一列的目標值照數字打；算式照算式的編輯，函式與全部名稱打開那一張清單；等於是打完
    case 'key': {
      const key = e.key ?? ''
      if (draft.open === 'aim')
        return {
          draft: key === '=' ? commitAim() : { ...draft, typing: { text: keyed(aimText, key) } },
        }
      if (draft.open === 'aimRow')
        return {
          draft: key === '=' ? commitRow() : { ...draft, typing: { text: keyed(rowText, key) } },
        }
      if (key === '=') return { draft: commitTake() }
      if (key === 'fn' || key === 'vars')
        return { draft: { ...draft, open: key, typing: { cursor: takeCursor, text: takeText } } }
      return { draft: { ...draft, typing: formulaEdit(takeText, takeCursor, key) } }
    }
    case 'cursor':
      return { draft: { ...draft, typing: { cursor: e.at, text: takeText } } }
    case 'token':
      return {
        draft: {
          ...draft,
          open: 'take',
          typing: formulaEdit(takeText, takeCursor, `token:${e.text}`),
        },
      }
    case 'fn':
      return {
        draft: {
          ...draft,
          open: 'take',
          typing: formulaEdit(takeText, takeCursor, `fn:${e.name}`),
        },
      }
    case 'commit':
      return {
        draft:
          draft.open === 'aim' ? commitAim() : draft.open === 'aimRow' ? commitRow() : commitTake(),
      }
    case 'save':
      return {
        action: { body: cleaned(b), kind: 'lens', write: draft.existing ? 'update' : 'add' },
        draft,
      }
    case 'delete':
      return b.id === undefined
        ? { draft }
        : { action: { id: b.id, kind: 'lens', write: 'remove' }, draft }
    default:
      return { draft }
  }
}

/**
 * 鏡頭的表單：一個鏡頭是一條管線，由上到下照管線的順序：現在算出來的樣子、名稱、用途、用途最需要的那一欄、來源、看哪些交易、期間、單位、分段與分組、算什麼、接著計算、目標值、判定、徽章；表單上沒有選項的寫法畫成一行字。
 * @param env 環境
 * @param draft 草稿
 * @param icons 挑圖示時的每一個分類
 * @returns 一頁的屬性
 */
export function lensFormBlock(env: Env, draft: LensDraft, icons: IconSetGroup[] = []): PageView {
  const { book, say } = env
  const b = draft.body
  const where: Where = b.where ?? {}
  const by = byOf(b.by)
  const at = placed(env, draft.problems, (p) => {
    const q = locatedOf(p).problem.key
    if (q === 'problems.nameText' || missingOf(p) === 'name') return 'name'
    if (q.startsWith('problems.where')) return 'where'
    if (
      [
        'problems.rangeKindUnknown',
        'problems.rangeReversed',
        'problems.periodFormat',
        'problems.periodSpan',
      ].includes(q)
    )
      return 'range'
    if (['problems.byKeyUnknown', 'problems.byNotList', 'problems.oneCut'].includes(q)) return 'by'
    if (
      q === 'problems.takeShape' ||
      q === 'problems.thenShape' ||
      q.startsWith('problems.formula')
    )
      return 'take'
    if (q === 'problems.aimShape') return 'aim'
    if (q === 'problems.testShape' || q === 'problems.levelUnknown') return 'test'
    if (q === 'problems.lensUnitMissing' || q === 'problems.lensNeedsIn') return 'in'
    return 'whole'
  })
  const name = b.name || say({ key: 'pages.forms.newName' })

  // 挑選那一頁：底下的科目可以複選，按返回回到表單
  if (draft.open === 'under')
    return pickPage(say({ key: 'pages.forms.lens.pickNodes' }), [
      {
        key: 'search',
        list: searchList(
          env,
          env.ledger.nodes
            .filter((n) => !n.hidden)
            .map((n) => ({
              key: n.id,
              ...faceOf(book, n.id),
              name: n.name,
              note: pathOf(env.book, n.id) || env.say({ key: 'pages.top' }),
              ...((where.under ?? []).includes(n.id) ? { selected: true } : {}),
              on: { press: { node: n.id, type: 'under' as const } },
            })),
          { hint: say({ key: 'pages.forms.searchNodes' }) },
        ),
        ui: 'search',
      },
    ])
  if (draft.open === 'unit')
    return pickPage(say({ key: 'pages.forms.pickUnit' }), [
      {
        key: 'search',
        list: searchList(
          env,
          unitItems(env).map((it) => ({
            ...it,
            on: { press: { code: it.key, type: 'unit' as const } },
          })),
          { hint: say({ key: 'pages.forms.searchUnits' }), picked: b.in },
        ),
        ui: 'search',
      },
    ])
  if (draft.open === 'icon') return iconPage(env, icons, b.badge)
  if (draft.open === 'badge') return badgePage(env, b.badge, { name })

  // 現在算出來的樣子：草稿算得出來時是它的數字卡
  const current: Lens = {
    ...b,
    id: b.id ?? 'draft',
    name: b.name || say({ key: 'pages.forms.noName' }),
  }
  const preview = ((): Section => {
    try {
      const card = { ...figureCard(env, current) }
      delete card.on
      return { cards: [card], key: 'preview', pin: true, ui: 'figures' }
    } catch {
      return { key: 'preview', text: say({ key: 'pages.forms.lens.noPreview' }), ui: 'say' }
    }
  })()
  const num = (v: number): string => moneyText(env, v, decimalsIn(v))
  const lensTitle = (id: string): string => {
    const lens = env.all.find((l) => l.id === id)
    return lens ? lensName(env, lens) : id
  }

  // 目標值：一個數字時可以打，分組的鏡頭可以清掉；日期或每一列對數字寫成一行字，列寫成它的名稱
  const aim = b.aim
  const grouped = (b.by ?? []).some((k) => !isCutKey(k))
  const aimField: Section =
    aim === undefined || typeof aim === 'number'
      ? press(
          'aim',
          say({ key: 'pages.forms.lens.aim' }),
          typeof aim === 'number' ? num(aim) : say({ key: 'pages.forms.lens.noAim' }),
          'aim',
          {
            ...(aim === undefined ? { faint: true } : {}),
            ...(grouped && aim !== undefined ? { clear: { type: 'aim' as const, value: '' } } : {}),
            ...(at.of('aim') ? { problem: at.of('aim') } : {}),
          },
        )
      : {
          key: 'aim',
          text: say({
            key: 'pages.forms.lens.aimIs',
            params: {
              text:
                typeof aim === 'string'
                  ? aim
                  : Object.entries(aim).map(([d, v]) =>
                      say({
                        key: 'pages.forms.lens.aimAt',
                        params: {
                          at: isDayText(d) ? fullDay(d) : rowName(env.book, d),
                          value: num(v),
                        },
                      }),
                    ),
            },
          }),
          ui: 'say',
        }

  // 每一列的目標值：分組之後目標值還沒寫、或寫的是每一列對比例時，列出算得出來的每一列，每一列填一個比例，按了打那一列的目標佔比
  const targets = typeof aim === 'object' ? aim : {}
  const perRow =
    grouped && (aim === undefined || (typeof aim === 'object' && !Object.keys(aim).some(isDayText)))
  const rows = perRow ? aimRows(env, current, Object.keys(targets)) : []
  const rowsField: Section[] = perRow
    ? [
        { key: 'aimRowsHead', name: say({ key: 'pages.forms.lens.aimRows' }), ui: 'heading' },
        rows.length
          ? {
              card: true,
              key: 'aimRows',
              rows: rows.map(({ id, name: label }) => {
                const share = targets[id]
                return {
                  key: id,
                  name: label,
                  on: { press: { row: id, type: 'open', what: 'aimRow' } },
                  value:
                    share === undefined ? say({ key: 'pages.forms.lens.noAim' }) : shareText(share),
                }
              }),
              ui: 'list',
            }
          : { key: 'aimRows', text: say({ key: 'pages.forms.lens.noRows' }), ui: 'say' },
      ]
    : []
  const aimFields: Section[] =
    perRow && typeof aim === 'object' ? rowsField : [aimField, ...rowsField]

  // 判定：照預設的幾種選，寫法不在選項裡的原樣寫成一行字
  const test = TESTS.find(([, , v]) => same(v, b.test))
  const testField: Section = test
    ? choice(
        'test',
        say({ key: 'pages.forms.lens.test' }),
        TESTS.map(([k, n, v]) =>
          option(k, say({ key: n }), test[0] === k, { field: 'test', type: 'set', value: v }),
        ),
        at.of('test') ? { problem: at.of('test') } : {},
      )
    : {
        key: 'test',
        text: say({
          key: 'pages.forms.lens.testIs',
          params: {
            text: (b.test ?? [])
              .map(([when, level]) =>
                say({
                  key: 'pages.forms.lens.testAt',
                  params: { level: levelName(env, level) ?? level, when: testText(env, when) },
                }),
              )
              .join(say({ key: 'widgets.comma' })),
          },
        }),
        ui: 'say',
      }

  // 用途最需要的那一欄緊接在用途下面：預算與目標是目標值，任務與燈號是判定
  const first =
    b.show === 'budget' || b.show === 'goal'
      ? 'aim'
      : b.show === 'task' || b.show === 'signal'
        ? 'test'
        : null
  const from = FROMS.find(([, , v]) => same(v, b.from))
  const restCuts = by.rest.filter(isCutKey)
  const restGroups = by.rest.filter((k) => !restCuts.includes(k))
  const otherWhere = Object.keys(where).filter(
    (k) => !['kinds', 'held', 'under', 'tags'].includes(k),
  )
  const range = RANGES.find(([, , v]) => same(v, b.range))
  const span = spanOf(b.range)
  const take = typeof b.take === 'string' ? b.take : null
  const names = factNames(env)

  // 彈出的一層：算式是和規則同一個鍵盤，名稱是這個來源的欄位，游標在指名鏡頭的那一格時是其他的鏡頭，自己的在前；目標值是數字鍵盤
  const takeText = draft.typing?.text ?? take ?? ''
  const takeCursor = draft.typing?.cursor ?? takeText.length
  const tokens: ListRowProps[] = isLensSlot(takeText, takeCursor)
    ? [...env.ledger.lenses, ...systemLenses(env)]
        .filter((l) => l.id !== b.id && !hasParams(l))
        .map((l) => ({
          ...ownFace({ ...l, name: lensName(env, l) }),
          key: l.id,
          name: lensName(env, l),
          on: { press: { text: `"${l.id}"`, type: 'token' } },
        }))
    : lensNamesOf(b.from).map((n) => ({
        icon: ['aim', 'days', 'elapsed', 'left'].includes(n) ? 'ph:calendar' : 'ph:list-numbers',
        key: n,
        name: names[n] ?? n,
        on: { press: { text: n, type: 'token' } },
      }))
  const rowText = rowTextOf(aim, draft.row, draft.typing?.text)
  const rowPercent = typedValue(rowText)
  const rowPad: PadProps = {
    ...padOf(env, rowText, { unit: '%' }),
    ...(rowPercent !== undefined && (rowPercent < 0 || rowPercent > 100)
      ? { problem: say({ key: 'pages.forms.lens.rowAimRange' }) }
      : {}),
  }
  const rowTitle = rows.find((r) => r.id === draft.row)?.name ?? draft.row ?? ''
  const pops: Record<string, [MessageKey, Section[]]> = {
    aim: [
      'pages.forms.lens.aim',
      [
        {
          key: 'keypad',
          pad: padOf(env, draft.typing?.text ?? (typeof aim === 'number' ? String(aim) : ''), {
            unit: b.in,
          }),
          ui: 'keypad',
        },
      ],
    ],
    aimRow: ['pages.forms.lens.rowAim', [{ key: 'keypad', pad: rowPad, ui: 'keypad' }]],
    cutSince: [
      'pages.forms.lens.cutSince',
      [calendar(env, draft, by.since, { field: 'cutSince', type: 'day' })],
    ],
    fn: [
      'pages.forms.pickFn',
      [
        {
          key: 'fns',
          list: searchList(env, fnItems(env, 'take'), {
            hint: say({ key: 'pages.forms.searchFns' }),
          }),
          ui: 'search',
        },
      ],
    ],
    since: [
      'pages.forms.lens.sinceName',
      [calendar(env, draft, span?.since, { field: 'since', type: 'day' })],
    ],
    take: [
      'pages.forms.lens.formula',
      [
        {
          key: 'keypad',
          pad: padOf(env, takeText, {
            cursor: takeCursor,
            formula: true,
            lensName: lensTitle,
            names,
          }),
          ui: 'keypad',
        },
      ],
    ],
    until: [
      'pages.forms.lens.untilName',
      [calendar(env, draft, span?.until, { field: 'until', type: 'day' })],
    ],
    vars: [
      'pages.forms.lens.allNames',
      [
        {
          key: 'allVars',
          list: searchList(env, tokens, { hint: say({ key: 'pages.forms.searchNames' }) }),
          ui: 'search',
        },
      ],
    ],
  }
  const popOf = draft.open === undefined ? undefined : pops[draft.open]
  const pop: PagePop | undefined = popOf && {
    anchor:
      draft.open === 'fn' || draft.open === 'vars'
        ? 'take'
        : draft.open === 'aimRow'
          ? 'aimRows'
          : draft.open,
    body: popOf[1],
    dismiss: ['aim', 'aimRow', 'take'].includes(draft.open ?? '')
      ? { type: 'commit' }
      : { type: 'back' },
    key: draft.open ?? '',
    name: say({ key: popOf[0], params: { name: rowTitle } }),
  }
  const shows: Array<[string, MessageKey]> = [
    ['', 'pages.uses.plain'],
    ...lensUses().map((u): [string, MessageKey] => [u, `pages.uses.${u}`]),
  ]
  return {
    actions: formActions(env, draft.existing),
    body: [
      ...(at.rest.length ? [{ key: 'problems', lines: at.rest, ui: 'problems' as const }] : []),
      preview,
      input(
        'name',
        say({ key: 'pages.forms.name' }),
        b.name,
        at.of('name') ? { problem: at.of('name') } : {},
      ),
      choice(
        'show',
        say({ key: 'pages.forms.lens.show' }),
        shows.map(([k, n]) =>
          option(k || 'number', say({ key: n }), (b.show ?? '') === k, {
            field: 'show',
            type: 'set',
            value: k || undefined,
          }),
        ),
      ),
      ...(first === 'aim' ? aimFields : first === 'test' ? [testField] : []),
      from
        ? choice(
            'from',
            say({ key: 'pages.forms.lens.from' }),
            FROMS.map(([k, n, v]) =>
              option(k, say({ key: n }), from[0] === k, { field: 'from', type: 'set', value: v }),
            ),
          )
        : {
            key: 'from',
            text: say({
              key: 'pages.forms.lens.fromIs',
              params: {
                names: [b.from ?? []]
                  .flat()
                  .map((x) =>
                    x === 'results' || x === 'bars'
                      ? say({ key: `pages.forms.lens.sources.${x}` })
                      : lensTitle(x),
                  ),
              },
            }),
            ui: 'say',
          },
      { key: 'whereHead', name: say({ key: 'pages.forms.lens.whereHead' }), ui: 'heading' },
      choice(
        'kinds',
        say({ key: 'pages.forms.lens.kinds' }),
        KINDS.map((k) =>
          option(k, kindName(env, k), (where.kinds ?? []).includes(k), { type: 'kind', value: k }),
        ),
        {
          multi: true,
          note: say({ key: 'pages.forms.lens.kindsNote' }),
          ...(at.of('where') ? { problem: at.of('where') } : {}),
        },
      ),
      choice('held', say({ key: 'pages.forms.lens.side' }), [
        option('all', say({ key: 'pages.forms.lens.both' }), where.held === undefined, {
          type: 'held',
        }),
        option('held', say({ key: 'pages.forms.node.held' }), where.held === true, {
          type: 'held',
          value: true,
        }),
        option('reason', say({ key: 'pages.forms.node.reason' }), where.held === false, {
          type: 'held',
          value: false,
        }),
      ]),
      press(
        'under',
        say({ key: 'pages.forms.lens.under' }),
        (where.under ?? [])
          .map((id) => nameOf(book, id))
          .join(say({ key: 'common.listSeparator' })) || say({ key: 'pages.forms.lens.everyNode' }),
        'under',
        (where.under ?? []).length ? { clear: { type: 'clearUnder' } } : { faint: true },
      ),
      {
        key: 'tags',
        name: say({ key: 'widgets.sheet.tags' }),
        note: say({ key: 'pages.forms.lens.tagsNote' }),
        tags: {
          ...tagPicker(env, where.tags ?? [], { query: draft.query ?? '' }),
          on: { change: { type: 'tags' }, query: { type: 'query' } },
        },
        ui: 'tags',
      },
      ...(otherWhere.length
        ? [
            {
              key: 'otherWhere',
              text: say({ key: 'pages.forms.lens.otherWhere', params: { names: otherWhere } }),
              ui: 'say' as const,
            },
          ]
        : []),
      range || span
        ? choice(
            'range',
            say({ key: 'pages.forms.lens.range' }),
            [
              ...RANGES.map(([k, n, v]) =>
                option(k, say({ key: n }), range?.[0] === k, {
                  field: 'range',
                  type: 'set',
                  value: v,
                }),
              ),
              option('custom', say({ key: 'widgets.span.presets.custom' }), span !== undefined, {
                custom: true,
                type: 'span',
                value: span ?? monthSpan(env.today.slice(0, 7)),
              }),
            ],
            at.of('range') ? { problem: at.of('range') } : {},
          )
        : {
            key: 'range',
            text: say({
              key: 'pages.forms.lens.rangeIs',
              params: { text: JSON.stringify(b.range) },
            }),
            ui: 'say',
          },
      ...(span
        ? [
            press('since', say({ key: 'widgets.span.since' }), fullDay(span.since), 'since'),
            press('until', say({ key: 'widgets.span.until' }), fullDay(span.until), 'until'),
          ]
        : []),
      { key: 'howHead', name: say({ key: 'pages.forms.lens.howHead' }), ui: 'heading' },
      press(
        'unit',
        say({ key: 'pages.forms.unitName' }),
        b.in,
        'unit',
        at.of('in') ? { problem: at.of('in') } : {},
      ),
      choice(
        'cut',
        say({ key: 'pages.forms.lens.cut' }),
        CUTS.map(([k, n]) =>
          option(k || 'none', say({ key: n }), by.cut === k, { part: 'cut', type: 'by', value: k }),
        ),
        at.of('by') ? { problem: at.of('by') } : {},
      ),
      ...(CUT_FREQS.some(([k]) => k === by.cut)
        ? [
            press(
              'cutSince',
              say({ key: 'pages.forms.lens.cutSince' }),
              by.since ? fullDay(by.since) : say({ key: 'pages.forms.lens.cutCalendar' }),
              'cutSince',
              {
                note: say({ key: 'pages.forms.lens.cutSinceNote' }),
                ...(by.since ? { clear: { field: 'cutSince', type: 'day' } } : { faint: true }),
              },
            ),
          ]
        : []),
      choice(
        'group',
        say({ key: 'pages.forms.lens.group' }),
        GROUPS.map(([k, n]) =>
          option(k || 'none', say({ key: n }), by.group === k, {
            part: 'group',
            type: 'by',
            value: k,
          }),
        ),
      ),
      ...(restCuts.length
        ? [
            {
              key: 'otherCut',
              text: say({
                key: 'pages.forms.lens.otherCut',
                params: {
                  names: restCuts.map((k) =>
                    typeof k === 'object' && 'every' in k
                      ? say({
                          key: 'pages.forms.lens.every',
                          params: { cycle: cycleText(env, k.every.rrule) ?? '' },
                        }).trim()
                      : keyName(k),
                  ),
                },
              }),
              ui: 'say' as const,
            },
          ]
        : []),
      ...(restGroups.length
        ? [
            {
              key: 'otherBy',
              text: say({
                key: 'pages.forms.lens.otherBy',
                params: { names: restGroups.map(keyName) },
              }),
              ui: 'say' as const,
            },
          ]
        : []),
      ...(take === null
        ? [
            {
              key: 'take',
              text: say({ key: 'pages.forms.lens.takeIs', params: { names: Object.keys(b.take) } }),
              ui: 'say' as const,
            },
          ]
        : [
            choice('takes', say({ key: 'pages.forms.lens.take' }), [
              ...TAKES.map(([k, n]) =>
                option(k, say({ key: n }), take === k, { field: 'take', type: 'set', value: k }),
              ),
              option(
                'custom',
                say({ key: 'pages.forms.lens.takes.custom' }),
                !TAKES.some(([k]) => k === take),
                { type: 'open', what: 'take' },
              ),
            ]),
            press(
              'take',
              say({ key: 'pages.forms.lens.formula' }),
              take
                ? formulaLabel(env, take, { lensName: lensTitle })
                : say({ key: 'pages.forms.lens.noFormula' }),
              'take',
              {
                ...(take ? {} : { faint: true }),
                ...(at.of('take') ? { problem: at.of('take') } : {}),
              },
            ),
          ]),
      ...(b.then !== undefined
        ? [
            {
              key: 'then',
              text: say({
                key: 'pages.forms.lens.thenIs',
                params: {
                  text: b.then.flatMap((step) =>
                    Object.entries(step).map(([k, v]) => `${k} = ${v}`),
                  ),
                },
              }),
              ui: 'say' as const,
            },
          ]
        : []),
      ...(first
        ? []
        : [
            {
              key: 'aimHead',
              name: say({ key: 'pages.forms.lens.aimHead' }),
              ui: 'heading' as const,
            },
          ]),
      ...(first === 'aim' ? [] : aimFields),
      ...(first === 'test' ? [] : [testField]),
      badgeField(env, b.badge, { name }),
    ],
    key: 'lensForm',
    lead: 'close',
    name: say({ key: draft.existing ? 'pages.forms.lens.edit' : 'pages.forms.lens.add' }),
    ...(draft.done ? { done: true } : {}),
    ...(pop ? { pop } : {}),
  }
}

/**
 * 新的單位的草稿：自訂的單位，沒有小數。
 * @returns 草稿
 */
export function addUnitDraft(): UnitDraft {
  return { body: { code: '', name: '', decimals: 0 }, problems: [] }
}

/**
 * 修改的單位的草稿：整個單位帶進來。
 * @param unit 單位
 * @returns 草稿
 */
export function editUnitDraft(unit: Unit): UnitDraft {
  return { body: structuredClone(unit), existing: true, problems: [] }
}

/**
 * 單位的表單的事件：代號、名稱與市場上的代號，小數位數加減，價格由哪裡來，選候選，定價的每一筆與它的數字鍵盤，儲存與刪除。
 * @param draft 草稿
 * @param e 事件
 * @param env 環境
 * @returns 新的草稿與動作
 */
export function unitFormEvent(draft: UnitDraft, e: AppEvent, env: Env): FormResult<UnitDraft> {
  const c = common(draft, e)
  if (c) return { draft: c }
  const b = draft.body
  const pricing = b.pricing ?? []
  const cur = draft.price ?? 0
  const setPrice = (f: (p: PricingStep) => PricingStep): UnitDraft => ({
    ...draft,
    body: { ...b, pricing: pricing.map((p, k) => (k === cur ? f(p) : p)) },
  })

  // 打完：算得出來時存成定價的值
  const commit = (): UnitDraft => {
    const v = typedValue(draft.typing?.text ?? '')
    return {
      ...(v === undefined ? draft : setPrice((p) => ({ ...p, value: v }))),
      open: undefined,
      typing: undefined,
    }
  }

  // 每一種事件
  switch (e.type) {
    case 'set': {
      const value = typeof e.value === 'string' ? e.value : ''
      const body = { ...b }
      if (e.field === 'code') body.code = value
      if (e.field === 'name') body.name = value
      if (e.field === 'symbol') body.symbol = value
      return { draft: { ...draft, body } }
    }
    case 'decimals':
      return {
        draft: { ...draft, body: { ...b, decimals: Math.max(0, Math.min(15, b.decimals + e.by)) } },
      }

    // 換成指到市場的：移除定價；換成自訂的：移除市場與代號
    case 'kind': {
      const body: Unit =
        e.value === 'market' ? { ...b, market: e.market, symbol: b.symbol ?? b.code } : { ...b }
      if (e.value === 'market') delete body.pricing
      else {
        delete body.market
        delete body.symbol
      }
      if (body.market === undefined) delete body.market
      return { draft: { ...draft, body } }
    }
    case 'market':
      return { draft: { ...draft, body: { ...b, market: e.value } } }
    case 'pick':
      return {
        draft: {
          ...draft,
          body: {
            ...b,
            ...(e.symbol ? { symbol: e.symbol } : {}),
            ...(b.name || !e.name ? {} : { name: e.name }),
          },
        },
      }
    case 'addPrice':
      return {
        draft: {
          ...draft,
          body: {
            ...b,
            pricing: [...pricing, { quote: env.ledger.unit, since: env.today, value: 1 }],
          },
          price: pricing.length,
        },
      }
    case 'price':
      return { draft: { ...draft, price: e.index } }
    case 'removePrice': {
      const left = pricing.filter((_, k) => k !== cur)
      const body: Unit = { ...b, pricing: left }
      if (!left.length) delete body.pricing
      return { draft: { ...draft, body, price: 0 } }
    }
    case 'value': {
      const v = numberOf(e.value ?? '')
      return { draft: v === undefined ? draft : setPrice((p) => ({ ...p, value: v })) }
    }

    // 一個單位值多少的數字鍵盤：等於或點外面是打完
    case 'key': {
      if (e.key === '=') return { draft: commit() }
      const text = draft.typing?.text ?? String(pricing[cur]?.value ?? '')
      return { draft: { ...draft, typing: { text: keyed(text, e.key ?? '') } } }
    }
    case 'commit':
      return { draft: commit() }
    case 'day':
      return {
        draft: {
          ...setPrice((p) => ({ ...p, since: e.value })),
          month: undefined,
          open: undefined,
        },
      }
    case 'quote':
      return { draft: { ...setPrice((p) => ({ ...p, quote: e.code })), open: undefined } }
    case 'save':
      return {
        action: { body: cleaned(b), kind: 'unit', write: draft.existing ? 'update' : 'add' },
        draft,
      }
    case 'delete':
      return { action: { id: b.code, kind: 'unit', write: 'remove' }, draft }
    default:
      return { draft }
  }
}

/**
 * 單位的表單：整筆的問題、代號、名稱、小數位數、價格由哪裡來；指到市場的填市場與代號，代號打完時下面列出草稿裡向資料源問到的候選；自訂的填每一筆定價：由哪一天起、一個值多少、以什麼計價。
 * @param env 環境
 * @param draft 草稿
 * @param markets 可以選的市場：內建的市場加上帳本裡啟用的資料源宣告的
 * @returns 一頁的屬性
 */
export function unitFormBlock(env: Env, draft: UnitDraft, markets: MarketOption[]): PageView {
  const { say } = env
  const { found = [] } = draft
  const b = draft.body
  const at = placed(env, draft.problems, (p) => {
    const q = locatedOf(p).problem.key
    if (
      q === 'problems.codeText' ||
      q === 'problems.codeEmpty' ||
      q === 'problems.idRepeated' ||
      q === 'problems.itemExists' ||
      missingOf(p) === 'code'
    )
      return 'code'
    if (q === 'problems.nameText' || missingOf(p) === 'name') return 'name'
    if (q === 'problems.decimalsRange') return 'decimals'
    if (
      q === 'problems.symbolEmpty' ||
      q === 'problems.symbolShape' ||
      q === 'problems.marketTaken'
    )
      return 'symbol'
    if (q.startsWith('problems.market') || q === 'problems.thingMissing') return 'market'
    if (
      locatedOf(p).at?.key === 'problems.atPricing' ||
      q.startsWith('problems.pricing') ||
      q === 'problems.quoteMissing'
    )
      return 'pricing'
    return 'whole'
  })
  const onMarket = b.market !== undefined
  const pricing = b.pricing ?? []
  const cur = Math.max(0, Math.min(draft.price ?? 0, pricing.length - 1))
  const price = pricing[cur]
  const market = markets.find((m) => m.key === b.market)

  // 選計價的單位：整塊換成挑選那一頁
  if (draft.open === 'quote')
    return pickPage(say({ key: 'pages.forms.unit.pickQuote' }), [
      {
        key: 'search',
        list: searchList(
          env,
          unitItems(env)
            .filter((it) => it.key !== b.code)
            .map((it) => ({ ...it, on: { press: { code: it.key, type: 'quote' as const } } })),
          {
            hint: say({ key: 'pages.forms.searchUnits' }),
            ...(price ? { picked: price.quote } : {}),
          },
        ),
        ui: 'search',
      },
    ])

  // 彈出的一層：由哪一天起是月曆，一個單位值多少是數字鍵盤
  const pop: PagePop | undefined =
    price && draft.open === 'since'
      ? {
          anchor: 'since',
          body: [calendar(env, draft, price.since, { type: 'day' })],
          dismiss: { type: 'back' },
          key: 'since',
          name: say({ key: 'pages.forms.unit.since' }),
        }
      : price && draft.open === 'value'
        ? {
            anchor: 'value',
            body: [
              {
                key: 'keypad',
                pad: padOf(env, draft.typing?.text ?? String(price.value), {
                  unit: price.quote,
                }),
                ui: 'keypad',
              },
            ],
            dismiss: { type: 'commit' },
            key: 'value',
            name: say({ key: 'pages.forms.unit.value' }),
          }
        : undefined

  // 價格由哪裡來：指到市場的是市場與代號，自訂的是每一筆定價
  const marketPart: Section[] = [
    choice(
      'market',
      say({ key: 'pages.forms.unit.market' }),
      markets.map((m) =>
        option(m.key, m.name, b.market === m.key, { type: 'market', value: m.key }),
      ),
      at.of('market') ? { problem: at.of('market') } : {},
    ),
    input('symbol', say({ key: 'pages.forms.unit.symbol' }), b.symbol, {
      commit: true,
      hint: market?.hint ?? '',
      ...(at.of('symbol') ? { problem: at.of('symbol') } : {}),
    }),
    ...(found.length
      ? [
          {
            card: true,
            key: 'found',
            rows: found.map((c) => ({
              icon: 'ph:magnifying-glass' as const,
              key: c.symbol,
              name: c.symbol,
              note: c.name,
              ...(c.symbol === b.symbol ? { selected: true } : {}),
              on: { press: { name: c.name, symbol: c.symbol, type: 'pick' as const } },
            })),
            ui: 'list' as const,
          },
        ]
      : []),
  ]
  const pricePart: Section[] = [
    ...(at.of('pricing')
      ? [
          {
            key: 'priceProblems',
            lines: draft.problems
              .filter((p) => locatedOf(p).at?.key === 'problems.atPricing')
              .map((p) => say(p)),
            ui: 'problems' as const,
          },
        ]
      : []),
    {
      key: 'priceHead',
      name: say({ key: 'pages.forms.unit.pricing' }),
      ui: 'heading',
      ...(pricing.length
        ? {
            action: action(
              'removePrice',
              say({ key: 'pages.forms.unit.removePrice' }),
              'ph:trash',
              { type: 'removePrice' },
              {
                iconOnly: true,
                kind: 'danger',
              },
            ),
          }
        : {}),
    },
    ...(price
      ? [
          ...(pricing.length > 1
            ? [
                choice(
                  'pricePick',
                  say({ key: 'pages.forms.unit.pickPrice' }),
                  pricing.map((p, i) =>
                    option(
                      `p${i}`,
                      p.since
                        ? say({
                            key: 'pages.forms.rule.phaseSince',
                            params: { day: shortDay(p.since, env.today) },
                          })
                        : say({ key: 'pages.forms.unit.fromStart' }),
                      i === cur,
                      { index: i, type: 'price' },
                    ),
                  ),
                ),
              ]
            : []),
          press(
            'since',
            say({ key: 'pages.forms.unit.since' }),
            price.since ? fullDay(price.since) : say({ key: 'pages.forms.unit.fromStart' }),
            'since',
          ),
          press(
            'value',
            say({ key: 'pages.forms.unit.value' }),
            moneyText(env, price.value, decimalsIn(price.value)),
            'value',
          ),
          press('quote', say({ key: 'pages.forms.unit.quote' }), price.quote, 'quote'),
        ]
      : [{ key: 'noPrice', text: say({ key: 'pages.forms.unit.noPrice' }), ui: 'say' as const }]),
    {
      actions: [
        action('addPrice', say({ key: 'pages.forms.unit.price' }), 'ph:plus', { type: 'addPrice' }),
      ],
      key: 'priceActions',
      ui: 'buttons',
    },
  ]
  return {
    actions: formActions(env, draft.existing),
    body: [
      ...(at.rest.length ? [{ key: 'problems', lines: at.rest, ui: 'problems' as const }] : []),
      input('code', say({ key: 'pages.forms.unit.code' }), b.code, {
        hint: say({ key: 'pages.forms.unit.codeHint' }),
        ...(draft.existing ? { disabled: true } : {}),
        ...(at.of('code') ? { problem: at.of('code') } : {}),
      }),
      input(
        'name',
        say({ key: 'pages.forms.name' }),
        b.name,
        at.of('name') ? { problem: at.of('name') } : {},
      ),
      {
        key: 'decimals',
        less: {
          name: say({ key: 'pages.forms.unit.less' }),
          ...(b.decimals <= 0 ? { disabled: true } : {}),
          on: { press: { by: -1, type: 'decimals' } },
        },
        more: {
          name: say({ key: 'pages.forms.unit.more' }),
          ...(b.decimals >= 15 ? { disabled: true } : {}),
          on: { press: { by: 1, type: 'decimals' } },
        },
        name: say({ key: 'pages.forms.unit.decimals' }),
        ui: 'stepper',
        value: String(b.decimals),
        ...(at.of('decimals') ? { problem: at.of('decimals') } : {}),
      },
      ...(markets[0]
        ? [
            choice('kind', say({ key: 'pages.forms.unit.kind' }), [
              option('own', say({ key: 'pages.forms.unit.own' }), !onMarket, {
                type: 'kind',
                value: 'own',
              }),
              option('market', say({ key: 'pages.forms.unit.market' }), onMarket, {
                market: markets[0].key,
                type: 'kind',
                value: 'market',
              }),
            ]),
          ]
        : []),
      ...(onMarket ? marketPart : pricePart),
    ],
    key: 'unitForm',
    lead: 'close',
    name: say({ key: draft.existing ? 'pages.forms.unit.edit' : 'pages.forms.unit.add' }),
    ...(draft.done ? { done: true } : {}),
    ...(pop ? { pop } : {}),
  }
}

/**
 * 新的資料源的草稿：第一份還沒用過的實作，排在最後。
 * @param plugs 實作
 * @param sources 帳本裡的資料源
 * @returns 草稿
 */
export function addSourceDraft(plugs: PlugListing[], sources: Source[] = []): SourceDraft {
  const plug = plugs.find((p) => !sources.some((s) => s.key === p.key)) ?? plugs[0]
  return {
    body: { key: plug?.key ?? '', on: true, rank: Math.max(0, ...sources.map((s) => s.rank)) + 1 },
    problems: [],
  }
}

/**
 * 修改的資料源的草稿：整個資料源帶進來。
 * @param source 資料源
 * @returns 草稿
 */
export function editSourceDraft(source: Source): SourceDraft {
  return { body: structuredClone(source), existing: true, problems: [] }
}

/**
 * 資料源的表單的事件：換實作與網址時自訂的鍵照網址換、規格要重新讀；啟用、金鑰、讀到的規格、儲存與刪除，金鑰只留在裝置上，儲存時另外交出，自訂的服務宣告的市場儲存時寫進資料源。
 * @param draft 草稿
 * @param e 事件
 * @returns 新的草稿與動作
 */
export function sourceFormEvent(draft: SourceDraft, e: AppEvent): FormResult<SourceDraft> {
  const c = common(draft, e)
  if (c) return { draft: c }
  switch (e.type) {
    case 'set': {
      const value = typeof e.value === 'string' ? e.value : ''
      const body = { ...draft.body }
      if (e.field === 'key') body.key = value
      if (e.field === 'url') body.url = value || undefined
      if (body.url === undefined) delete body.url
      const custom = isCustom(body.key)
      const next = {
        ...draft,
        body:
          custom && (e.field === 'url' || e.field === 'key')
            ? { ...body, key: customKey(body.url) }
            : body,
      }
      if (custom && e.field === 'url') delete next.spec
      return { draft: next }
    }
    case 'on':
      return { draft: { ...draft, body: { ...draft.body, on: Boolean(e.value) } } }
    case 'secret':
      return { draft: { ...draft, secret: e.value } }
    case 'spec':
      return { draft: { ...draft, spec: readSpec(e.doc, 'source') } }

    // 儲存：自訂的要先讀到合規格的服務的規格，帶著它宣告的市場；內建的沒有宣告的市場
    case 'save': {
      const custom = isCustom(draft.body.key)
      const spec = draft.spec && !('problem' in draft.spec) ? draft.spec : undefined
      if (custom && !spec)
        return { draft: { ...draft, problems: [message('pages.forms.source.checkFirst')] } }
      const markets = custom && spec?.markets.length ? spec.markets : undefined
      return {
        action: {
          body: cleaned({ ...draft.body, markets }),
          kind: 'source',
          write: draft.existing ? 'update' : 'add',
          ...(draft.secret !== undefined ? { secret: draft.secret } : {}),
        },
        draft,
      }
    }
    case 'delete':
      return { action: { id: draft.body.key, kind: 'source', write: 'remove' }, draft }
    default:
      return { draft }
  }
}

/**
 * 資料源的表單：用哪一份實作、啟用，要網址的多網址，驗證照那一份的方式；自訂的照 hoya 開放介面，填網址、檢查服務，讀到之後照它的驗證。
 * @param env 環境
 * @param draft 草稿
 * @param plugs 實作
 * @param options 本裝置上的憑證
 * @param options.cred 本裝置上的憑證
 * @returns 一頁的屬性
 */
export function sourceFormBlock(
  env: Env,
  draft: SourceDraft,
  plugs: PlugListing[],
  options: { cred?: Cred } = {},
): PageView {
  const { say } = env
  const { cred = { has: false } } = options
  const b = draft.body
  const custom = isCustom(b.key)
  const plug = custom ? undefined : plugs.find((p) => p.key === b.key)
  const at = placed(env, draft.problems, (p) => {
    const q = locatedOf(p).problem.key
    if (q === 'problems.unknownPlug' || q === 'problems.sourceKey' || missingOf(p) === 'key')
      return 'key'
    if (q === 'problems.missingUrl' || q === 'problems.urlText') return 'url'
    if (q === 'problems.rankNumber') return 'rank'
    if (q === 'pages.forms.source.checkFirst') return 'discover'
    return 'whole'
  })
  const note = custom ? say({ key: 'pages.forms.source.customNote' }) : plug?.note
  return {
    actions: formActions(env, draft.existing),
    body: [
      ...(at.rest.length ? [{ key: 'problems', lines: at.rest, ui: 'problems' as const }] : []),
      choice(
        'key',
        say({ key: 'pages.forms.source.plug' }),
        [
          ...plugs
            .filter((p) => !p.custom)
            .map((p) =>
              option(p.key, p.name, b.key === p.key, { field: 'key', type: 'set', value: p.key }),
            ),
          option('custom', say({ key: 'pages.forms.custom.name' }), custom, {
            field: 'key',
            type: 'set',
            value: customKey(b.url),
          }),
        ],
        { ...(note ? { note } : {}), ...(at.of('key') ? { problem: at.of('key') } : {}) },
      ),
      toggle('on', say({ key: 'pages.forms.source.on' }), b.on, { type: 'on' }),
      ...(custom
        ? customOf(env, draft, at.of('discover'), cred, at.of('url'))
        : [
            ...(plug?.url
              ? [
                  input('url', say({ key: 'pages.forms.custom.url' }), b.url, {
                    hint: 'https://',
                    ...(at.of('url') ? { problem: at.of('url') } : {}),
                  }),
                ]
              : []),
            ...authOf(env, plug?.auth, draft, cred),
          ]),
    ],
    key: 'sourceForm',
    lead: 'close',
    name: say({ key: draft.existing ? 'pages.forms.source.edit' : 'pages.forms.source.add' }),
    ...(draft.done ? { done: true } : {}),
  }
}

/**
 * 儲存的地方的草稿：現在的地方帶進來。
 * @param target 現在的地方
 * @returns 草稿
 */
export function storageDraft(target: StorageTarget): StorageDraft {
  return { body: structuredClone(target), problems: [] }
}

/**
 * 儲存的地方：放在哪裡，內建的幾種或自訂；自訂的和資料源的自訂同一種，內建的有要填的一欄時畫那一欄，驗證照那一種的方式，登入的按鈕照那一種宣告的字。
 * @param env 環境
 * @param draft 草稿
 * @param stores 內建的儲存的地方
 * @param options 本裝置上的憑證
 * @param options.cred 本裝置上的憑證
 * @returns 一頁的屬性
 */
export function storageFormBlock(
  env: Env,
  draft: StorageDraft,
  stores: StoreOption[],
  options: { cred?: Cred } = {},
): PageView {
  const { say } = env
  const { cred = { has: false } } = options
  const b = draft.body
  const custom = isCustom(b.key)
  const store = stores.find((x) => x.key === b.key)
  const at = placed(env, draft.problems, (p) =>
    p.key === 'pages.forms.storage.checkFirst' ? 'discover' : 'whole',
  )
  const note = custom ? say({ key: 'pages.forms.storage.customNote' }) : store?.note
  return {
    actions: [saveAction(env)],
    body: [
      ...(at.rest.length ? [{ key: 'problems', lines: at.rest, ui: 'problems' as const }] : []),
      choice(
        'key',
        say({ key: 'pages.forms.storage.where' }),
        [
          ...stores.map((x) =>
            option(x.key, x.name, b.key === x.key, { field: 'key', type: 'set', value: x.key }),
          ),
          option('custom', say({ key: 'pages.forms.custom.name' }), custom, {
            field: 'key',
            type: 'set',
            value: customKey(b.url),
          }),
        ],
        note ? { note } : {},
      ),
      ...(custom
        ? customOf(env, draft, at.of('discover'), cred)
        : [
            ...(store?.field
              ? [input('url', store.field.name, b.url, { hint: store.field.hint })]
              : []),
            ...authOf(env, store?.auth, draft, cred, store?.login),
          ]),
    ],
    key: 'storageForm',
    lead: 'close',
    name: say({ key: 'pages.forms.storage.name' }),
  }
}

/**
 * 儲存的地方的事件：換地方與網址時規格要重新讀，換到另一個內建的地方時填的一欄清空，內建的地方填的一欄留著；金鑰、讀到的規格；儲存時自訂的要先讀到合規格的服務的規格，交出換地方的動作，不寫進帳本。
 * @param draft 草稿
 * @param e 事件
 * @returns 新的草稿與動作
 */
export function storageFormEvent(draft: StorageDraft, e: AppEvent): FormResult<StorageDraft> {
  const c = common(draft, e)
  if (c) return { draft: c }
  switch (e.type) {
    case 'set': {
      const value = typeof e.value === 'string' ? e.value : ''
      const body = {
        ...draft.body,
        ...(e.field === 'key' ? { key: value } : {}),
        ...(e.field === 'url' ? { url: value } : {}),
      }
      const next = {
        ...draft,
        body: isCustom(body.key)
          ? { ...body, key: customKey(body.url) }
          : e.field === 'key' && body.key !== draft.body.key
            ? { key: body.key }
            : body,
      }
      if (e.field === 'url' || e.field === 'key') delete next.spec
      return { draft: next }
    }
    case 'secret':
      return { draft: { ...draft, secret: e.value } }
    case 'spec':
      return { draft: { ...draft, spec: readSpec(e.doc, 'storage') } }
    case 'save':
      if (isCustom(draft.body.key) && (!draft.spec || 'problem' in draft.spec))
        return { draft: { ...draft, problems: [message('pages.forms.storage.checkFirst')] } }
      return {
        action: {
          body: draft.body,
          type: 'target',
          ...(draft.secret !== undefined ? { secret: draft.secret } : {}),
        },
        draft,
      }
    default:
      return { draft }
  }
}

/**
 * 入帳時填參數的草稿：還沒填的參數沒有值。
 * @param rule 規則的識別
 * @param day 那一期的日
 * @returns 草稿
 */
export function fillDraft(rule: string, day: string): RealizeDraft {
  return { day, problems: [], rule, values: {} }
}

/**
 * 入帳時填參數：往下一層的一頁，標題寫入帳與規則的名稱，右邊一顆入帳，參數都填了才能按；這一期要填的參數一個一列，最下面是這一筆的數字與代入數字的算式，沒填完時寫還差哪幾個。
 * @param env 環境
 * @param draft 草稿
 * @returns 一頁的屬性
 */
export function realizeFormBlock(env: Env, draft: RealizeDraft): PageView {
  const { book, ledger, say, today, tz } = env
  const rule = ledger.rules.find((r) => r.id === draft.rule)
  const ph = rule ? phaseOn(rule, draft.day) : undefined
  const vars = ph?.vars ?? []
  const values = draft.values
  const missing = vars.filter((v) => values[v] === undefined)
  const line = ph?.lines[0]
  const open = vars.find((v) => v === draft.open)
  const cyclic = Boolean(rule?.phases.some((p) => p.rrule))

  // 都填了時是核心算出來的第一筆明細：有週期的照入帳，交易範本照範本
  const first = ((): Line | undefined => {
    if (missing.length || !rule || !ph) return undefined
    try {
      const got = cyclic
        ? realize(ledger, tz, rule.id, draft.day, today, values)
        : {
            lines: templateLines(book, ph, {
              dayNumber: dayNumber(draft.day),
              days: 1,
              known: linesFacts(book),
              params: values,
            }),
          }
      return 'problems' in got ? undefined : got.lines[0]
    } catch {
      return undefined
    }
  })()

  // 代入數字的算式：參數的籤換成填的數字
  const put = (parts: ReturnType<typeof formulaParts>): ReturnType<typeof formulaParts> =>
    parts.map((p) => {
      if (p.k === 'var' && values[p.name] !== undefined)
        return { ...p, k: 'num', text: String(values[p.name]) }
      return p.k === 'call' ? { ...p, args: p.args.map((a) => ({ ...a, parts: put(a.parts) })) } : p
    })
  const formula =
    line && typeof line.amount !== 'number'
      ? put(formulaParts(env, line.amount, { nodeName: (id) => nameOf(book, id), vars }))
      : undefined
  return {
    actions: [
      action(
        'realize',
        say({ key: 'pages.forms.realize.go' }),
        'ph:check',
        { day: draft.day, params: values, rule: draft.rule, type: 'apply' },
        { iconOnly: true, kind: 'primary', ...(missing.length ? { disabled: true } : {}) },
      ),
    ],
    body: [
      ...(draft.problems.length
        ? [{ key: 'problems', lines: draft.problems.map((p) => say(p)), ui: 'problems' as const }]
        : []),
      {
        key: 'varsHead',
        name: say(
          cyclic
            ? { key: 'pages.forms.realize.period', params: { day: fullDay(draft.day) } }
            : { key: 'pages.forms.realize.this' },
        ),
        quiet: true,
        ui: 'heading',
      },
      {
        card: true,
        key: 'vars',
        rows: vars.map((v) => ({
          hue: 'sky' as const,
          icon: 'ph:brackets-curly' as const,
          key: v,
          name: v,
          on: { press: { type: 'open' as const, what: v } },
          value:
            values[v] === undefined
              ? say({ key: 'pages.forms.realize.fill' })
              : moneyText(env, values[v] ?? 0, decimalsIn(values[v] ?? 0)),
        })),
        ui: 'list',
      },
      first
        ? {
            amount: amountOf(first.amount, first.unit, book, ledger.unit),
            key: 'result',
            name: say({ key: 'pages.forms.realize.amount' }),
            ui: 'total',
            ...(formula ? { parts: formula } : {}),
          }
        : {
            key: 'result',
            name: say({ key: 'pages.forms.realize.amount' }),
            note: say({ key: 'pages.forms.realize.missing', params: { names: missing } }),
            ui: 'total',
            value: '-',
          },
    ],
    key: 'realize',
    lead: 'back',
    name: say({ key: 'pages.sheet.realize', params: { name: rule?.name ?? draft.rule } }),
    ...(open
      ? {
          pop: {
            anchor: open,
            bare: true,
            body: [
              {
                key: 'keypad',
                pad: padOf(env, draft.typing?.text ?? ''),
                ui: 'keypad',
              },
            ],
            dismiss: { type: 'commit' },
            key: open,
            name: open,
          },
        }
      : {}),
  }
}

/**
 * 入帳時填參數的事件：打開一個參數的鍵盤、按鍵、打完存成那個參數的值。
 * @param draft 草稿
 * @param e 事件
 * @returns 新的草稿
 */
export function realizeFormEvent(draft: RealizeDraft, e: AppEvent): FormResult<RealizeDraft> {
  const c = common(draft, e)
  if (c) {
    const what = e.type === 'open' ? e.what : undefined
    return {
      draft: what
        ? {
            ...c,
            typing: { text: draft.values[what] === undefined ? '' : String(draft.values[what]) },
          }
        : c,
    }
  }

  // 打完：算得出來時存成那個參數的值
  const done = (): RealizeDraft => {
    const v = typedValue(draft.typing?.text ?? '')
    const open = draft.open
    return {
      ...draft,
      open: undefined,
      typing: undefined,
      values: v === undefined || open === undefined ? draft.values : { ...draft.values, [open]: v },
    }
  }
  if (e.type === 'key')
    return {
      draft:
        e.key === '='
          ? done()
          : { ...draft, typing: { text: keyed(draft.typing?.text ?? '', e.key ?? '') } },
    }
  if (e.type === 'commit') return { draft: done() }
  return { draft }
}

/**
 * 設定：畫面、島嶼與這一本帳各一段，每一段是收合列與一張設定的卡；每一個設定都看得到選了之後的樣子，樣子用這一本帳真的數字，語言的樣子是一週的每一天照那一種語言寫，還沒解鎖的建築風格與島主的樣子畫成鎖住的、說明寫解鎖的條件。帳本的設定按了就寫入，配置與畫面的選擇存在狀態；歸帳的單位與標籤打開挑選那一頁。
 * @param env 環境
 * @param options 檔案裡的狀態、開著的挑選、收合的段、正在改名的標籤與可以選的語系
 * @returns 一頁的屬性
 */
export function settingsBlock(env: Env, options: SettingsBlockOptions = {}): PageView {
  const { book, evaluator, ledger, say, world } = env
  const { closed = [], locales = [], open, renaming, state = {} } = options
  const settings = { level: ledger.level, unit: ledger.unit, week: ledger.week }
  const write = (change: Partial<typeof settings>): AppEvent => ({
    action: { body: { ...settings, ...change }, kind: 'ledger', write: 'update' },
    type: 'write',
  })
  const config = { ...CONFIG, ...state.config }
  const look = { ...SCREEN, ...state.screen }
  const used = [...tagUses(env)].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))

  // 選擇歸帳的單位與標籤：整塊換成那一頁
  if (open === 'unit')
    return pickPage(say({ key: 'pages.forms.settings.pickUnit' }), [
      {
        key: 'search',
        list: searchList(
          env,
          unitItems(env).map((it) => ({ ...it, on: { press: write({ unit: it.key }) } })),
          { hint: say({ key: 'pages.forms.searchUnits' }), picked: ledger.unit },
        ),
        ui: 'search',
      },
    ])
  if (open === 'tags') {
    const page = pickPage(say({ key: 'widgets.sheet.tags' }), [
      used.length
        ? {
            key: 'tags',
            rows: used.map(([tag, n]) => ({
              act: [
                {
                  icon: 'ph:pencil-simple' as const,
                  iconOnly: true,
                  name: say({ key: 'pages.forms.settings.rename', params: { tag } }),
                  on: { press: { tag, type: 'renaming' as const } },
                },
                {
                  icon: 'ph:trash' as const,
                  iconOnly: true,
                  kind: 'danger' as const,
                  name: say({ key: 'pages.forms.settings.dropTag', params: { tag } }),
                  on: { press: { tag, type: 'open' as const, what: 'dropTag' } },
                },
              ],
              icon: 'ph:hash' as const,
              key: tag,
              name: tag,
              note: say({ key: 'pages.forms.settings.used', params: { n } }),
            })),
            ui: 'list',
          }
        : {
            icon: 'ph:hash',
            key: 'empty',
            name: say({ key: 'pages.forms.settings.noTags' }),
            note: say({ key: 'pages.forms.settings.noTagsNote' }),
            ui: 'empty',
          },
    ])
    return renaming
      ? {
          ...page,
          pop: {
            anchor: 'tags',
            body: [
              input('renameTo', say({ key: 'pages.forms.settings.renameTo' }), renaming, {
                commit: true,
                event: { from: renaming, type: 'renameTag' },
                hint: say({ key: 'pages.forms.settings.renameHint' }),
              }),
            ],
            dismiss: { type: 'renaming' },
            key: 'rename',
            name: say({ key: 'pages.forms.settings.rename', params: { tag: renaming } }),
          },
        }
      : page
  }

  // 樣子要的數字：淨值、這個月的收入與支出、財務自由的月數、時代與會起霧的地
  const d = book.decimalsOf(ledger.unit) ?? 0
  const net = evaluator.resultOf(evaluator.lensById('@netWorth')).value ?? 0
  const flowOf = (kind: string): number =>
    sumOf(world.boats.filter((x) => x.kind === kind).map((x) => x.amount))
  const months = world.freedom.months
  const { era, from, to } = world.era
  const drop = from * config.buffer
  const lands = world.land.islands
    .flatMap((is) => is.lands)
    .filter((x) => x.fogDays !== null && x.fogDays > config.fogDays)
  const depth = Math.max(1, ...ledger.nodes.map((n) => book.chain(n.id).length))
  const levelNames = (n: number): string[] =>
    ledger.nodes
      .filter((x) => !x.hidden && book.chain(x.id).length === n + 1)
      .map((x) => x.name)
      .slice(0, 8)

  // 一個有預覽的選項、一排有預覽的選項與島嶼的一個配置
  const pick = (
    key: string,
    name: string,
    note: string | undefined,
    selected: boolean,
    art: LookArt,
    event: AppEvent,
  ): LookOption => ({
    art,
    key,
    name,
    ...(note ? { note } : {}),
    ...(selected ? { selected: true } : {}),
    on: { press: event },
  })
  const looks = (
    key: string,
    name: MessageKey,
    note: MessageKey | undefined,
    options: LookOption[],
    more: Partial<LooksSection> = {},
  ): LooksSection => ({
    key,
    name: say({ key: name }),
    ...(note ? { note: say({ key: note }) } : {}),
    options,
    ui: 'looks',
    ...more,
  })
  const screen = (key: keyof typeof look, value: string): AppEvent => ({
    key,
    type: 'screen',
    value,
  })

  // 還沒解鎖的選項：說明換成解鎖的條件，樣子畫成鎖住的
  const unlocked = (pick: LockedPick, option: LookOption): LookOption => {
    const lock = lockOf(state, pick, option.key)
    if (!lock) return option
    const note =
      'cards' in lock
        ? say({ key: 'screen.locks.cards', params: { n: lock.cards } })
        : say({
            key: 'screen.locks.task',
            params: { name: lensName(env, evaluator.lensById(lock.task)) },
          })
    return { ...option, locked: true, note }
  }

  // 島主的一個選項：換上那一樣之後的島主，換物種的拍頭像，換穿戴的拍全身
  const keeper = keeperLook(look)
  const dressed = (
    key: keyof KeeperLook,
    value: string,
    name: string,
    art: KeeperLook,
  ): LookOption =>
    unlocked(
      key,
      pick(
        value,
        name,
        undefined,
        look[key] === value,
        { kind: 'keeper', name, value: art, ...(key === 'keeper' ? {} : { whole: true }) },
        screen(key, value),
      ),
    )
  const bar = (
    key: 'freedom' | 'buffer' | 'fogDays',
    range: Pick<SliderSection, 'labels' | 'max' | 'min' | 'step' | 'ticks'>,
    preview: LookArt,
  ): SliderSection => ({
    key,
    name: say({ key: `pages.forms.settings.${key}` }),
    note: say({ key: `pages.forms.settings.${key}Note` }),
    ...range,
    on: { change: { key, type: 'config' } },
    preview,
    ui: 'slider',
    value: config[key],
  })
  const ratio = (x: number): number => Math.max(0, Math.min(1, x))
  const rows: Record<'screen' | 'island' | 'ledger', Section[]> = {
    island: [
      bar(
        'freedom',
        { labels: [1, 600, 1200], max: 1200, min: 1, step: 12, ticks: 10 },
        {
          kind: 'progress',
          name: say({
            key: 'pages.forms.settings.freedomArt',
            params: {
              aim: amountText(config.freedom, env.locale),
              months: amountText(Math.round(months), env.locale),
            },
          }),
          value: ratio(months / config.freedom),
        },
      ),
      bar(
        'buffer',
        { labels: [0, 0.5, 1], max: 1, min: 0, step: 0.05, ticks: 10 },
        {
          kind: 'meter',
          note: era
            ? say({
                key: 'pages.forms.settings.bufferArt',
                params: { drop: moneyText(env, drop), era: era - 1, net: moneyText(env, net) },
              })
            : say({ key: 'pages.forms.settings.bufferBottom' }),
          value: ratio((net - drop) / Math.max(1, to - drop)),
        },
      ),
      bar(
        'fogDays',
        { labels: [1, 180, 365], max: 365, min: 1, step: 7, ticks: 12 },
        {
          kind: 'chips',
          names: lands.map((x) =>
            say({
              key: 'pages.forms.settings.fogLand',
              params: { days: x.fogDays ?? 0, name: nameOf(book, x.node) },
            }),
          ),
          note: lands.length
            ? say({ key: 'pages.forms.settings.fogSome', params: { n: lands.length } })
            : say({ key: 'pages.forms.settings.fogNone' }),
        },
      ),
    ],
    ledger: [
      looks('unit', 'pages.forms.settings.unit', 'pages.forms.settings.unitNote', [], {
        hero: {
          art: {
            amount: { balance: true, decimals: d, unit: ledger.unit, value: net },
            kind: 'amount',
          },
          name: dotted(env, [ledger.unit, ledger.units.find((u) => u.code === ledger.unit)?.name]),
          note: say({ key: 'pages.forms.settings.unitArt' }),
        },
        open: press('unit', say({ key: 'pages.forms.settings.changeUnit' }), ledger.unit, 'unit'),
      }),
      choice(
        'week',
        say({ key: 'pages.forms.settings.week' }),
        WEEK.map((k) =>
          option(k, weekdayName(env, k, 'narrow'), ledger.week === k, write({ week: k })),
        ),
        { columns: 7, note: say({ key: 'pages.forms.settings.weekNote' }) },
      ),
      looks(
        'level',
        'pages.forms.settings.level',
        'pages.forms.settings.levelNote',
        Array.from({ length: depth }, (_, i) =>
          pick(
            String(i + 1),
            say({ key: 'pages.forms.settings.levelAt', params: { n: i + 1 } }),
            undefined,
            ledger.level === i + 1,
            { kind: 'chips', names: levelNames(i + 1) },
            write({ level: i + 1 }),
          ),
        ),
      ),
      looks('tags', 'widgets.sheet.tags', 'pages.forms.settings.tagsNote', [], {
        hero: {
          art: { kind: 'chips', names: used.slice(0, 8).map(([t]) => t) },
          name: say({ key: 'pages.forms.settings.tagCount', params: { n: used.length } }),
          note: say({ key: 'pages.forms.settings.tagsOrder' }),
        },
        open: press(
          'tags',
          say({ key: 'pages.forms.settings.manageTags' }),
          say({ key: 'pages.forms.settings.tagCount', params: { n: used.length } }),
          'tags',
        ),
      }),
      press(
        'guide',
        say({ key: 'pages.forms.settings.guide' }),
        say({ key: 'pages.forms.settings.again' }),
        { step: 0, type: 'guide' },
      ),
      {
        key: 'about',
        text: say({
          key: 'pages.forms.settings.about',
          params: {
            app: APP_COMMIT
              ? say({
                  key: 'pages.forms.settings.build',
                  params: { commit: APP_COMMIT, version: APP_VERSION },
                })
              : say({ key: 'pages.forms.settings.release', params: { version: APP_VERSION } }),
            format: fileOf(ledger, {}, [], '').format,
            version: specVersion(),
          },
        }),
        ui: 'say',
      },
      {
        actions: [
          action(
            'wipe',
            say({ key: 'pages.forms.settings.wipe' }),
            'ph:trash',
            { type: 'open', what: 'wipe' },
            { kind: 'danger' },
          ),
          action(
            'erase',
            say({ key: 'pages.forms.settings.erase' }),
            'ph:trash',
            { type: 'open', what: 'erase' },
            { kind: 'danger' },
          ),
        ],
        key: 'wipe',
        ui: 'buttons',
      },
    ],
    screen: [
      looks(
        'surface',
        'pages.forms.settings.surface',
        'pages.forms.settings.surfaceNote',
        (['glass', 'paper'] as const).map((k) =>
          pick(
            k,
            say({ key: `pages.forms.settings.surfaces.${k}.name` }),
            say({ key: `pages.forms.settings.surfaces.${k}.note` }),
            look.surface === k,
            {
              amount: { balance: true, decimals: d, value: net },
              kind: 'surface',
              name: say({ key: 'pages.forms.settings.net' }),
              value: k,
            },
            screen('surface', k),
          ),
        ),
      ),
      looks(
        'rise',
        'pages.forms.settings.rise',
        undefined,
        (['red', 'green'] as const).map((k) =>
          pick(
            k,
            say({ key: `pages.forms.settings.rises.${k}` }),
            undefined,
            look.rise === k,
            {
              amounts: [
                { decimals: 1, dir: 'up', signed: true, unit: '%', value: 2.4 },
                { decimals: 1, dir: 'down', signed: true, unit: '%', value: -1.3 },
              ],
              kind: 'rise',
              value: k,
            },
            screen('rise', k),
          ),
        ),
      ),
      looks(
        'trade',
        'pages.forms.settings.trade',
        undefined,
        (['red', 'green'] as const).map((k) =>
          pick(
            k,
            say({ key: `pages.forms.settings.trades.${k}` }),
            undefined,
            look.trade === k,
            { kind: 'trade', value: k },
            screen('trade', k),
          ),
        ),
      ),
      looks(
        'flow',
        'pages.forms.settings.flow',
        undefined,
        (['green', 'red'] as const).map((k) =>
          pick(
            k,
            say({ key: `pages.forms.settings.flows.${k}` }),
            undefined,
            look.flow === k,
            {
              amounts: [
                { decimals: d, kind: 'inflow', signed: true, value: flowOf('inflow') },
                { decimals: d, kind: 'outflow', signed: true, value: -flowOf('outflow') },
              ],
              kind: 'flow',
              value: k,
            },
            screen('flow', k),
          ),
        ),
      ),
      looks(
        'style',
        'pages.forms.settings.style',
        'pages.forms.settings.styleNote',
        STYLES.map((k) =>
          unlocked(
            'style',
            pick(
              k,
              say({ key: `screen.styles.${k}.name` }),
              say({ key: `screen.styles.${k}.hint` }),
              look.style === k,
              { kind: 'building', value: k },
              screen('style', k),
            ),
          ),
        ),
      ),
      looks(
        'keeper',
        'pages.forms.settings.keeper',
        'pages.forms.settings.keeperNote',
        KEEPERS.map((k) =>
          dressed('keeper', k, say({ key: `screen.keepers.${k}` }), { ...keeper, keeper: k }),
        ),
      ),
      looks(
        'outfit',
        'pages.forms.settings.outfit',
        undefined,
        KEEPER_OUTFITS.map((k) =>
          dressed('outfit', k, say({ key: `screen.outfits.${k}` }), { ...keeper, outfit: k }),
        ),
      ),
      looks(
        'headwear',
        'pages.forms.settings.headwear',
        undefined,
        KEEPER_HEADWEAR.map((k) =>
          dressed('headwear', k, say({ key: `screen.headwear.${k}` }), { ...keeper, headwear: k }),
        ),
      ),
      looks(
        'prop',
        'pages.forms.settings.prop',
        undefined,
        KEEPER_PROPS.map((k) =>
          dressed('prop', k, say({ key: `screen.props.${k}` }), { ...keeper, prop: k }),
        ),
      ),
      looks(
        'sky',
        'pages.forms.settings.sky',
        'pages.forms.settings.skyNote',
        SKIES.map((k) =>
          pick(
            k,
            say({ key: `screen.skies.${k}` }),
            k === 'auto' ? say({ key: 'pages.forms.settings.skyAuto' }) : undefined,
            look.sky === k,
            {
              kind: 'chips',
              names: (k === 'auto' ? SKIES.slice(1) : [k]).map((s) =>
                say({ key: `screen.skies.${s}` }),
              ),
            },
            screen('sky', k),
          ),
        ),
      ),
      looks(
        'locale',
        'pages.forms.settings.language',
        'pages.forms.settings.languageNote',
        locales.map((k) =>
          pick(
            k.key,
            k.name,
            undefined,
            env.locale === k.key,
            { kind: 'chips', names: weekdayNames(k.key, weekStartOf(ledger.week), 'short') },
            screen('locale', k.key),
          ),
        ),
      ),
    ],
  }
  return {
    actions: [],
    body: SETTING_SECTIONS.map(([key, name, start]) => {
      const shown = start !== closed.includes(key)
      return {
        key,
        name: say({ key: name }),
        on: { press: { id: key, type: 'fold' } },
        open: shown,
        ui: 'group',
        ...(shown ? { settings: rows[key] } : {}),
      }
    }),
    icon: 'ph:gear',
    key: 'settings',
    name: say({ key: 'blocks.places.settings' }),
  }
}
