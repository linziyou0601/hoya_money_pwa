/** clay.ts 的測試：釋放一次性的幾何與材質、快取的鍵，與黏土工具的材質、幾何、基本形、擺放、組合、烘成一組與釋放 */

import {
  Box3,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { describe, expect, it, vi } from 'vitest'

import { fakePalette } from '@/__fixtures__/scenePalette'
import { CLAY } from '@/scene/settings'

import { bevelled, cacheKeyOf, clayOf, rankOf, release } from '../clay'

/**
 * 一個物件在世界裡的外框。
 * @param object 物件
 * @returns 外框
 */
function boundsOf(object: Mesh | Group): Box3 {
  object.updateMatrixWorld(true)
  return new Box3().setFromObject(object)
}

describe('clay.ts', () => {
  describe('release', () => {
    it('一次性的幾何、材質與貼圖 → 釋放；標了 cached 的 → 留著', () => {
      const [once, kept] = [vi.fn<() => void>(), vi.fn<() => void>()]
      const map = new Texture()
      const loose = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ map }))
      const shared = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
      shared.geometry.userData.cached = true
      shared.material.userData.cached = true
      for (const one of [loose.geometry, loose.material, map]) one.addEventListener('dispose', once)
      for (const one of [shared.geometry, shared.material]) one.addEventListener('dispose', kept)
      const holder = new Group()
      holder.add(loose, shared)
      release(holder)
      expect([once.mock.calls.length, kept.mock.calls.length]).toEqual([3, 0])
    })
  })

  describe('cacheKeyOf', () => {
    it('數字取到小數第五位 → 算法不同而相等的尺寸同一個鍵；字串與布林照寫', () => {
      expect(cacheKeyOf([0.1 + 0.2, 'a', true])).toBe('0.3,a,true')
      expect(cacheKeyOf([1 / 3, 2])).toBe('0.33333,2')
    })
  })

  describe('rankOf', () => {
    it('規模 → 取整數夾進範圍；超過 → 最大的序號；負的與 NaN → 0', () => {
      expect([rankOf(0, 3), rankOf(1.9, 3), rankOf(2, 3), rankOf(9, 3)]).toEqual([0, 1, 2, 2])
      expect([rankOf(-1, 3), rankOf(Number.NaN, 3), rankOf(5, 2)]).toEqual([0, 0, 1])
    })
  })

  describe('bevelled', () => {
    it('輪廓與直段長 → 沿 z 由 -bevel 擠到 depth + bevel，倒角收在輪廓之內', () => {
      const square = new Shape().moveTo(0, 0).lineTo(2, 0).lineTo(2, 2).lineTo(0, 2).closePath()
      const form = bevelled(square, 0.4, 0.1, { segments: 2, curve: 4 })
      form.computeBoundingBox()
      expect(form.boundingBox?.min.z).toBeCloseTo(-0.1)
      expect(form.boundingBox?.max.z).toBeCloseTo(0.5)
      expect(form.boundingBox?.max.x).toBeCloseTo(2)
    })
  })

  describe('clayOf', () => {
    it('同一種顏色與參數 → 同一個材質，標上 cached；黏土材質帶 CLAY.finish', () => {
      const tools = clayOf(fakePalette())
      const one = tools.clay('#ff0000')
      expect(tools.clay('#ff0000')).toBe(one)
      expect(tools.clay('#ff0000', { emissive: '#ffffff' })).not.toBe(one)
      expect(one).toBeInstanceOf(MeshStandardMaterial)
      expect([one.roughness, one.metalness, one.userData.cached]).toEqual([
        CLAY.finish.roughness,
        CLAY.finish.metalness,
        true,
      ])
      expect(tools.flat('#00ff00', { transparent: true })).toBeInstanceOf(MeshBasicMaterial)
      expect(tools.flat('#00ff00', { transparent: true })).toBe(
        tools.flat('#00ff00', { transparent: true }),
      )
    })

    it('固定色 → 色票的 CLAY', () => {
      const palette = fakePalette()
      expect(clayOf(palette).colors).toBe(palette.CLAY)
    })

    it('box → 圓角是最短邊乘上 CLAY.round，位置以底面為準，同樣的尺寸共用幾何', () => {
      const tools = clayOf(fakePalette())
      const box = tools.box(2, 4, 6, '#ffffff', 1, 2, 3)
      expect(box.geometry).toBeInstanceOf(RoundedBoxGeometry)
      expect(box.geometry).toBe(tools.box(2, 4, 6, '#000000').geometry)
      expect(box.position.toArray()).toEqual([1, 4, 3])
      const bounds = boundsOf(box)
      expect(bounds.min.y).toBeCloseTo(2)
      expect(bounds.max.y).toBeCloseTo(6)
    })

    it('bar → 不修圓角的長方塊，位置以底面為準', () => {
      const bar = clayOf(fakePalette()).bar(1, 2, 3, '#ffffff', 0, 5, 0)
      expect(bar.geometry).toBeInstanceOf(BoxGeometry)
      expect(bar.geometry).not.toBeInstanceOf(RoundedBoxGeometry)
      expect(bar.position.y).toBe(6)
    })

    it('shape → 同樣的類別名與參數共用一個幾何', () => {
      const tools = clayOf(fakePalette())
      const sphere = tools.shape('SphereGeometry', 1, 8, 6)
      expect(tools.shape('SphereGeometry', 1, 8, 6)).toBe(sphere)
      expect(sphere.getAttribute('position').count).toBe(9 * 7)
      expect(tools.shape('SphereGeometry', 1, 8, 7)).not.toBe(sphere)
    })

    it('extrude → 俯看的輪廓往上擠出，底面在 0，頂面在擠出的高', () => {
      const one = clayOf(fakePalette()).extrude(
        'square',
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ],
        3,
        '#ffffff',
      )
      const bounds = boundsOf(one)
      expect(bounds.min.y).toBeCloseTo(0)
      expect(bounds.max.y).toBeCloseTo(3)
      expect(bounds.max.x).toBeCloseTo(1)
    })

    it('profile → 沿 z 擠出、以 z = 0 為中心；沒有 key 時每一次是新的幾何，有 key 時共用', () => {
      const tools = clayOf(fakePalette())
      const outline: Array<[number, number]> = [
        [0, 0],
        [4, 0],
        [4, 1],
        [0, 1],
      ]
      const once = tools.profile(undefined, outline, 2, 1, '#ffffff')
      const bounds = boundsOf(once)
      expect([bounds.min.z, bounds.max.z].map((z) => Number(z.toFixed(5)))).toEqual([-1, 1])
      expect(tools.profile(undefined, outline, 2, 1, '#ffffff').geometry).not.toBe(once.geometry)
      expect(tools.profile('band', outline, 2, 1, '#ffffff').geometry).toBe(
        tools.profile('band', outline, 2, 1, '#000000').geometry,
      )
    })

    it('plate → 平放的薄板，位置以底面為準', () => {
      const bounds = boundsOf(clayOf(fakePalette()).plate(4, 0.2, 2, '#ffffff', 0, 1, 0))
      expect(bounds.min.y).toBeCloseTo(1)
      expect(bounds.max.y).toBeCloseTo(1.2)
      expect(bounds.max.x).toBeCloseTo(2)
    })

    it('cylinder → 繞軸轉出的圓柱，位置以底面為準；上半徑是 0 時頂是尖端', () => {
      const tools = clayOf(fakePalette())
      const column = tools.cylinder(1, 1, 4, '#ffffff', 0, 2, 0, 12)
      const bounds = boundsOf(column)
      expect([bounds.min.y, bounds.max.y].map((y) => Number(y.toFixed(5)))).toEqual([2, 6])
      expect(column.geometry.getAttribute('position').count % 13).toBe(0)
      const cone = tools.cylinder(0, 1, 2, '#ffffff')
      const top = boundsOf(cone).max
      expect(top.y).toBeCloseTo(2)
    })

    it('ball → 二十面體細分的球，位置是球心', () => {
      const ball = clayOf(fakePalette()).ball(2, '#ffffff', 1, 1, 1, 1)
      expect(ball.position.toArray()).toEqual([1, 1, 1])
      expect(boundsOf(ball).max.y).toBeCloseTo(3)
    })

    it('ring → 圓環轉 sweep；給了材質時用它', () => {
      const tools = clayOf(fakePalette())
      const skin = new MeshBasicMaterial()
      const ring = tools.ring(1, 0.1, '#ffffff', Math.PI, skin)
      expect(ring.material).toBe(skin)
      expect(tools.ring(1, 0.1, '#ffffff').material).toBe(tools.clay('#ffffff'))
    })

    it('gable → 雙坡屋頂，底在 y，屋脊高 height', () => {
      const bounds = boundsOf(clayOf(fakePalette()).gable(4, 6, 2, '#ffffff', 1))
      expect(bounds.min.y).toBeCloseTo(1)
      expect(bounds.max.y).toBeCloseTo(3)
      expect([bounds.min.z, bounds.max.z].map((z) => Number(z.toFixed(5)))).toEqual([-3, 3])
    })

    it('sheet → 頂面與底面的格網加上側帶，頂面依起伏', () => {
      const sheet = clayOf(fakePalette()).sheet('wave', 4, 2, 0.5, (x) => x, '#ffffff', [4, 2])
      const form = sheet.geometry
      expect(form.getAttribute('position').count).toBe(2 * 5 * 3 + (4 + 2) * 2 * 4)
      expect(form.index?.count).toBe(2 * 4 * 2 * 6 + (4 + 2) * 2 * 6)
      const bounds = boundsOf(sheet)
      expect([bounds.min.y, bounds.max.y]).toEqual([-2.5, 2])
    })

    it('tube → 每一個點分 CLAY.tube 段的圓管；沒有 key 時每一次是新的幾何', () => {
      const tools = clayOf(fakePalette())
      const points: Array<[number, number, number]> = [
        [0, 0, 0],
        [1, 1, 0],
        [2, 0, 0],
      ]
      const tube = tools.tube(undefined, points, 0.1, '#ffffff', 5)
      expect(tube.geometry.getAttribute('position').count).toBe(
        (points.length * CLAY.tube + 1) * (5 + 1),
      )
      expect(tools.tube(undefined, points, 0.1, '#ffffff').geometry).not.toBe(tube.geometry)
    })

    it('strut → 原點在兩端的中點，方桿轉到兩端的方向', () => {
      const strut = clayOf(fakePalette()).strut([0, 0, 0], [2, 0, 0], 0.2, '#ffffff')
      expect(strut.position.toArray()).toEqual([1, 0, 0])
      const bounds = boundsOf(strut)
      expect(bounds.min.x).toBeCloseTo(0)
      expect(bounds.max.x).toBeCloseTo(2)
    })

    it('paneSpots → 左右以整排的中心置中，由下往上排', () => {
      expect(clayOf(fakePalette()).paneSpots(3, 2, 1, 2)).toEqual([
        [-1, 0],
        [0, 0],
        [1, 0],
        [-1, 2],
        [0, 2],
        [1, 2],
      ])
    })

    it('windows → 貼在 z 上的每一扇窗，沒有顏色時是固定色的窗；sideWindows → 轉到朝 +x，排列沿 z', () => {
      const palette = fakePalette()
      const tools = clayOf(palette)
      const panes = tools.windows(2, 1, 0.2, 0.3, 1, 0.5, 1, 1)
      expect(panes.map((pane) => pane.position.toArray())).toEqual([
        [-0.5, 0.65, 1],
        [0.5, 0.65, 1],
      ])
      expect(panes[0]?.material).toBe(tools.clay(palette.CLAY.window))
      const side = tools.sideWindows(2, 1, 0.2, 0.3, 1, 0.5, 1, 1)
      expect(side.map((pane) => pane.position.toArray())).toEqual([
        [1, 0.65, -0.5],
        [1, 0.65, 0.5],
      ])
      expect(side[0]?.rotation.y).toBeCloseTo(Math.PI / 2)
    })

    it('put → 擺到位置，交出同一個物件', () => {
      const one = new Group()
      expect(clayOf(fakePalette()).put(one, 1, 2, 3)).toBe(one)
      expect(one.position.toArray()).toEqual([1, 2, 3])
    })

    it('group → 巢狀的陣列攤平依序加入，空值略過', () => {
      const [a, b, c] = [new Group(), new Group(), new Group()]
      const holder = clayOf(fakePalette()).group(a, [undefined, [b, false]], c)
      expect(holder.children).toEqual([a, b, c])
    })

    it('lamp → 不受光的材質，亮度 0 是暗灰、1 是金色，同一個亮度共用一個材質', () => {
      const palette = fakePalette()
      const tools = clayOf(palette)
      expect(tools.lamp(0).color.getHexString()).toBe(
        new MeshBasicMaterial({ color: palette.CLAY.rock }).color.getHexString(),
      )
      expect(tools.lamp(1).color.getHexString()).toBe(
        new MeshBasicMaterial({ color: palette.CLAY.gold }).color.getHexString(),
      )
      expect(tools.lamp(0.5)).toBe(tools.lamp(0.5))
    })

    it('halo → 亮度 0 沒有光暈；亮著時是 y 高處一圈透明的球，愈亮愈大、愈不透明', () => {
      const tools = clayOf(fakePalette())
      expect(tools.halo(0, 1)).toBeUndefined()
      const [dim, bright] = [tools.halo(0.25, 1.08), tools.halo(1, 1.08)]
      expect(bright?.position.y).toBe(1.08)
      expect(bright?.material instanceof MeshBasicMaterial && bright.material.transparent).toBe(
        true,
      )
      const radius = (mesh: Mesh | undefined): number => boundsOf(mesh ?? new Mesh()).max.x
      expect(radius(bright)).toBeGreaterThan(radius(dim))
      const opacity = (mesh: Mesh | undefined): number =>
        mesh?.material instanceof MeshBasicMaterial ? mesh.material.opacity : 0
      expect(opacity(bright)).toBeGreaterThan(opacity(dim))
    })

    it('bake → 小零件依材質接成網格，大的零件留著，位置換算成相對於 holder', () => {
      const tools = clayOf(fakePalette())
      const ball = tools.ball(1, '#ff0000', 0, 5, 0, 3)
      const holder = tools.group(
        tools.bar(1, 1, 1, '#ff0000', 2, 0, 0),
        tools.bar(1, 1, 1, '#ff0000', -2, 0, 0),
        tools.bar(1, 1, 1, '#0000ff', 0, 0, 0),
        ball,
      )
      holder.position.set(10, 0, 0)
      tools.bake(holder, 36)
      const baked = holder.children.filter((child) => child instanceof Mesh && child !== ball)
      expect(holder.children.includes(ball)).toBe(true)
      expect(baked.length).toBe(2)
      const red = baked.find((one) => one instanceof Mesh && one.material === tools.clay('#ff0000'))
      const position = red instanceof Mesh ? red.geometry.getAttribute('position') : undefined
      expect(position?.count).toBe(72)
      const bounds = position ? new Box3().setFromBufferAttribute(position) : undefined
      expect(bounds?.min.x).toBeCloseTo(-2.5)
      expect(bounds?.max.x).toBeCloseTo(2.5)
    })

    it('dispose → 釋放每一個快取的材質與幾何', () => {
      const tools = clayOf(fakePalette())
      const box = tools.box(1, 1, 1, '#ffffff')
      const glow = tools.flat('#ffffff')
      const done = vi.fn<() => void>()
      for (const one of [box.geometry, tools.clay('#ffffff'), glow])
        one.addEventListener('dispose', done)
      tools.dispose()
      expect(done).toHaveBeenCalledTimes(3)
    })
  })
})
