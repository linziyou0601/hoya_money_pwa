/** 測試存在的檢查：該有單元測試的檔都有、每一頁都有端對端測試、沒有對不到檔的測試 */

import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { listFiles, report, ROOT } from './sources.ts'

/** 每一個檔都要有單元測試的資料夾 */
const UNIT = [
  'src/utils',
  'src/constants',
  'src/services',
  'src/stores',
  'src/composables',
  'src/components',
  'mcp/src',
]

/**
 * 一個檔的單元測試的路徑。
 * @param path 相對於 repo 根目錄的路徑
 * @returns 同一個資料夾的 __tests__ 底下同名的 .spec.ts
 */
function specOf(path: string): string {
  const base = (path.split('/').at(-1) ?? '').replace(/\.(ts|vue)$/, '')
  return join(dirname(path), '__tests__', `${base}.spec.ts`)
}

/** 列出每一個問題，印出來 */
function main(): void {
  const problems: string[] = []
  const sources = listFiles(['src', 'mcp/src'], ['.ts', '.vue']).filter(
    (p) => !p.includes('__tests__/'),
  )

  // 該有單元測試的檔
  for (const path of sources.filter((p) => UNIT.some((u) => p.startsWith(`${u}/`)))) {
    if (!existsSync(join(ROOT, specOf(path)))) problems.push(`${path} 沒有單元測試 ${specOf(path)}`)
  }

  // 每一頁的端對端測試
  for (const path of sources.filter((p) => p.startsWith('src/views/'))) {
    const spec = `e2e/${(path.split('/').at(-1) ?? '').replace(/\.vue$/, '')}.spec.ts`
    if (!existsSync(join(ROOT, spec))) problems.push(`${path} 沒有端對端測試 ${spec}`)
  }

  // 每一個單元測試都對得到被測的檔
  for (const spec of listFiles(['src', 'mcp/src'], ['.spec.ts'])) {
    const base = join(
      dirname(dirname(spec)),
      (spec.split('/').at(-1) ?? '').replace(/\.spec\.ts$/, ''),
    )
    if (!['.ts', '.vue'].some((x) => existsSync(join(ROOT, base + x))))
      problems.push(`${spec} 對不到被測的檔`)
  }

  // 印出問題
  report('測試', problems, sources.length)
}

// 執行
main()
