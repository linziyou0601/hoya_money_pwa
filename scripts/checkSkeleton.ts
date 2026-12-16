/** 骨架比對：同一個資料夾的每一個檔，宣告的種類照固定的順序，用到的種類都是範本有的，測試檔每一個匯出的函式一個 describe，順序和被測的檔相同 */

import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import ts from 'typescript'

import {
  listFiles,
  readSource,
  report,
  ROOT,
  rootsFromArgs,
  SCOPE,
  type Source,
} from './sources.ts'

/** 一個頂層的敘述是哪一種 */
export type Part =
  | 'computed'
  | 'const'
  | 'export-const'
  | 'export-function'
  | 'export-type'
  | 'function'
  | 'import'
  | 'lifecycle'
  | 'macro'
  | 'state'
  | 'statement'
  | 'type'
  | 'use'

/** .ts 的順序 */
const TS_ORDER: Part[] = [
  'import',
  'export-type',
  'type',
  'export-const',
  'const',
  'state',
  'function',
  'export-function',
  'statement',
]

/** .vue 的 script setup 的順序 */
const VUE_ORDER: Part[] = [
  'import',
  'type',
  'macro',
  'const',
  'use',
  'state',
  'computed',
  'function',
  'lifecycle',
]

/** 範本：資料夾 → 那個資料夾的範本，用到的種類是範本的聯集，資料夾裡有程式時要有一列 */
const EXEMPLARS: Record<string, string[]> = {
  'mcp/src': ['mcp/src/server.ts', 'mcp/src/main.ts'],
  scripts: ['scripts/sources.ts', 'scripts/checkWords.ts'],
  'src/scene': ['src/scene/settings.ts'],
  'src/scene/assets': ['src/scene/assets/station.ts'],
  'src/scene/render': ['src/scene/render/colors.ts', 'src/scene/render/hex.ts'],
  'src/scene/world': ['src/scene/world/islands.ts'],
  'src/components/base/badge': ['src/components/base/badge/BaseBadge.vue'],
  'src/components/base/chart': ['src/components/base/chart/BaseLegend.vue'],
  'src/components/base/container': ['src/components/base/container/BaseCard.vue'],
  'src/components/base/control': ['src/components/base/control/BaseButton.vue'],
  'src/components/base/formula': ['src/components/base/formula/BaseCaret.vue'],
  'src/components/base/icon': ['src/components/base/icon/BaseIcon.vue'],
  'src/components/base/list': ['src/components/base/list/BaseHeading.vue'],
  'src/components/base/menu': ['src/components/base/menu/BaseToast.vue'],
  'src/components/base/table': ['src/components/base/table/BaseTable.vue'],
  'src/components/base/navigation': ['src/components/base/navigation/BaseNavItem.vue'],
  'src/components/scene': [
    'src/components/scene/SceneThumb.vue',
    'src/components/scene/SceneArt.vue',
  ],
  'src/components/base/label': [
    'src/components/base/label/BaseText.vue',
    'src/components/base/label/BaseFractions.vue',
  ],
  'src/composables': ['src/composables/useIcons.ts'],
  'src/constants': ['src/constants/markets.ts', 'src/constants/cards.ts'],
  'src/locales': ['src/locales/index.ts'],
  'src/locales/en': ['src/locales/zh-TW/common.ts', 'src/locales/zh-TW/index.ts'],
  'src/locales/zh-CN': ['src/locales/zh-TW/common.ts', 'src/locales/zh-TW/index.ts'],
  'src/locales/zh-TW': ['src/locales/zh-TW/common.ts', 'src/locales/zh-TW/index.ts'],
  'src/locales/en/handbook': ['src/locales/zh-TW/common.ts', 'src/locales/zh-TW/index.ts'],
  'src/locales/zh-CN/handbook': ['src/locales/zh-TW/common.ts', 'src/locales/zh-TW/index.ts'],
  'src/locales/zh-TW/handbook': ['src/locales/zh-TW/common.ts', 'src/locales/zh-TW/index.ts'],
  'src/types': ['src/types/ledger.ts'],
  'src/utils/file': ['src/utils/file/hash.ts'],
  'src/utils/lens': ['src/utils/lens/match.ts'],
  'src/utils/ledger': [
    'src/utils/ledger/minor.ts',
    'src/utils/ledger/message.ts',
    'src/utils/ledger/date.ts',
  ],
  'src/utils/parts': ['src/utils/parts/format.ts'],
  'src/components/blocks': [
    'src/components/blocks/ActionButton.vue',
    'src/components/blocks/TheScreen.vue',
  ],
  'src/components/cards': ['src/components/cards/NumberCard.vue'],
  'src/components/fields': [
    'src/components/fields/ChoiceSwitch.vue',
    'src/components/fields/LookPicker.vue',
  ],
  'src/components/flows': ['src/components/flows/HowFlow.vue'],
  'src/components/formula': ['src/components/formula/FormulaKeys.vue'],
  'src/components/pickers': ['src/components/pickers/ReplayBar.vue'],
  'src/components/results': ['src/components/results/ResultTable.vue'],
  'src/components/pages': [
    'src/components/pages/SiteFrame.vue',
    'src/components/pages/PageFrame.vue',
  ],
  'src/components/rows': ['src/components/rows/ListRow.vue'],
  'src/components/sections': [
    'src/components/sections/SectionPress.vue',
    'src/components/sections/SectionBoard.vue',
  ],
  'src/components/sheet': ['src/components/sheet/EndRows.vue'],
  'src/services': ['src/services/deviceStore.ts'],
  'src/services/plugs': ['src/services/plugs/frankfurter.ts'],
  'src/services/spaces': ['src/services/spaces/browser.ts'],
  'src/stores': ['src/stores/app.ts'],
  'src/utils/pages': ['src/utils/pages/seeds.ts', 'src/utils/pages/sheet.ts'],
  'src/views': ['src/views/LegalView.vue', 'src/views/AppView.vue', 'src/views/HomeView.vue'],
  'src/utils/blocks': ['src/utils/blocks/sections.ts'],
  'src/utils/widgets': ['src/utils/widgets/shared.ts'],
  'src/utils/world': ['src/utils/world/ladder.ts'],
  'src/utils/write': ['src/utils/write/rule.ts'],
}

/** 不比骨架的資料夾：框架的入口、設定與只有一個檔的地方 */
const EXEMPT = new Set(['.', 'e2e', 'mcp', 'src', 'src/router', 'src/assets', 'src/__fixtures__'])

/** 呼叫的名稱 → 種類 */
const CALLS: Array<[RegExp, Part]> = [
  [/^define(Options|Props|Emits|Model|Slots)$|^withDefaults$/, 'macro'],
  [/^(ref|shallowRef|reactive|shallowReactive)$/, 'state'],
  [/^computed$/, 'computed'],
  [/^use[A-Z]/, 'use'],
  [
    /^(watch|watchEffect|watchPostEffect|onMounted|onBeforeUnmount|onUnmounted|onUpdated|provide)$/,
    'lifecycle',
  ],
]

/**
 * 一個呼叫的函式名稱，withDefaults(defineProps()) 取外層的。
 * @param node 運算式
 * @returns 函式的名稱，呼叫的對象沒有名稱時是空字串
 */
function calledName(node: ts.Node | undefined): string {
  if (!node || !ts.isCallExpression(node)) return ''
  return ts.isIdentifier(node.expression) ? node.expression.text : ''
}

/**
 * 骨架的順序與範本沒有的種類。
 * @param source 讀好的檔
 * @param exemplar 範本的骨架，測試檔沒有
 * @returns 順序不對與範本沒有的種類
 */
function orderProblems(source: Source, exemplar: Part[] | undefined): string[] {
  const order = source.path.endsWith('.vue') ? VUE_ORDER : TS_ORDER
  const skeleton = skeletonOf(source)
  const problems: string[] = []
  const ranks = skeleton.map((p) => order.indexOf(p))
  if (ranks.some((r, i) => i > 0 && r < (ranks[i - 1] ?? 0))) {
    problems.push(`${source.path}:1 宣告的順序：${skeleton.join(' → ')}，要照 ${order.join(' → ')}`)
  }
  const extra = exemplar ? skeleton.filter((p) => !exemplar.includes(p)) : []
  if (extra.length) problems.push(`${source.path}:1 範本沒有的種類：${extra.join('、')}`)
  return problems
}

/**
 * 測試檔裡面一層的 describe，要照被測的檔匯出的函式與順序。
 * @param source 讀好的檔
 * @returns 對不上時一個問題，端對端測試與被測的檔沒有 .ts 時是空的
 */
function mirrorProblems(source: Source): string[] {
  const tree = source.tree
  if (!tree || !source.path.includes('__tests__/')) return []
  const tested = join(
    dirname(dirname(source.path)),
    (source.path.split('/').at(-1) ?? '').replace(/\.spec\.ts$/, '.ts'),
  )
  if (!existsSync(join(ROOT, tested))) return []

  // 被測的檔匯出的函式，照出現的順序
  const exported = (readSource(tested).tree?.statements ?? [])
    .filter((s) => partOf(s) === 'export-function')
    .flatMap((s) =>
      ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)
        ? [s.name?.text ?? '']
        : ts.isVariableStatement(s)
          ? s.declarationList.declarations.map((d) => d.name.getText())
          : [],
    )

  // 頂層的 describe 裡面一層的 describe 的名稱
  const inner: string[] = []
  const visit = (node: ts.Node, depth: number): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'describe'
    ) {
      const first = node.arguments[0]
      if (depth === 1 && first && ts.isStringLiteralLike(first)) inner.push(first.text)
      node.arguments.forEach((a) => ts.forEachChild(a, (c) => visit(c, depth + 1)))
      return
    }
    ts.forEachChild(node, (c) => visit(c, depth))
  }
  visit(tree, 0)
  return inner.join(' ') === exported.join(' ')
    ? []
    : [
        `${source.path}:1 describe 要照被測的檔匯出的函式：${exported.join('、')}；現在是 ${inner.join('、')}`,
      ]
}

/** 每一個檔的問題，印出來 */
function main(): void {
  const files = listFiles(rootsFromArgs(SCOPE), ['.ts', '.vue']).filter((p) => !p.endsWith('.d.ts'))
  const problems: string[] = []
  for (const path of files) {
    const folder = dirname(path).replace(/\/__tests__$/, '')
    if (EXEMPT.has(folder)) continue
    const exemplarPaths = EXEMPLARS[folder]
    if (!exemplarPaths) {
      problems.push(`${path} 所在的資料夾 ${folder} 沒有範本`)
      continue
    }
    const source = readSource(path)
    // 零件的 .vue 與場景的 .ts 可以用宣告順序裡的每一種，只比順序；其餘的檔只能用範本有的種類
    const part = folder.startsWith('src/components/base/') && path.endsWith('.vue')
    const scene = folder.startsWith('src/scene')
    const exemplar =
      path.includes('__tests__/') || path.endsWith('.spec.ts')
        ? undefined
        : part
          ? VUE_ORDER
          : scene
            ? TS_ORDER
            : exemplarPaths.flatMap((x) => skeletonOf(readSource(x)))
    problems.push(...orderProblems(source, exemplar), ...mirrorProblems(source))
  }

  // 印出問題
  report('骨架', problems, files.length)
}

/**
 * 一個頂層的敘述是哪一種。
 * @param statement 頂層的敘述
 * @returns 那一種
 */
export function partOf(statement: ts.Statement): Part {
  if (ts.isImportDeclaration(statement)) return 'import'
  const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined
  const exported = modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false
  if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement))
    return exported ? 'export-type' : 'type'
  if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) {
    return exported ? 'export-function' : 'function'
  }

  // 變數：初始值是函式時算函式，Pinia 的 defineStore 交出 store 的 hook、也算函式，是 Vue 的呼叫時照呼叫的名稱
  if (ts.isVariableStatement(statement)) {
    const init = statement.declarationList.declarations[0]?.initializer
    if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)))
      return exported ? 'export-function' : 'function'
    const called = calledName(init)
    if (called === 'defineStore') return exported ? 'export-function' : 'function'
    const hit = CALLS.find(([pattern]) => pattern.test(called))
    if (hit && !exported) return hit[1]
    return exported ? 'export-const' : 'const'
  }

  // 運算式：巨集與生命週期照呼叫的名稱，其餘是一般的敘述
  if (ts.isExpressionStatement(statement)) {
    const hit = CALLS.find(([pattern]) => pattern.test(calledName(statement.expression)))
    if (hit) return hit[1]
  }
  return 'statement'
}

/**
 * 一個檔的骨架。
 * @param source 讀好的檔
 * @returns 每一個頂層的敘述的種類，連著相同的併成一個，沒有 script 時是空的
 */
export function skeletonOf(source: Source): Part[] {
  const parts = (source.tree?.statements ?? []).map(partOf)
  return parts.filter((p, i) => p !== parts[i - 1])
}

// 執行
main()
