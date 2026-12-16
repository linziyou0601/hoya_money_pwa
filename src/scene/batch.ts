/** 由世界排出要畫的一批：島嶼與進展的世界換成排法的對照與世界的描述，交給排島的引擎排好，再放上自己做的燈塔、迷霧、施工中的地與奇蹟 */

import type { Group } from 'three'

import type {
  AssetKits,
  BatchOptions,
  BuildingFamily,
  SceneCell,
  SceneWorld,
  WorldBatch,
  WorldLook,
  WorldMapping,
  WorldScene,
} from '@/types/scene'
import type { KeeperLook, StyleKey } from '@/types/screen'

import { SCREEN } from '@/constants/screen'
import { BOAT_TIERS, BUILDING_TIERS } from '@/constants/world'
import { keeperInput } from '@/scene/assets/characters'
import { fog3d, lighthouse3d, site3d, wonder3d } from '@/scene/assets/extras'
import { blend } from '@/scene/render/colors'
import { cellKeyOf, NEIGHBORS } from '@/scene/render/hex'
import { buildWorld } from '@/scene/world/build'

/** 建築的類型：一個類別一種，照島的順序輪流 */
export const BUILDING_FAMILIES: readonly [BuildingFamily, ...BuildingFamily[]] = [
  'bank',
  'hall',
  'tower',
  'dome',
  'fab',
  'hq',
  'mine',
]

/** 旗布的顏色變數名：達成、下一面、之後的 */
export const FLAG_TONES: WorldMapping['colors']['flags'] = {
  later: '--color-clay-wall',
  next: '--color-accent',
  reached: '--color-clay-gold',
}

/** 島主的樣子：站在島上的那一隻與頂列的頭像同一隻，物種與穿戴照畫面的選擇，沒有選過時照預設 */
const KEEPER: KeeperLook = {
  keeper: SCREEN.keeper,
  outfit: SCREEN.outfit,
  headwear: SCREEN.headwear,
  prop: SCREEN.prop,
}

/** 預設的檢視：不褪色、沉下去的格子染負債的顏色、賠錢的地上有雨雲 */
const LOOK: WorldLook = { fade: 0, sunk: true, clouds: true }

/** 迷霧褪成的灰白 */
const FOG = '#dde4ea'

/**
 * 排法的對照：格數在世界裡算好了，所以一格的單位是 1；建築的規模照那一片地有幾格，船的規模照那一個月流了多少島嶼幣。
 * @param world 世界
 * @param style 建築風格
 * @param keeper 島主的物種與穿戴，站在島上時微笑
 * @returns 排島的引擎要的對照
 */
function mappingOf(world: SceneWorld, style: StyleKey, keeper: KeeperLook): WorldMapping {
  return {
    unit: 1,
    classes: {
      ...Object.fromEntries(
        world.land.islands.map((island, i) => [
          island.group,
          {
            color: i,
            family: BUILDING_FAMILIES[i % BUILDING_FAMILIES.length] ?? BUILDING_FAMILIES[0],
          },
        ]),
      ),
      other: { color: 7, family: 'hall' },
    },
    islands: { around: {}, gap: 2.6, seed: 1.7, seedStep: 1.3 },
    roles: { order: ['cash', 'core', 'satellite'], cap: { cash: 2, core: 3, satellite: 1 } },
    tiers: { buildings: BUILDING_TIERS, boats: BOAT_TIERS },
    colors: {
      classes: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--color-cat-${n}`),
      up: '--color-delta-up',
      down: '--color-delta-down',
      inbound: '--color-inbound',
      outbound: '--color-outbound',
      loans: ['--color-loan-1', '--color-loan-2', '--color-loan-3'],
      flags: FLAG_TONES,
      status: {
        critical: '--color-status-critical',
        serious: '--color-status-serious',
        warning: '--color-status-warning',
        good: '--color-status-good',
        neutral: '--color-status-neutral',
      },
      cards: '--color-accent',
      prizes: '--color-clay-gold',
      signal: '--color-status-warning',
      price: '--color-accent',
    },
    style,
    keeper: keeperInput(keeper, 'smile'),
    scenery: ['tree', 'conifer', 'palm', 'bush'],
  }
}

/**
 * 世界的描述：一個類別一座島，一片地一檔，格數當成價值；島上只有類別自己的科目時島名留空，名稱寫在地的標籤，同一個科目放了幾種單位時標籤多寫單位；沉下去的格數當成負債；船、旗、燈塔的光照原樣。
 * @param world 世界
 * @param nameOf 科目的名稱，給了單位時連單位一起寫
 * @param picked 選取的一片地，沒有時沒有選取
 * @returns 排島的引擎要的描述
 */
function sceneOf(
  world: SceneWorld,
  nameOf: (id: string, unit?: string) => string,
  picked: string | undefined,
): WorldScene {
  const { land } = world

  // 一個科目有幾片地：同一個科目放了不只一種單位時，每一片地的標籤多寫它的單位
  const lands = new Map<string, number>()
  for (const island of land.islands)
    for (const x of island.lands) lands.set(x.node, (lands.get(x.node) ?? 0) + 1)
  return {
    custodies: land.islands.map((island) => ({
      id: island.group,
      label: island.lands.every((x) => x.node === island.group) ? '' : island.name,
    })),
    holdings: land.islands.flatMap((island) =>
      island.lands.map((x) => ({
        id: `${x.node}|${x.unit}`,
        label: nameOf(x.node, (lands.get(x.node) ?? 0) > 1 ? x.unit : undefined),
        custody: island.group,
        class: island.group,
        role: 'core',
        value: x.cells,
        ret: x.cloud ? -x.cloud : 0,
        tag: '',
      })),
    ),
    debt: land.sunk,
    loans: land.debts.map((d) => ({
      balance: d.cells,
      cleared: false,
    })),
    flows: world.boats.map((b) => ({ kind: b.kind === 'inflow' ? 'in' : 'out', value: b.amount })),
    milestones: world.flags.map((f) => ({ state: f.flag })),
    cover: [],
    station: { text: '', sub: '' },
    picked,
  }
}

/**
 * 放上自己做的：迷霧、施工中的地、奇蹟。
 * @param batch 排好的一批，就地放上
 * @param world 世界
 * @param kits 素材
 * @param options 目標的徽章、科目的名稱與圖示的形狀
 * @param options.badgeOf 一個目標的徽章
 * @param options.nameOf 科目與目標的名稱
 * @param options.iconOf 圖示的形狀
 * @returns 同一批
 */
function addExtras(
  batch: WorldBatch,
  world: SceneWorld,
  kits: AssetKits,
  options: Required<Pick<BatchOptions, 'badgeOf' | 'nameOf' | 'iconOf'>>,
): WorldBatch {
  const { badgeOf, nameOf, iconOf } = options
  const at = new Map(batch.cells.map((c) => [cellKeyOf(c.q, c.r), c]))

  // 迷霧：對帳點太久沒有通過的那一片地，每一格的地色褪成灰白，上面一片低雲
  const plots = new Map<string, SceneCell | undefined>(
    batch.objects.flatMap((o): Array<[string, SceneCell | undefined]> =>
      o.holding && o.cell ? [[o.holding.id, at.get(cellKeyOf(o.cell[0], o.cell[1]))]] : [],
    ),
  )
  for (const island of world.land.islands) {
    for (const x of island.lands.filter((l) => l.fog)) {
      const home = plots.get(`${x.node}|${x.unit}`)
      if (!home) continue
      for (const c of batch.cells) {
        if (c.region === home.region && c.plot === home.plot && c.level >= 0) {
          c.color = blend(c.color, FOG, 0.7)
          batch.objects.push({
            object: fog3d(kits, c.q * 31 + c.r),
            cell: [c.q, c.r],
            lift: 0.12,
            turn: c.q * 40,
            scale: 1.25,
          })
        }
      }
    }
  }

  // 施工中的地：第一座島旁邊離中心最近的海，差不多近的幾格裡取最靠畫面前面的那一格，建築不會把它遮住，相機在 x 與 y 都大的那一邊
  const hub = batch.cells.filter((c) => c.region.startsWith('0:'))
  const next = world.land.next
  if (next && hub.length) {
    const sea = new Map<string, [number, number]>()
    for (const c of hub) {
      for (const [dq, dr] of NEIGHBORS) {
        const q = c.q + dq
        const r = c.r + dr
        if (!at.has(cellKeyOf(q, r)))
          sea.set(cellKeyOf(q, r), [Math.sqrt(3) * (q + r / 2), 1.5 * r])
      }
    }
    const near = (a: [number, number]): number => Math.round(Math.hypot(...a) / 2)
    const [spot] = [...sea.values()].sort(
      (a, b) => near(a) - near(b) || b[0] + b[1] - (a[0] + a[1]) || a[0] - b[0],
    )
    if (spot)
      batch.objects.push({
        object: site3d(kits, next.progress),
        at: spot,
        turn: 0,
        scale: 1,
        shadow: 0,
      })
  }

  // 還沒有任何一格地時，第一格建在正中間，取景照物件；有格子而沒有露出水面的地時取景照全部的格子
  if (next && !batch.cells.length)
    batch.objects.push({
      object: site3d(kits, next.progress),
      at: [0, 0],
      turn: 0,
      scale: 1,
      shadow: 0,
    })
  if (batch.cells.length && !batch.cells.some((c) => c.level >= 0)) batch.frame = 'all'

  // 奇蹟：達成的目標各一座，放在第一座島上離中心最近、還沒有東西的格子
  const used = new Set(
    batch.objects.flatMap((o) => (o.cell ? [cellKeyOf(o.cell[0], o.cell[1])] : [])),
  )
  const free = hub
    .filter((c) => c.level >= 1 && !used.has(cellKeyOf(c.q, c.r)))
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
  world.wonders.forEach((id, i) => {
    const c = free[i * 2] ?? free[i]
    if (!c) return
    batch.objects.push({
      object: wonder3d(kits, { badge: badgeOf(id), name: nameOf(id), form: i }, iconOf),
      cell: [c.q, c.r],
      turn: 0,
      scale: 1.5,
      shadow: 0.5,
      wonder: id,
    })
  })
  return batch
}

/**
 * 要畫的一批：引擎排好島、建築、燈塔、船、旗與雨雲之後，再放上迷霧、施工中的地與奇蹟；選取的一片地那一片露出水面的格子外框發光。
 * @param world 島嶼與進展的世界
 * @param kits 素材
 * @param options 科目的名稱、風格、島主的樣子、檢視、目標的徽章、圖示的形狀與選取的一片地
 * @returns 格子、物件、橋、風格的橋、標籤、取景與沉下去的格子透出水面的強弱
 */
export function batchOf(
  world: SceneWorld,
  kits: AssetKits,
  options: BatchOptions = {},
): WorldBatch {
  const {
    nameOf = (id: string, unit?: string): string => (unit === undefined ? id : `${id} ${unit}`),
    style = 'neoclassical',
    keeper = KEEPER,
    look = LOOK,
    badgeOf = (): undefined => undefined,
    iconOf = (): undefined => undefined,
    picked,
  } = options
  return addExtras(
    buildWorld(
      sceneOf(world, nameOf, picked),
      mappingOf(world, style, keeper),
      kits.palette,
      kits,
      look,
      (): Group => lighthouse3d(kits, { ...world.lighthouse, style }),
    ),
    world,
    kits,
    { badgeOf, nameOf, iconOf },
  )
}
