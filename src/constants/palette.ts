/** 色票：色系的色相與階的明度、彩度，顏色由它們在 sRGB 裡放得下的彩度算出 */

import type { Hue } from '@/types/ledger'

/** 色系：hue 是色相的角度，scale 是彩度的倍數，中性色是目標值的一小部分 */
export const HUES: Array<{ hue: number; name: Hue; scale?: number }> = [
  { name: 'red', hue: 26 },
  { name: 'orange', hue: 62 },
  { name: 'yellow', hue: 90 },
  { name: 'lime', hue: 128 },
  { name: 'green', hue: 160 },
  { name: 'teal', hue: 184 },
  { name: 'sky', hue: 229 },
  { name: 'blue', hue: 252 },
  { name: 'violet', hue: 296 },
  { name: 'pink', hue: 350 },
  { name: 'ink', hue: 237, scale: 0.16 },
]

/** 階：數字愈大愈深，l 是明度，c 是彩度的目標值 */
export const STEPS: Array<{ c: number; l: number; step: string }> = [
  { step: '50', l: 0.975, c: 0.02 },
  { step: '100', l: 0.945, c: 0.04 },
  { step: '200', l: 0.9, c: 0.065 },
  { step: '300', l: 0.83, c: 0.1 },
  { step: '400', l: 0.745, c: 0.13 },
  { step: '500', l: 0.66, c: 0.14 },
  { step: '600', l: 0.57, c: 0.15 },
  { step: '700', l: 0.48, c: 0.14 },
  { step: '800', l: 0.39, c: 0.12 },
  { step: '900', l: 0.3, c: 0.09 },
  { step: '950', l: 0.21, c: 0.06 },
]

/** 色相放不下彩度的目標值時，取它放得下的幾成 */
export const FIT = 0.9
