/** 排出群島：依收到的世界的描述與排法的對照，排出舞台要的格子、物件、橋與標籤；一個存放地一座島，格數是價值除以一格的金額，島內放射分區，負債依同一個比例由靠海的格子沉下去，角色決定台地最高幾階，標籤的字由呼叫端組好，物件交給呼叫端給的素材建模，顏色取呼叫端給的色票 */

import type { Group } from 'three'

import type {
  AssetKits,
  IslandCell,
  LandKind,
  ScenePalette,
  WorldBatch,
  WorldCell,
  WorldCustody,
  WorldFlow,
  WorldHolding,
  WorldIsland,
  WorldLabel,
  WorldLoan,
  WorldLook,
  WorldMapping,
  WorldMilestone,
  WorldObject,
  WorldScene,
} from '@/types/scene'

import { mix } from '@/scene/render/colors'
import { axialOf, cellKeyOf, NEIGHBORS } from '@/scene/render/hex'
import { FLOWS, LAYOUT, OBJECTS, PICKS } from '@/scene/settings'

import { grow, hash, radiusOf, sectorsOf, stepsOf, terracesOf } from './islands'

/** 沒有列在對照裡的類別歸到的鍵 */
const OTHER = 'other'

/**
 * 金額到了哪一種規模：依序比對門檻，大於或等於門檻就大一種。
 * @param value 金額
 * @param thresholds 由小到大的門檻
 * @returns 規模，從 0 起
 */
function tierOf(value: number, thresholds: readonly number[]): number {
  return thresholds.filter((threshold) => value >= threshold).length
}

/**
 * 一個類別的對照，帶上它的鍵。
 * @param world 排法的對照
 * @param key 類別的鍵
 * @returns 那一個類別，對照裡沒有時是 OTHER
 */
function kindOf(world: WorldMapping, key: string): LandKind & { key: string } {
  // 沒列的類別歸到 OTHER
  const known = world.classes[key]
  return { key: known ? key : OTHER, ...(known ?? world.classes.other) }
}

/**
 * 一筆金額佔幾格：除以一格的金額四捨五入，至少一格。
 * @param value 金額
 * @param unit 一格的金額
 * @returns 格數
 */
function tilesOf(value: number, unit: number): number {
  return Math.max(1, Math.round(value / unit))
}

/**
 * 負債沉幾格：負債除以一格的金額四捨五入，最多沉到全部的格數。
 * @param debt 負債的總額
 * @param unit 一格的金額
 * @param total 全部的格數
 * @returns 沉下去的格數
 */
function sunkOf(debt: number, unit: number, total: number): number {
  return Math.min(total, Math.round(debt / unit))
}

/**
 * 第幾筆負債的顏色：依序輪流取對照的 colors.loans。
 * @param world 排法的對照
 * @param index 負債的序號
 * @returns 顏色的變數名
 */
function loanColorOf(world: WorldMapping, index: number): string {
  return world.colors.loans[index % world.colors.loans.length] ?? ''
}

/**
 * 一艘船的顏色：進港是 inbound，出港是 outbound。
 * @param world 排法的對照
 * @param kind 船的方向
 * @returns 顏色的變數名
 */
function flowColorOf(world: WorldMapping, kind: WorldFlow['kind']): string {
  return kind === FLOWS.in ? world.colors.inbound : world.colors.outbound
}

/**
 * 一座旗的顏色。
 * @param world 排法的對照
 * @param state reached、next 或 later
 * @returns 顏色的變數名
 */
function flagColorOf(world: WorldMapping, state: WorldMilestone['state']): string {
  return world.colors.flags[state]
}

/**
 * 一個類別的陸地色，依類別的色號輪流取色票的陸地色。
 * @param palette 色票
 * @param kind 類別的對照
 * @returns 顏色
 */
function landOf(palette: ScenePalette, kind: LandKind): string {
  return palette.LANDS[kind.color % palette.LANDS.length] ?? palette.PAPER
}

/**
 * 第幾筆負債的顏色，讀成色票的顏色。
 * @param palette 色票
 * @param world 排法的對照
 * @param index 負債的序號
 * @returns 顏色
 */
function loanToneOf(palette: ScenePalette, world: WorldMapping, index: number): string {
  return palette.tone(loanColorOf(world, index))
}

/**
 * 離海近的格子在前，離海的步數一樣時分數高的在前，沉格依它挑，也依它分給負債。
 * @param one 一格
 * @param other 另一格
 * @returns 排序的差
 */
function coastFirst(one: WorldCell, other: WorldCell): number {
  return one.inland - other.inland || other.score - one.score
}

/**
 * 中心島的存放地：對照指定的，沒有指定時是第一個。
 * @param custodies 存放地
 * @param world 排法的對照，取 islands.hub
 * @returns 存放地的識別，沒有存放地時沒有
 */
function hubOf(custodies: readonly WorldCustody[], world: WorldMapping): string | undefined {
  return world.islands.hub ?? custodies[0]?.id
}

/**
 * 一組格子的重心。
 * @param cells 至少一格
 * @returns 平面上的 x 與 y
 */
function centroidOf(cells: ReadonlyArray<{ x: number; y: number }>): [number, number] {
  return [
    cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length,
    cells.reduce((sum, cell) => sum + cell.y, 0) / cells.length,
  ]
}

/**
 * 一組格子裡離一點最近的一格。
 * @param cells 至少一格
 * @param x 平面的 x
 * @param y 平面的 y
 * @returns 最近的那一格，沒有格子時沒有
 */
function nearestOf<C extends { x: number; y: number }>(
  cells: readonly C[],
  x: number,
  y: number,
): C | undefined {
  return cells.reduce<C | undefined>(
    (best, cell) =>
      !best || Math.hypot(cell.x - x, cell.y - y) < Math.hypot(best.x - x, best.y - y)
        ? cell
        : best,
    undefined,
  )
}

/**
 * 最大餘數法：一個整數依比例分給每一份，每一份先分到整數部分，餘下的依小數部分由大到小各補一，上限允許時總數剛好等於 total。
 * @param total 要分的整數
 * @param weights 每一份的比重，負的當 0
 * @param caps 每一份最多分到幾，沒有時不設限
 * @returns 每一份分到的整數，和 weights 同序
 */
function apportion(
  total: number,
  weights: readonly number[],
  caps: readonly number[] = weights.map(() => Infinity),
): number[] {
  const sum = weights.reduce((all, weight) => all + Math.max(0, weight), 0)

  // 沒有任何比重時每一份都是 0
  if (!sum) return weights.map(() => 0)

  // 每一份先分到整數部分，不超過上限，記下小數部分
  const shares = weights.map((weight, index) => {
    const exact = (total * Math.max(0, weight)) / sum
    const cap = caps[index] ?? Infinity
    return { cap, count: Math.min(cap, Math.floor(exact)), fraction: exact - Math.floor(exact) }
  })
  let left = total - shares.reduce((all, share) => all + share.count, 0)

  // 餘下的依小數部分由大到小各補一，已經到上限的略過
  ;[...shares]
    .sort((one, other) => other.fraction - one.fraction)
    .forEach((share) => {
      if (left > 0 && share.count < share.cap) {
        share.count += 1
        left -= 1
      }
    })
  return shares.map((share) => share.count)
}

/**
 * 沒有列出角度的存放地放在哪個角度：每一座依序放進已列的角度與已經放好的角度之間最寬的空隙的正中。
 * @param listed 已列的角度，單位是度
 * @param count 要放幾座
 * @returns 每一座的角度，單位是度
 */
function anglesOf(listed: readonly number[], count: number): number[] {
  const taken = [...listed]
  const placed: number[] = []

  // 一座一座放，放好的角度加進已佔的角度，下一座照新的空隙找；已經有角度時找最寬的空隙，一個也沒有時平均分一圈
  for (let index = 0; index < count; index += 1) {
    let angle = (360 * index) / count
    if (taken.length) {
      // 角度換到 0 到 360 度之間由小到大排好，相鄰的角度之間的空隙，最後一個接回第一個加 360 度
      const sorted = taken.map((one) => ((one % 360) + 360) % 360).sort((one, other) => one - other)
      const gaps = sorted.map((one, at) => ({
        from: one,
        width: (sorted[at + 1] ?? (sorted[0] ?? 0) + 360) - one,
      }))
      const widest = gaps.reduce((best, gap) => (gap.width > best.width ? gap : best))
      angle = widest.from + widest.width / 2
    }
    placed.push(angle)
    taken.push(angle)
  }
  return placed
}

/**
 * 島的位置：中心島在原點，其餘依角度往外放。每一座從兩座島的半徑加上海寬的距離開始，和已經長好的島靠得太近就再往外移一格，直到隔開海寬。
 * @param custodies 存放地
 * @param holdings 有價值的持倉
 * @param world 排法的對照，取 islands
 * @param used 已經用掉的格子，長出的格子會加進去
 * @param tiles 收到金額，交出格數
 * @param hubId 中心島的存放地
 * @returns 每一座島的存放地、長的順序與格子，沒有持倉的存放地沒有格子
 */
function placeIslands(
  custodies: readonly WorldCustody[],
  holdings: readonly WorldHolding[],
  world: WorldMapping,
  used: Map<string, IslandCell>,
  tiles: (value: number) => number,
  hubId: string | undefined,
): Array<{ custody: WorldCustody; index: number; cells: IslandCell[] }> {
  // 每一個存放地的格數：它的持倉的格數合計；對照指定的中心島不在存放地裡時當成沒有格子
  const sizes = new Map(
    custodies.map((custody) => [
      custody.id,
      holdings
        .filter((holding) => holding.custody === custody.id)
        .reduce((sum, holding) => sum + tiles(holding.value), 0),
    ]),
  )
  const hubSize = (hubId === undefined ? undefined : sizes.get(hubId)) ?? 0

  // 沒有列出角度的存放地，依序放進最寬的空隙
  const around = world.islands.around
  const outer = custodies.filter((custody) => custody.id !== hubId)
  const listed = outer.filter((custody) => around[custody.id] != null)
  const others = outer.filter((custody) => around[custody.id] == null)
  const filled = anglesOf(
    listed.map((custody) => around[custody.id] ?? 0),
    others.length,
  )

  // 一座外島的角度：列了角度時照用，其餘取補上的角度；兩島之間的海寬是相鄰兩格的中心距是半徑的 √3 倍，再加 gap
  const angleOf = (custody: WorldCustody): number =>
    ((around[custody.id] ?? filled[others.indexOf(custody)] ?? 0) * Math.PI) / 180
  const sea = (world.islands.gap + Math.sqrt(3)) * LAYOUT.radius

  // 中心島先長，其餘照原本的順序；沒有持倉的存放地沒有島，中心島長在原點
  const order = [...custodies].sort(
    (one, other) => Number(other.id === hubId) - Number(one.id === hubId),
  )
  return order.map((custody, index) => {
    const tileCount = sizes.get(custody.id) ?? 0
    const seed = world.islands.seed + index * world.islands.seedStep
    if (!tileCount) return { custody, index, cells: [] }
    if (custody.id === hubId)
      return { custody, index, cells: grow({ n: tileCount, centre: [0, 0], seed, used }) }

    // 往外移，直到每一格離已經長好的格都超過海寬，隔開了海寬才定下來，記成已經用掉
    const angle = angleOf(custody)
    const placed = [...used.values()]
    for (
      let distance = radiusOf(hubSize) + radiusOf(tileCount) + world.islands.gap;
      ;
      distance += 1
    ) {
      const trial = new Map(used)
      const cells = grow({
        n: tileCount,
        centre: [Math.cos(angle) * distance, Math.sin(angle) * distance],
        seed,
        used: trial,
      })
      const near = cells.some((cell) =>
        placed.some((other) => Math.hypot(cell.x - other.x, cell.y - other.y) < sea),
      )
      if (!near) {
        cells.forEach((cell) => used.set(cellKeyOf(cell.q, cell.r), cell))
        return { custody, index, cells }
      }
    }
  })
}

/**
 * 負債：每一檔沉一樣的比例，以最大餘數法讓總數剛好等於負債的格數，最多沉到全部，各自從離海最近的格子開始，在格子上標 sunk。
 * @param holdings 有價值的持倉
 * @param debt 負債的總額
 * @param world 排法的對照，取一格的金額
 * @param land 全部的格子
 */
function sink(
  holdings: readonly WorldHolding[],
  debt: number,
  world: WorldMapping,
  land: readonly WorldCell[],
): void {
  // 負債的格數，以最大餘數法依每一檔的格數分，每一檔最多沉到全部
  const counts = holdings.map((holding) => land.filter((cell) => cell.holding === holding).length)
  const sunk = apportion(sunkOf(debt, world.unit, land.length), counts, counts)

  // 每一檔從離海最近的格子起，標上沉下去
  holdings.forEach((holding, index) => {
    land
      .filter((cell) => cell.holding === holding)
      .sort(coastFirst)
      .forEach((cell, order) => {
        cell.sunk = order < (sunk[index] ?? 0)
      })
  })
}

/**
 * 沉下去的格子分給每一筆負債：依餘額的比例以最大餘數法分，從最靠海的沉格開始依序分，在格子上標負債的序號 loan，沒有任何一筆負債時不標。
 * @param loans 負債
 * @param land 全部的格子
 */
function owe(loans: readonly WorldLoan[], land: readonly WorldCell[]): void {
  // 沉格由靠海到內陸排好，依每一筆負債的餘額以最大餘數法分格數
  const sunk = land.filter((cell) => cell.sunk).sort(coastFirst)
  const counts = apportion(
    sunk.length,
    loans.map((loan) => loan.balance),
  )
  let start = 0

  // 每一筆依序分到它的格數
  counts.forEach((count, index) => {
    sunk.slice(start, start + count).forEach((cell) => {
      cell.loan = index
    })
    start += count
  })
}

/**
 * 一檔的地色：那一個類別的陸地色，同一個類別的第二檔起依它在同一個類別裡的順序往白或往深調。
 * @param holding 那一檔
 * @param rank 它在同一個類別裡排第幾，從 0 起
 * @param world 排法的對照
 * @param palette 色票
 * @returns 顏色
 */
function colorOf(
  holding: WorldHolding,
  rank: number,
  world: WorldMapping,
  palette: ScenePalette,
): string {
  const [toward = palette.PAPER, amount = 0] = palette.PLOTS[rank % palette.PLOTS.length] ?? []
  return mix(landOf(palette, kindOf(world, holding.class)), toward, amount)
}

/**
 * 地圖上的標籤：島名每一座島一個，站在島露出水面、離相機最近的海岸，一定要留；物件寫建築的那一檔，救生站寫它的字。份量大的先佔位，擺不下時舞台先去掉第二行，再擺不下才略過。
 * @param islands 每一座島
 * @param objects 擺好的物件，帶著它代表的那一筆
 * @returns 舞台要的標籤，物件的標籤另有點了選取它的種類與識別
 */
function labelsOf(islands: readonly WorldIsland[], objects: readonly WorldObject[]): WorldLabel[] {
  // 一個物件的標籤：建築寫那一檔，救生站寫它的字，其餘的物件沒有標籤
  type Tag = Pick<WorldLabel, 'text' | 'sub' | 'weight' | 'pick'>
  const tagOf = (one: WorldObject): Tag | undefined => {
    if (one.holding)
      return {
        text: one.holding.label,
        sub: one.holding.tag,
        weight: one.holding.value,
        pick: [PICKS.holding, one.holding.id],
      }
    if (one.station)
      return {
        text: one.station.text,
        sub: one.station.sub,
        weight: Infinity,
        pick: [PICKS.station, 0],
      }
    return undefined
  }

  // 島名：露出水面的格子裡離相機最近的一格，平面上 x + y 最大的那一格；島名留空的島不寫
  const names = islands.flatMap((island): WorldLabel[] => {
    if (!island.custody.label) return []
    const front = island.cells
      .filter((cell) => !cell.sunk)
      .reduce<WorldCell | undefined>(
        (best, cell) => (!best || cell.x + cell.y > best.x + best.y ? cell : best),
        undefined,
      )
    if (!front) return []
    const { x, y, level } = front
    return [
      { kind: 'island', text: island.custody.label, x, y, level, weight: Infinity, keep: true },
    ]
  })

  // 物件的標籤：寫得出標籤的物件，站在它的格子上
  const items = objects.flatMap((one): WorldLabel[] => {
    const tag = tagOf(one)
    if (!tag || !one.spot) return []
    const { x, y, level } = one.spot
    return [{ kind: 'item', ...tag, x, y, level, keep: false }]
  })
  return [...names, ...items]
}

/**
 * 物件：建築、島主、燈塔、旗、救生站、吊車、船，最後是造景。每放一個就佔住那一格，同一格不放第二個，建築另外記下它的那一檔與格子，標籤要用。
 * @param scene 世界的描述
 * @param holdings 有價值的持倉
 * @param loans 負債
 * @param world 排法的對照
 * @param palette 色票
 * @param kits 素材組
 * @param tower 建燈塔的函式
 * @param grid 全部的格子、中心島、依軸座標查格子，以及已經用掉的格子
 * @param grid.land 全部的格子
 * @param grid.hub 中心島
 * @param grid.at 依軸座標查格子，陸地以外沒有
 * @param grid.used 已經用掉的格子
 * @returns 舞台要的物件
 */
function placeObjects(
  scene: WorldScene,
  holdings: readonly WorldHolding[],
  loans: readonly WorldLoan[],
  world: WorldMapping,
  palette: ScenePalette,
  kits: AssetKits,
  tower: () => Group,
  grid: {
    land: readonly WorldCell[]
    hub: WorldIsland
    at: (q: number, r: number) => WorldCell | undefined
    used: ReadonlyMap<string, IslandCell>
  },
): WorldObject[] {
  // 擺好的物件、已經佔住的格子，以及救生站與船共用的風格顏色
  const { land, hub, at, used } = grid
  const objects: WorldObject[] = []
  const taken = new Set<WorldCell>()
  const tones = kits.buildings.otherTonesOf(world.style)

  // 一個物件放在一格上，佔住那一格；一格還能放：有這一格、露出水面、還沒有物件佔住
  const occupy = (
    cell: WorldCell,
    object: WorldObject['object'],
    rule: { turn?: number; scale: number; shadow: number; motion?: WorldObject['motion'] },
    extra: Partial<WorldObject> = {},
  ): void => {
    taken.add(cell)
    objects.push({
      object,
      cell: [cell.q, cell.r],
      turn: rule.turn ?? 0,
      scale: rule.scale,
      shadow: rule.shadow,
      motion: rule.motion,
      ...extra,
    })
  }
  const isFree = (cell: WorldCell | undefined): cell is WorldCell =>
    Boolean(cell) && !cell?.sunk && !(cell && taken.has(cell))

  // 建築：每一檔一棟，站在它那一區露出水面的格子裡最靠近重心的一格，規模依價值；那一區全部沉下去時沒有建築
  holdings.forEach((holding) => {
    const mine = land.filter((cell) => cell.holding === holding && isFree(cell))
    const spot = nearestOf(mine, ...centroidOf(mine))
    if (!spot) return
    const kind = kindOf(world, holding.class)
    occupy(
      spot,
      kits.buildings.building({
        style: world.style,
        family: kind.family,
        tier: tierOf(holding.value, world.tiers.buildings),
        accent: landOf(palette, kind),
      }),
      OBJECTS.building,
      { holding, spot, pick: [PICKS.holding, holding.id] },
    )
  })

  // 中心島：島主站在剩下最內陸的一格，中心島沒有空格時不放
  const inland = hub.cells.filter(isFree).sort((one, other) => other.inland - one.inland)[0]
  if (inland) occupy(inland, kits.characters.character(world.keeper), OBJECTS.keeper)

  // 中心島海岸上的一個位置：還能放的海岸格依角度排序，取第 ratio 成的那一格，海岸都被佔住時沒有
  const onCoast = (ratio: number): WorldCell | undefined => {
    const coast = hub.cells
      .filter((cell) => isFree(cell) && cell.level === 0)
      .sort((one, other) => one.a - other.a)
    return coast[Math.min(coast.length - 1, Math.floor(coast.length * ratio))]
  }

  // 燈塔：海岸上的固定位置，海岸都被佔住時不放
  const lamp = onCoast(OBJECTS.lighthouse.at)
  if (lamp) occupy(lamp, tower(), OBJECTS.lighthouse)

  // 旗：從海岸的固定位置起，一座隔一段，海岸沒有空位的那一座不放
  scene.milestones.forEach((milestone, index) => {
    const spot = onCoast(OBJECTS.flags.at + index * OBJECTS.flags.step)
    if (!spot) return
    occupy(
      spot,
      kits.harbor.flag({ cloth: palette.tone(flagColorOf(world, milestone.state)) }),
      OBJECTS.flags,
      { pick: [PICKS.flag, index] },
    )
  })

  // 救生站：有保障類別、海岸還有空位時站在中心島的海岸，一個類別一個鉤子
  const post = scene.cover.length ? onCoast(OBJECTS.station.at) : undefined
  if (post) {
    occupy(post, kits.station.lifeguard({ slots: scene.cover, tones }), OBJECTS.station, {
      station: scene.station,
      spot: post,
      pick: [PICKS.station, 0],
    })
  }

  // 吊車：一筆負債一座，站在沉下去的格子旁邊、露出水面的海岸，平均分在這些海岸格上，還清的吊車收平；沒有海岸格，或這一格已經被前一座吊車佔住時，這一筆不放吊車
  const shore = land.filter(
    (cell) =>
      isFree(cell) &&
      cell.level === 0 &&
      NEIGHBORS.some(([dq, dr]) => at(cell.q + dq, cell.r + dr)?.sunk),
  )
  loans.forEach((loan, index) => {
    const spot = shore[Math.floor((shore.length * (index + 0.5)) / loans.length)]
    if (!isFree(spot)) return
    occupy(
      spot,
      kits.harbor.crane({
        cargo: loanToneOf(palette, world, index),
        cleared: Boolean(loan.cleared),
      }),
      OBJECTS.crane,
      { pick: [PICKS.loan, index] },
    )
  })

  // 船：每一筆收付一艘，繞在中心島最遠的格之外；一個位置能停船：不在陸地上，而且離每一格陸地都超過 OBJECTS.boats.clear 個格子半徑
  const reach =
    Math.max(...hub.cells.map((cell) => Math.hypot(cell.x, cell.y))) +
    OBJECTS.boats.gap * LAYOUT.radius
  const allLand = [...used.values()]
  const canMoor = (x: number, y: number): boolean =>
    !used.has(cellKeyOf(...axialOf(x, y))) &&
    allLand.every(
      (cell) => Math.hypot(cell.x - x, cell.y - y) > OBJECTS.boats.clear * LAYOUT.radius,
    )

  // 沿著這個角度往外推，一次一個格子半徑，直到停得下；船頭朝 +x 建模，進港的朝島、指向原點，出港的再轉半圈，規模依金額
  const flows = scene.flows
  flows.forEach((flow, index) => {
    const angle = (index / flows.length) * Math.PI * 2 + OBJECTS.boats.start
    let ring = reach
    while (!canMoor(Math.cos(angle) * ring, Math.sin(angle) * ring)) ring += LAYOUT.radius
    const [x, y] = [Math.cos(angle) * ring, Math.sin(angle) * ring]
    const inbound = flow.kind === FLOWS.in
    const heading = (Math.atan2(-y, -x) * 180) / Math.PI + (inbound ? 0 : 180)
    objects.push({
      object: kits.harbor.boat({
        tier: tierOf(flow.value, world.tiers.boats),
        hull: palette.tone(flowColorOf(world, flow.kind)),
        tones,
        style: world.style,
      }),
      at: [x / LAYOUT.radius, y / LAYOUT.radius],
      scale: OBJECTS.boats.scale,
      turn: -heading,
      shadow: OBJECTS.boats.shadow,
      motion: OBJECTS.boats.motion,
      pick: [PICKS.flow, index],
    })
  })

  // 造景：剩下的陸地大約每 every 格種一棵，種類依格子的雜湊，最後放，不搶其他物件的格
  land
    .filter((cell) => isFree(cell) && hash(cell.q, cell.r) < 1 / OBJECTS.scenery.every)
    .forEach((cell) => {
      const kind = world.scenery[Math.floor(hash(cell.r, cell.q) * world.scenery.length)]
      if (!kind) return
      occupy(cell, kits.scenery[kind](), OBJECTS.scenery, {
        turn: hash(cell.q + OBJECTS.scenery.seed, cell.r) * 360,
      })
    })
  return objects
}

/**
 * 橋：每一座外島接到中心島，兩端是彼此最近、露出水面的海岸格；中心島整座沉下去時沒有橋。
 * @param islands 每一座島
 * @param hub 中心島
 * @returns 每一座橋兩端的平面位置
 */
function bridgesOf(
  islands: readonly WorldIsland[],
  hub: WorldIsland,
): Array<[[number, number], [number, number]]> {
  // 一座島露出水面的格子
  const dry = (island: WorldIsland): WorldCell[] => island.cells.filter((cell) => !cell.sunk)
  const hubDry = dry(hub)
  if (!hubDry.length) return []

  // 外島離中心島的重心最近的一格，接到中心島離它最近的一格
  const [hx, hy] = centroidOf(hubDry)
  return islands
    .filter((island) => island !== hub && dry(island).length)
    .flatMap((island): Array<[[number, number], [number, number]]> => {
      const outerCell = nearestOf(dry(island), hx, hy)
      const hubCell = outerCell && nearestOf(hubDry, outerCell.x, outerCell.y)
      if (!outerCell || !hubCell) return []
      return [
        [
          [outerCell.x, outerCell.y],
          [hubCell.x, hubCell.y],
        ],
      ]
    })
}

/**
 * 雨雲：報酬是負的那一檔，建築上空浮一朵雲，虧得愈多愈深，深到 OBJECTS.cloud.rain 成時下雨。雲不佔格子、不帶標籤，點了選取那一檔。
 * @param objects 擺好的物件，建築帶它的那一檔、格子與點選的資料
 * @param palette 色票
 * @param kits 素材組
 * @returns 每一朵雲
 */
function cloudsOf(
  objects: readonly WorldObject[],
  palette: ScenePalette,
  kits: AssetKits,
): WorldObject[] {
  const rule = OBJECTS.cloud
  return objects.flatMap((one): WorldObject[] => {
    const ret = one.holding?.ret
    if (ret === undefined || !Number.isFinite(ret) || ret >= 0) return []
    const depth = Math.min(1, -ret / rule.full)
    return [
      {
        object: kits.scenery.cloud({
          rain: depth >= rule.rain,
          color: mix(palette.CLAY.rock, palette.CLAY.slate, depth),
        }),
        cell: one.cell,
        lift: rule.lift,
        turn: 0,
        scale: rule.scale,
        shadow: rule.shadow,
        motion: rule.motion,
        pick: one.pick,
      },
    ]
  })
}

/**
 * 排出群島：一格陸地也沒有時是空的一批，只有格子、物件、橋與標籤，舞台畫一片海。
 * @param scene 世界的描述
 * @param world 排法的對照
 * @param palette 色票
 * @param kits 素材組
 * @param look 這一種檢視的地，clouds 為 true 時賠錢的那一檔上空有雨雲
 * @param tower 建燈塔的函式，燈塔站在中心島的海岸上
 * @returns 格子、物件、橋、風格的橋、標籤與沉下去的格子透出水面的強弱
 */
export function buildWorld(
  scene: WorldScene,
  world: WorldMapping,
  palette: ScenePalette,
  kits: AssetKits,
  look: WorldLook,
  tower: () => Group,
): WorldBatch {
  // 有價值的持倉才長成格子，負債的每一筆與總額由呼叫端交下來
  const used = new Map<string, IslandCell>()
  const tiles = (value: number): number => tilesOf(value, world.unit)
  const holdings = scene.holdings.filter((holding) => holding.value > 0)
  const loans = scene.loans

  // 中心島是對照指定的存放地，沒有指定時是第一個；每一個存放地長一座島
  const hubId = hubOf(scene.custodies, world)
  const grown = placeIslands(scene.custodies, holdings, world, used, tiles, hubId)

  // 分區：依角色、再依價值排序，每一檔依角度分到它的格數，格子記下它的那一檔與那一座島
  const islands = grown.map(({ custody, index, cells }): WorldIsland => {
    const island: WorldIsland = { custody, index, cells: [] }
    const mine = holdings
      .filter((holding) => holding.custody === custody.id)
      .sort(
        (one, other) =>
          world.roles.order.indexOf(one.role) - world.roles.order.indexOf(other.role) ||
          other.value - one.value,
      )
    const zone = sectorsOf(
      cells,
      mine.map((holding) => tiles(holding.value)),
    )
    island.cells = cells.flatMap((cell, at): WorldCell[] => {
      const holding = mine[zone[at] ?? 0]
      return holding ? [{ ...cell, holding, island, inland: 0, sunk: false, level: 0 }] : []
    })
    return island
  })
  const land = islands.flatMap((island) => island.cells)
  const byKey = new Map(land.map((cell) => [cellKeyOf(cell.q, cell.r), cell]))
  const at = (q: number, r: number): WorldCell | undefined => byKey.get(cellKeyOf(q, r))

  // 一格陸地也沒有時畫一片海；中心島那一座沒有格子時取第一座有格子的島
  const hub =
    islands.find((island) => island.custody.id === hubId && island.cells.length) ??
    islands.find((island) => island.cells.length)
  if (!land.length || !hub) return { cells: [], objects: [], bridges: [], labels: [] }

  // 離海的步數，之後決定沉格與台地
  islands.forEach((island) => {
    const steps = stepsOf(island.cells, at, (next) => !next || next.island !== island)
    island.cells.forEach((cell) => {
      cell.inland = steps.get(cell) ?? 0
    })
  })

  // 負債：依比例沉格，沉下去的格子再分給每一筆負債
  sink(holdings, scene.debt, world, land)
  owe(loans, land)

  // 台地：露出水面的格子重新算離水的步數，角色決定最高幾階，沉下去的格子是 -1
  islands.forEach((island) => {
    const dry = island.cells.filter((cell) => !cell.sunk)
    const steps = stepsOf(dry, at, (next) => !next || next.island !== island || next.sunk)
    terracesOf(dry, steps, (cell) => world.roles.cap[cell.holding.role] ?? 0).forEach(
      (level, index) => {
        const cell = dry[index]
        if (cell) cell.level = level
      },
    )
  })

  // 每一檔在同一個類別裡排第幾，決定地色往白或往深調多少
  const rank = new Map(
    holdings.map((holding) => [
      holding,
      holdings.filter((other) => other.class === holding.class).indexOf(holding),
    ]),
  )

  // 一格的顏色：檢視染負債的顏色時，沉下去而且分到負債的格子是那一筆負債的顏色，其餘是那一檔的地色，露出水面的往紙色淡 look.fade 成
  const colorAt = (cell: WorldCell): string => {
    if (cell.sunk && look.sunk && cell.loan != null) return loanToneOf(palette, world, cell.loan)
    return mix(
      colorOf(cell.holding, rank.get(cell.holding) ?? 0, world, palette),
      palette.PAPER,
      cell.sunk ? 0 : look.fade,
    )
  }

  // 交給舞台的格子：沉下去的階是 -1，選取的那一檔露出水面的格子帶 picked
  const cells = land.map((cell) => ({
    q: cell.q,
    r: cell.r,
    x: cell.x,
    y: cell.y,
    level: cell.sunk ? -1 : cell.level,
    color: colorAt(cell),
    region: `${cell.island.index}:${cell.holding.class}`,
    plot: holdings.indexOf(cell.holding),
    picked: Boolean(scene.picked) && cell.holding.id === scene.picked && !cell.sunk,
  }))

  // 物件
  const objects = placeObjects(scene, holdings, loans, world, palette, kits, tower, {
    land,
    hub,
    at,
    used,
  })
  return {
    cells,
    objects: look.clouds ? [...objects, ...cloudsOf(objects, palette, kits)] : objects,
    bridges: bridgesOf(islands, hub),
    bridge: kits.buildings.bridgeStyleOf(world.style),
    labels: labelsOf(islands, objects),
    seabed: look.sunk ? 'strong' : 'faint',
  }
}
