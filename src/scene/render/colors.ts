/** 顏色的換算與場景的色票：十六進位的顏色與位元組之間的換算、由收到的顏色算出另一個顏色，與讀出頁面上的顏色變數換成場景用的色票；顏色都是 #rrggbb，位元組是 0 到 255 */

import type {
  Camel,
  ClayTone,
  FigureTone,
  PlotTint,
  Rgb,
  ScenePalette,
  SeaTone,
} from '@/types/scene'
import type { SkyName } from '@/types/screen'

import { PALETTE, SKY } from '@/scene/settings'

/** sRGB 的轉換曲線，取自 IEC 61966-2-1：暗部在 knee 以下是斜率 slope 的直線，其餘是 gamma 次方的曲線，kneeLinear 是 knee 換成線性光的位置 */
export const SRGB = {
  gamma: 2.4,
  knee: 0.04045,
  kneeLinear: 0.0031308,
  offset: 0.055,
  slope: 12.92,
} as const

/** 水面在每一個時刻的顏色的名稱，變數是 --color-{顏色}-{時刻}，水面的著色器以同樣的名稱收 */
export const SEA_TONES: SeaTone[] = ['deep', 'sea', 'shallow', 'glint', 'foam', 'sand', 'wet']

/** 同一個類別裡每一檔持倉的深淺，依序取用，超過時從頭循環；淺與深交錯，相鄰的兩檔才分得開 */
const PLOT_TINTS: PlotTint[] = [
  ['light', 0],
  ['light', 0.34],
  ['dark', 0.1],
  ['light', 0.18],
  ['dark', 0.18],
]

/** 黏土的固定色，依序讀出 --color-clay-* */
const CLAY_TONES: ClayTone[] = [
  'wall',
  'wall-shade',
  'trim',
  'window',
  'glass',
  'wood',
  'wood-dark',
  'trunk',
  'leaf-1',
  'leaf-2',
  'leaf-3',
  'rock',
  'metal',
  'ink',
  'coral',
  'amber',
  'gold',
  'teal',
  'blue',
  'terracotta',
  'brick',
  'slate',
  'verdigris',
  'adobe',
  'concrete',
]

/** 角色的固定色，依序讀出 --color-figure-*：每個物種的毛色、淺色與部件的顏色，眼睛、腮紅、鼻與嘴，螢幕與螢幕的光，與衣服、頭飾與道具的顏色 */
const FIGURE_TONES: FigureTone[] = [
  'otter',
  'otter-light',
  'bear',
  'bear-light',
  'penguin',
  'penguin-light',
  'owl',
  'owl-light',
  'robot',
  'robot-joint',
  'screen',
  'glow',
  'beak',
  'eye',
  'cheek',
  'nose',
  'daily',
  'rain',
  'sailor',
  'sailor-trim',
  'tie',
  'work',
  'work-strap',
  'cat',
  'cat-light',
  'iris',
  'fox',
  'fox-light',
  'rabbit',
  'rabbit-light',
  'panda',
  'panda-dark',
  'turtle',
  'turtle-light',
  'turtle-shell',
  'winter',
  'scarf',
  'festive',
  'suit',
  'space',
  'beret',
  'piggy',
  'pouch',
  'can',
]

/**
 * 一個通道由 sRGB 換成線性光。
 * @param byte 0 到 255
 * @returns 0 到 1 的線性光
 */
function linearOf(byte: number): number {
  const value = byte / 255
  return value <= SRGB.knee
    ? value / SRGB.slope
    : ((value + SRGB.offset) / (1 + SRGB.offset)) ** SRGB.gamma
}

/**
 * 一個通道由線性光換回 sRGB。
 * @param light 線性光，超出 0 到 1 時夾回範圍
 * @returns 0 到 255
 */
function byteOf(light: number): number {
  const value = Math.min(1, Math.max(0, light))
  return (
    (value <= SRGB.kneeLinear
      ? value * SRGB.slope
      : (1 + SRGB.offset) * value ** (1 / SRGB.gamma) - SRGB.offset) * 255
  )
}

/**
 * 連字號的名稱寫成小駝峰，當作色票的鍵。
 * @param name 名稱
 * @returns 小駝峰的名稱
 */
function camel<S extends string>(name: S): Camel<S>
function camel(name: string): string {
  return name.replace(/-(\w)/gu, (_, letter: string) => letter.toUpperCase())
}

/**
 * 每一個鍵都有值的一份對照。
 * @param map 對照
 * @param keys 每一個鍵
 * @returns 每一個鍵都有值時是 true
 */
function isComplete<K extends string, V>(
  map: Partial<Record<K, V>>,
  keys: readonly K[],
): map is Record<K, V> {
  return keys.every((key) => map[key] !== undefined)
}

/**
 * 一串鍵與值寫成一份對照。
 * @param entries 每一個鍵與它的值
 * @returns 對照
 * @throws 有鍵沒有值時
 */
function recordOf<K extends string, V>(entries: Array<[K, V]>): Record<K, V> {
  const map: Partial<Record<K, V>> = {}
  for (const [key, value] of entries) map[key] = value
  if (
    !isComplete(
      map,
      entries.map(([key]) => key),
    )
  )
    throw new Error('incomplete record')
  return map
}

/**
 * 一個顏色的紅、綠、藍的位元組。
 * @param hex 顏色
 * @returns 紅、綠、藍，各是 0 到 255
 */
export function bytesOf(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16)
  return [value >> 16, (value >> 8) & 255, value & 255]
}

/**
 * 紅、綠、藍的位元組寫成顏色。
 * @param bytes 紅、綠、藍，可以有小數
 * @returns 顏色，每一個通道四捨五入成兩位的十六進位
 */
export function hexOf(bytes: readonly number[]): string {
  return `#${bytes.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`
}

/**
 * 起點與終點的顏色之間照比例取一個顏色，紅、綠、藍各自線性內插，畫面上的深淺變化均勻，陸地的資料色用它。
 * @param from 起點的顏色
 * @param to 終點的顏色
 * @param ratio 由起點往終點走幾成，0 是起點，1 是終點
 * @returns 內插出的顏色
 */
export function mix(from: string, to: string, ratio: number): string {
  const end = bytesOf(to)
  return hexOf(bytesOf(from).map((value, channel) => value + ((end[channel] ?? 0) - value) * ratio))
}

/**
 * 起點與終點的顏色之間照比例取一個顏色，在線性光裡內插，和材質受光的算法相同，燈塔的燈照亮度混色時用它。
 * @param from 起點的顏色
 * @param to 終點的顏色
 * @param ratio 由起點往終點走幾成，超出 0 到 1 時夾回範圍
 * @returns 內插出的顏色
 */
export function blend(from: string, to: string, ratio: number): string {
  const end = bytesOf(to).map(linearOf)
  const amount = Math.min(1, Math.max(0, ratio))
  return hexOf(
    bytesOf(from)
      .map(linearOf)
      .map((value, channel) => byteOf(value + ((end[channel] ?? 0) - value) * amount)),
  )
}

/**
 * 一個顏色的線性光乘上一個倍數，小於 1 變深、大於 1 變淺，色相不變，黏土素材的陰面與亮面用它。
 * @param hex 顏色
 * @param factor 倍數
 * @returns 乘過的顏色，超出範圍的通道夾回
 */
export function shade(hex: string, factor: number): string {
  return hexOf(bytesOf(hex).map((value) => byteOf(linearOf(value) * factor)))
}

/**
 * 讀出色票：讀呼叫當下套用在頁面上的變數，暫時在 body 放一個元素讓瀏覽器解出顏色，再以一個像素的畫布換成十六進位，讀完就移除。
 * @returns 場景的色票；變數沒有定義時那一個顏色是 body 的字的顏色
 * @throws 瀏覽器給不出畫布的 2D 繪圖時
 */
export function paletteOf(): ScenePalette {
  const style = getComputedStyle(document.documentElement)
  const probe = document.body.appendChild(document.createElement('i'))
  const ink = Object.assign(document.createElement('canvas'), { height: 1, width: 1 }).getContext(
    '2d',
    { willReadFrequently: true },
  )
  if (!ink) throw new Error('no 2d canvas')

  // 一個顏色變數：瀏覽器解出變數指向的顏色，塗到一個像素的畫布上再讀回 sRGB 的位元組
  const read = (name: string): string => {
    probe.style.color = `var(${name})`
    ink.fillStyle = getComputedStyle(probe).color
    ink.fillRect(0, 0, 1, 1)
    const [red = 0, green = 0, blue = 0] = ink.getImageData(0, 0, 1, 1).data
    return hexOf([red, green, blue])
  }

  // 一組依序編號的顏色變數，取有定義的
  const numbered = (prefix: string): string[] =>
    Array.from({ length: PALETTE.numbered }, (_, number) => `${prefix}${number + 1}`)
      .filter((name) => style.getPropertyValue(name).trim())
      .map(read)

  // 往淺調的終點是紙色，往深調的終點是 --color-ink-600
  const paper = read('--color-paper')
  const ink600 = read('--color-ink-600')
  const phases: SkyName[] = SKY.phases.map((phase) => phase.name)
  const palette: Omit<ScenePalette, 'tone'> = {
    BORDER: read('--color-border'),
    BRIDGE: read('--color-bridge'),
    CLAY: recordOf(CLAY_TONES.map((name) => [camel(name), read(`--color-clay-${name}`)])),
    FIGURE: recordOf(FIGURE_TONES.map((name) => [camel(name), read(`--color-figure-${name}`)])),
    FOCUS: read('--color-focus'),
    LANDS: numbered('--color-land-'),
    LIGHT: {
      ground: read('--color-light-ground'),
      sky: read('--color-light-sky'),
      sun: read('--color-light-sun'),
    },
    PAPER: paper,
    PLOTS: PLOT_TINTS.map(([toward, amount]) => [toward === 'light' ? paper : ink600, amount]),
    SKIES: recordOf(
      phases.map((phase) => [
        phase,
        recordOf(SEA_TONES.map((name) => [name, read(`--color-${name}-${phase}`)])),
      ]),
    ),
  }
  probe.remove()

  // 呼叫端照名稱要的顏色讀過一次就記住，第一次要這個名稱時把暫時的元素放回頁面讀一次
  const tones = new Map<string, string>()
  const tone = (name: string | null): string => {
    if (!name) return palette.PAPER
    let value = tones.get(name)
    if (value === undefined) {
      document.body.append(probe)
      value = read(name)
      tones.set(name, value)
      probe.remove()
    }
    return value
  }
  return { ...palette, tone }
}
