/** 色票：由 src/constants/palette.ts 的色系與階算出每一個顏色，寫進 src/assets/main.css 的「色票」那一段；加上 --check 時只比對，不同時失敗 */

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { FIT, HUES, STEPS } from '../src/constants/palette.ts'
import { ROOT } from './sources.ts'

/** 寫到哪裡 */
const OUTPUT = join(ROOT, 'src', 'assets', 'main.css')

/** 那一段的開頭 */
const START = '  /* 色票：開始。這一段由 scripts/buildPalette.ts 寫入，不手改 */\n'

/** 那一段的結尾 */
const END = '\n  /* 色票：結束 */'

/** 找最大的彩度時對半切幾次 */
const HALVINGS = 40

/** 找最大的彩度時的上限 */
const CHROMA_LIMIT = 0.4

/**
 * oklch 換成線性的 sRGB。
 * @param l 明度，0 到 1
 * @param c 彩度
 * @param h 色相的角度
 * @returns 紅、綠、藍，在 sRGB 裡時每一個都在 0 到 1
 */
function linearOf(l: number, c: number, h: number): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ]
}

/**
 * 那個明度與色相在 sRGB 裡放得下的最大彩度。
 * @param l 明度
 * @param h 色相的角度
 * @returns 最大的彩度
 */
function maxChroma(l: number, h: number): number {
  let lo = 0
  let hi = CHROMA_LIMIT
  for (let i = 0; i < HALVINGS; i++) {
    const mid = (lo + hi) / 2
    if (linearOf(l, mid, h).every((x) => x >= 0 && x <= 1)) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * 色票的那一段：每一個色系的每一階一行。彩度是那一階的目標值，色相放不下時取放得下的幾成，無條件捨去到小數三位。
 * @returns 那一段的文字
 */
function blockOf(): string {
  return HUES.flatMap(({ hue, name, scale }) =>
    STEPS.map(({ c, l, step }) => {
      const chroma = Math.floor(Math.min(c, FIT * maxChroma(l, hue)) * (scale ?? 1) * 1000) / 1000
      return `  --color-${name}-${step}: oklch(${l} ${chroma} ${hue});`
    }),
  ).join('\n')
}

/**
 * 寫入或比對色票的那一段。
 * @throws 樣式表裡找不到那一段時
 */
function main(): void {
  const css = readFileSync(OUTPUT, 'utf8')
  const i = css.indexOf(START)
  const j = css.indexOf(END)
  if (i < 0 || j < 0) throw new Error('main.css has no palette block')
  const next = css.slice(0, i + START.length) + blockOf() + css.slice(j)

  // 比對：和算出來的不同時失敗
  if (process.argv.includes('--check')) {
    if (next !== css) {
      console.log('色票：main.css 的色票和算出來的不同，執行 node scripts/buildPalette.ts')
      process.exitCode = 1
    } else console.log('色票：和算出來的相同')
    return
  }
  writeFileSync(OUTPUT, next)
  console.log(`色票：寫入 ${HUES.length * STEPS.length} 個顏色`)
}

// 執行
main()
