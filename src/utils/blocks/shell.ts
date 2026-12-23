/** 頂列、導覽與任務追蹤：每一頁都有的那幾塊，頂列是島嶼現在的樣子與右上角的幾顆按鈕，導覽是換到哪一頁，任務追蹤是現在要做的事；一頁放進哪一種框與哪一層，島現在畫什麼 */

import type { Place, RouteKey, ScreenView } from '@/types/app'
import type { Level } from '@/types/lens'
import type {
  IslandProps,
  NavBarProps,
  NavOptions,
  PageFrameKind,
  PageView,
  ScreenLayers,
  TopBarOptions,
  TopBarProps,
  TrackerOptions,
  TrackerProps,
} from '@/types/page'
import type { IconId } from '@/types/parts'
import type { KeeperLook, SkyChoice, SkyName } from '@/types/screen'
import type { Section } from '@/types/sections'
import type { Env } from '@/types/widgets'

import { SKY_HOURS } from '@/constants/screen'
import { eraGauge, keeperOf, resourceTiles } from '@/utils/widgets/cards'
import { dueRows, signalRow, syncRow, taskRow, toProgress } from '@/utils/widgets/rows'
import { dotted, nameOf } from '@/utils/widgets/shared'
import { pinnedCardOf } from '@/utils/widgets/views'

import { group, shortcutOf } from './sections'

/** 每一頁的鍵、圖示與快捷鍵：導覽的每一項、每一頁的標題與頂列右上角的按鈕都照這一份 */
const PLACES: Array<[RouteKey, IconId, string]> = [
  ['island', 'ph:island', '1'],
  ['entries', 'ph:receipt', '2'],
  ['boards', 'ph:squares-four', '3'],
  ['nodes', 'ph:tree-structure', '4'],
  ['lenses', 'ph:binoculars', '5'],
  ['progress', 'ph:flag-pennant', '6'],
  ['rules', 'ph:repeat', '7'],
  ['units', 'ph:coins', '8'],
  ['market', 'ph:chart-line-up', '9'],
  ['sync', 'ph:cloud-arrow-up', 'S'],
  ['handbook', 'ph:book-open-text', '?'],
  ['settings', 'ph:gear', ','],
]

/** 同步的狀態的圖示：每一個等級一種樣子 */
const SYNC_ICONS: Record<Level, IconId> = {
  critical: 'ph:cloud-x',
  good: 'ph:cloud-check',
  neutral: 'ph:cloud',
  serious: 'ph:cloud-slash',
  warning: 'ph:cloud-warning',
}

/** 頂列右上角的那一頁：平板與桌機的導覽上不再放它 */
const CORNER: RouteKey[] = ['sync']

/** 任務追蹤的任務最多列幾個，其餘在進展那一頁 */
const TASKS = 3

/**
 * 每一頁的鍵、名稱、圖示與快捷鍵。
 * @param env 環境
 * @returns 每一頁
 */
export function placesOf(env: Env): Place[] {
  return PLACES.map(([key, icon, shortcut]) => ({
    icon,
    key,
    name: env.say({ key: `blocks.places.${key}` }),
    shortcut,
  }))
}

/**
 * 一頁的鍵、名稱、圖示與快捷鍵。
 * @param env 環境
 * @param key 哪一頁
 * @returns 那一頁
 */
export function placeOf(env: Env, key: RouteKey): Place {
  return (
    placesOf(env).find((p) => p.key === key) ?? { icon: 'ph:island', key, name: key, shortcut: '' }
  )
}

/**
 * 頂列：左上是島主的頭像、時代的長條與四格資源；右上角固定搜尋、同步的狀態、隱藏金額的眼睛與任務追蹤的開關；任務追蹤收起時開關寫到期的期數。
 * @param env 環境
 * @param options 走了哪一條、本裝置有沒有還沒上傳的修改、登入過期了沒有、展開、隱藏金額、任務追蹤收起與島主的樣子
 * @returns 頂列的屬性
 */
export function topBar(env: Env, options: TopBarOptions = {}): TopBarProps {
  const {
    dirty = false,
    expired = false,
    keeper,
    masked = false,
    open = false,
    route,
    shut = false,
  } = options
  const sync = syncRow(env, route, dirty, { expired })
  const due = dueRows(env).length
  return {
    gauge: eraGauge(env),
    keeper: keeperOf(env, keeper && keeperLook(keeper)),
    mask: {
      icon: masked ? 'ph:eye-slash' : 'ph:eye',
      iconOnly: true,
      name: env.say({ key: masked ? 'blocks.mask.show' : 'blocks.mask.hide' }),
      on: { press: { type: 'mask', value: !masked } },
      pressed: masked,
      shortcut: shortcutOf('mask'),
    },
    on: { fold: { open: !open, type: 'top' } },
    open,
    resources: resourceTiles(env),
    search: {
      icon: 'ph:magnifying-glass',
      iconOnly: true,
      key: 'search',
      name: env.say({ key: 'blocks.search' }),
      on: { press: { type: 'open', what: 'search' } },
      shortcut: shortcutOf('search'),
    },
    sync: {
      icon: SYNC_ICONS[sync.level],
      iconOnly: true,
      level: sync.level,
      name: sync.name,
      on: { press: { to: 'sync', type: 'go' } },
      shortcut: placeOf(env, 'sync').shortcut,
    },
    tracker: {
      icon: 'ph:list-checks',
      iconOnly: true,
      key: 'tracker',
      name: env.say({ key: 'blocks.tracker' }),
      pressed: !shut,
      shortcut: shortcutOf('tracker'),
      ...(shut && due ? { count: due } : {}),
      on: { press: { open: shut, type: 'tracker' } },
    },
  }
}

/**
 * 導覽：平板與桌機的那一排不放頂列右上角的那一頁，手機的那一條是前幾頁，其餘收在更多裡；紀錄的數字是到期的期數；頁首也用新增的鍵時記一筆不寫快捷鍵。
 * @param env 環境
 * @param options 目前在哪一頁、更多開著、手機上放幾個與頁面自己用的快捷鍵
 * @returns 導覽的屬性
 */
export function navOf(env: Env, options: NavOptions = {}): NavBarProps {
  const { current = 'island', most = 4, open = false, taken = [] } = options
  const due = dueRows(env).length
  const all = placesOf(env).map((p) => ({
    ...p,
    ...(p.key === current ? { current: true } : {}),
    ...(p.key === 'entries' && due ? { count: due } : {}),
    on: { press: { to: p.key, type: 'go' as const } },
  }))
  const rest = all.slice(most)
  return {
    add: {
      icon: 'ph:plus',
      key: 'new',
      name: env.say({ key: 'blocks.add' }),
      ...(taken.includes(shortcutOf('new')) ? {} : { shortcut: shortcutOf('new') }),
      on: { press: { type: 'new' } },
    },
    items: all.filter((x) => !CORNER.includes(x.key)),
    main: all.slice(0, most),
    more: {
      icon: 'ph:dots-three',
      key: 'more',
      name: env.say({ key: 'blocks.more' }),
      ...(rest.some((x) => x.current) ? { current: true } : {}),
      on: { press: { open: !open, type: 'more' } },
    },
    open,
    rest,
  }
}

/**
 * 任務追蹤：到期的、任務、燈號與釘選各一段，沒有的那一段不列，都沒有時一句空的狀態；任務只列前幾個，開啟了、這一期還沒成立的排在前面，其餘照內建的鏡頭的順序，數量寫全部的個數。
 * @param env 環境
 * @param options 收合的與釘選的卡
 * @returns 任務追蹤的屬性
 */
export function trackerOf(env: Env, options: TrackerOptions = {}): TrackerProps {
  const { closed = [], pinned = [] } = options
  const { evaluator, world } = env
  const due = dueRows(env)
  const ahead = (t: (typeof world.tasks)[number]): number => (t.open && !t.done ? 0 : 1)
  const tasks = world.tasks.toSorted((a, b) => ahead(a) - ahead(b))
  const body: Section[] = [
    ...(due.length
      ? [group('due', env.say({ key: 'blocks.groups.due' }), closed, { rows: due })]
      : []),
    ...(world.tasks.length
      ? [
          group('tasks', env.say({ key: 'blocks.groups.tasks' }), closed, {
            count: world.tasks.length,
            rows: tasks
              .slice(0, TASKS)
              .map((t) => toProgress('task', taskRow(env, evaluator.lensById(t.id), t))),
          }),
        ]
      : []),
    ...(world.signals.length
      ? [
          group('signals', env.say({ key: 'blocks.groups.signals' }), closed, {
            rows: world.signals.map((s) =>
              toProgress('signal', signalRow(env, evaluator.lensById(s.id))),
            ),
          }),
        ]
      : []),
    ...(pinned.length
      ? [
          group('pinned', env.say({ key: 'blocks.groups.pinned' }), closed, {
            board: pinned.map((c) => pinnedCardOf(env, c)),
          }),
        ]
      : []),
  ]
  return {
    body: body.length
      ? body
      : [
          {
            icon: 'ph:check-circle',
            key: 'empty',
            name: env.say({ key: 'blocks.empty.name' }),
            note: env.say({ key: 'blocks.empty.note' }),
            ui: 'empty',
          },
        ],
    icon: 'ph:list-checks',
    key: 'tracker',
    name: env.say({ key: 'blocks.tracker' }),
  }
}

/**
 * 島的晝夜：固定的照選的，照時刻的照這一本帳的時區的現在幾點。
 * @param choice 畫面的選擇的晝夜
 * @param now 現在，世界時間
 * @param tz 時區
 * @returns 晝夜
 */
export function skyOf(choice: SkyChoice, now: string, tz: string): SkyName {
  if (choice !== 'auto') return choice
  const hour = Number(
    new Date(now).toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }),
  )
  return SKY_HOURS.find(([, from, to]) => hour >= from && hour < to)?.[0] ?? 'night'
}

/**
 * 一頁放進哪一種框：帶著書的是撐滿的書，沒有開頭的是面板，平板與桌機或一律是視窗的是視窗，其餘是整頁。
 * @param page 一頁
 * @param desk 平板與桌機
 * @returns 框的種類
 */
export function frameOf(page: PageView, desk: boolean | undefined): PageFrameKind {
  if (page.book) return 'book'
  if (!page.lead) return 'panel'
  return desk || page.dialog ? 'dialog' : 'page'
}

/**
 * 打開的一頁在螢幕上放哪一層：書在平板與桌機上撐滿畫面、手機上是整頁，面板放進視窗，其餘照框的種類。
 * @param page 打開的一頁
 * @param desk 平板與桌機
 * @returns 整頁、視窗或撐滿畫面的書
 */
export function layerOf(page: PageView, desk: boolean): NonNullable<ScreenLayers['open']> {
  const kind = frameOf(page, desk)
  if (kind === 'book') return desk ? 'book' : 'page'
  return kind === 'page' ? 'page' : 'dialog'
}

/**
 * 島主的樣子：畫面的選擇裡島主的物種、衣服、頭飾與道具。
 * @param look 畫面的選擇
 * @returns 島主的物種與穿戴
 */
export function keeperLook(look: KeeperLook): KeeperLook {
  return { headwear: look.headwear, keeper: look.keeper, outfit: look.outfit, prop: look.prop }
}

/**
 * 島：世界、科目的名稱、建築風格、島主的樣子、選取的一片地與照時刻的晝夜。
 * @param view 畫面裡島用的環境、畫面的選擇與選取的一片地
 * @param live 島可以操作
 * @returns 島的屬性
 */
export function islandOf(
  view: Pick<ScreenView, 'env' | 'island' | 'look' | 'picked'>,
  live: boolean,
): IslandProps {
  const { env, island, look, picked } = view
  return {
    live,
    sky: skyOf(look.sky, env.now, env.tz),
    source: () => ({
      keeper: keeperLook(look),
      nameOf: (id, unit) => dotted(env, [nameOf(env.book, id), unit]),
      ...(picked === undefined ? {} : { picked }),
      style: look.style,
      world: island.world,
    }),
  }
}
