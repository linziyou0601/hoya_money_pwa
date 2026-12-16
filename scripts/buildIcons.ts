/** 圖示的資料：把 Phosphor 的線條與實心的圖示寫成 src/assets/icons/phosphor.json，每一個圖示是幾段路徑 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { ROOT } from './sources.ts'

/** 一段路徑：SVG 的 d 與選填的 fill-rule */
interface PathData {
  /** 路徑 */
  d: string
  /** 填色的規則 */
  fillRule?: string
}

/** 套件的位置 */
const PACKAGE = join(ROOT, 'node_modules', '@phosphor-icons', 'core')

/** 變體對到套件裡的哪一種粗細：線條是 bold、實心是 fill */
const VARIANTS = { fill: 'fill', line: 'bold' }

/** 寫到哪裡 */
const OUTPUT = join(ROOT, 'src', 'assets', 'icons', 'phosphor.json')

/**
 * 讀一個 SVG 裡的每一段路徑。
 * @param svg SVG 的原始碼
 * @returns 每一段路徑
 */
function pathsOf(svg: string): PathData[] {
  return [...svg.matchAll(/<path([^>]*)\/?>/g)].map(([, attrs = '']) => {
    const d = /\sd="([^"]+)"/.exec(attrs)?.[1] ?? ''
    const fillRule = /\sfill-rule="([^"]+)"/.exec(attrs)?.[1]
    return fillRule ? { d, fillRule } : { d }
  })
}

/**
 * 讀一種粗細的每一個圖示。
 * @param weight 套件裡的粗細
 * @returns 名稱 → 路徑
 */
function shapesOf(weight: string): Record<string, PathData[]> {
  const dir = join(PACKAGE, 'assets', weight)
  const suffix = new RegExp(`(-${weight})?\\.svg$`)
  return Object.fromEntries(
    readdirSync(dir)
      .sort()
      .map((file) => [file.replace(suffix, ''), pathsOf(readFileSync(join(dir, file), 'utf8'))]),
  )
}

/**
 * 讀套件、寫成一份 JSON。
 * @returns 寫完時完成
 */
async function main(): Promise<void> {
  const { icons } = await import('@phosphor-icons/core')
  const version: unknown = JSON.parse(readFileSync(join(PACKAGE, 'package.json'), 'utf8')).version
  const meta = icons
    .map((icon) => ({
      categories: icon.categories,
      name: icon.name,
      tags: icon.tags.filter((t) => !t.startsWith('*')),
    }))
    .sort((a, b) => (a.name < b.name ? -1 : 1))
  const shapes = { fill: shapesOf(VARIANTS.fill), line: shapesOf(VARIANTS.line) }
  writeFileSync(OUTPUT, `${JSON.stringify({ box: 256, meta, set: 'ph', shapes, version })}\n`)
  console.log(`phosphor.json：${meta.length} 個圖示`)
}

// 執行
await main()
