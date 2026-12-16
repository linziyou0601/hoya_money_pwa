/** 註解的檢查：檔頭、頂層的宣告用寫了字的文件註解、函式裡的每一段用行註解、回傳沒有值時的說明、template 的每一塊、測試檔的結構、元件沒有 style */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

import {
  listFiles,
  readSource,
  report,
  ROOT,
  rootsFromArgs,
  SCOPE,
  type Source,
  type TemplateNode,
} from './sources.ts'

/** 測試的呼叫 */
const TEST_CALLS = ['it', 'test']

/** 不用自己的註解的 template 節點：接在 v-if 後面的那幾個 */
const CHAINED = ['else', 'else-if']

/**
 * 一個位置在整個檔裡的行號。
 * @param source 讀好的檔
 * @param tree 那一個位置所在的語法樹
 * @param position 語法樹的文字裡的位置
 * @returns 由 1 起算的行號
 */
function lineAt(source: Source, tree: ts.SourceFile, position: number): number {
  return tree.getLineAndCharacterOfPosition(position).line + 1 + source.scriptLine
}

/**
 * 判斷一段文件註解是空的：去掉開頭、結尾與每一行的星號之後沒有字。
 * @param comment 一段註解的文字
 * @returns 是空的文件註解時是 true
 */
function isBlankDoc(comment: string): boolean {
  return comment.startsWith('/**') && comment.slice(3, -2).replace(/[\s*]/g, '') === ''
}

/**
 * 判斷一個頂層的敘述是宣告：函式、變數、型別、介面、類別、列舉與匯出一個運算式的 export default。
 * @param statement 頂層的敘述
 * @returns 是宣告時是 true
 */
function isDeclaration(statement: ts.Statement): boolean {
  return (
    ts.isFunctionDeclaration(statement) ||
    ts.isVariableStatement(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isEnumDeclaration(statement) ||
    (ts.isExportAssignment(statement) && !ts.isIdentifier(statement.expression))
  )
}

/**
 * 判斷一個敘述是測試的區塊：describe、it、test 與它們的變化，標題當成說明。
 * @param statement 敘述
 * @returns 是測試的區塊時是 true
 */
function isTestCall(statement: ts.Statement): boolean {
  if (!ts.isExpressionStatement(statement) || !ts.isCallExpression(statement.expression))
    return false
  const callee = statement.expression.expression
  const name = ts.isPropertyAccessExpression(callee)
    ? callee.expression.getText()
    : callee.getText()
  return ['describe', 'it', 'test'].includes(name)
}

/**
 * 檔頭：.ts 的第一段、.vue 的 script 的第一段是文件註解，下面空一行。
 * @param text .ts 的整個檔或 .vue 的 script
 * @param path 相對於 repo 根目錄的路徑
 * @returns 缺少檔頭或檔頭下面沒有空行時一個問題，其餘是空的
 */
function headerProblems(text: string, path: string): string[] {
  const body = text.trimStart()
  if (!body.startsWith('/**')) return [`${path}:1 缺少檔頭的 /** */`]
  const after = body.slice(body.indexOf('*/') + 2)
  return /^[ \t]*\n[ \t]*(\n|$)/.test(after) || after.trim() === ''
    ? []
    : [`${path}:1 檔頭下面要空一行`]
}

/**
 * 頂層的宣告上方是文件註解，頂層與區塊裡空行之後的一段，第一行是行註解。
 * @param source 讀好的檔
 * @returns 少了註解或註解的寫法不對的位置
 */
function segmentProblems(source: Source): string[] {
  const tree = source.tree
  if (!tree) return []
  const problems: string[] = []
  const at = (node: ts.Node): string => `${source.path}:${lineAt(source, tree, node.getStart())}`

  // 頂層的宣告：緊接在上方的是寫了字的文件註解；函式的多載由第一個簽名的註解說明，後面的簽名與實作不另外寫
  const statements = tree.statements.filter(isDeclaration)
  for (const [i, statement] of statements.entries()) {
    const before = statements[i - 1]
    const overload =
      ts.isFunctionDeclaration(statement) &&
      before !== undefined &&
      ts.isFunctionDeclaration(before) &&
      before.body === undefined &&
      before.name?.text === statement.name?.text
    const last = leadingComments(tree, statement).at(-1)
    if (!overload && !last?.startsWith('/**'))
      problems.push(`${at(statement)} 頂層的宣告上方沒有文件註解 /** */`)
    else if (last !== undefined && isBlankDoc(last))
      problems.push(`${at(statement)} 頂層的宣告上方的文件註解是空的`)
  }

  // 頂層與區塊裡：空行之後的敘述是新的一段，第一行是行註解，import 之後的第一段與 export default 一個名稱不用
  const visit = (node: ts.Node, inFunction: boolean): void => {
    if (
      ts.isSourceFile(node) ||
      ts.isBlock(node) ||
      ts.isModuleBlock(node) ||
      ts.isCaseClause(node)
    ) {
      node.statements.forEach((statement, i) => {
        const prev = node.statements[i - 1]
        const comments = leadingComments(tree, statement)
        if (inFunction && comments.some((c) => c.startsWith('/**'))) {
          problems.push(`${at(statement)} 函式裡的註解用行註解 //`)
        }
        if (!prev || ts.isImportDeclaration(statement) || ts.isImportDeclaration(prev)) return
        if (ts.isExportAssignment(statement) && ts.isIdentifier(statement.expression)) return
        if (!inFunction && isDeclaration(statement)) return
        if (isTestCall(statement)) return
        const gap = tree.text.slice(prev.getEnd(), statement.getStart())
        if (/\n\s*\n/.test(gap) && !comments.some((c) => c.startsWith('//'))) {
          problems.push(`${at(statement)} 空行之後的一段沒有行註解 //`)
        }
      })
    }
    ts.forEachChild(node, (child) => visit(child, inFunction || ts.isFunctionLike(node)))
  }
  visit(tree, false)
  return problems
}

/**
 * 回傳的型別含 undefined 或 null 的頂層函式，@returns 要寫出沒有值的情況。
 * @param source 讀好的檔
 * @returns @returns 沒有寫出「沒有」的位置
 */
function returnsProblems(source: Source): string[] {
  const tree = source.tree
  if (!tree) return []
  const problems: string[] = []

  // 一個函式：回傳的型別可能沒有值時，@returns 的說明要有「沒有」
  const check = (decl: ts.Node, type: ts.TypeNode | undefined): void => {
    if (!type || !/\bundefined\b|\bnull\b/.test(type.getText(tree))) return
    const returns = ts.getJSDocTags(decl).find((t) => t.tagName.text === 'returns')
    const said = typeof returns?.comment === 'string' ? returns.comment : ''
    if (!said.includes('沒有')) {
      problems.push(
        `${source.path}:${lineAt(source, tree, decl.getStart())} @returns 沒有寫出沒有值的情況`,
      )
    }
  }

  // 頂層的每一個函式
  for (const statement of tree.statements) {
    if (ts.isFunctionDeclaration(statement)) check(statement, statement.type)
    if (ts.isVariableStatement(statement)) {
      for (const d of statement.declarationList.declarations) {
        const init = d.initializer
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) check(d, init.type)
      }
    }
  }
  return problems
}

/**
 * template 根元素裡的每一個子元素上方一行 <!-- -->，只有一個子元素時不用。
 * @param source 讀好的檔
 * @returns 少了註解的每一塊
 */
function templateProblems(source: Source): string[] {
  const root = source.template
  if (!root) return []
  const meaningful = (n: TemplateNode): boolean => n.kind !== 'text' || n.content.trim() !== ''

  // 根元素：只有一個元素時是它，其餘是整個 template
  const tops = root.children.filter((n) => meaningful(n) && n.kind !== 'comment')
  const only = tops.length === 1 ? tops[0] : undefined
  const parent = only && only.kind === 'element' ? only : root
  const kids = parent.children.filter(meaningful)
  if (kids.filter((n) => n.kind === 'element').length < 2) return []

  // 每一個子元素的前一個節點是註解，接在 v-if 後面的不用
  const problems: string[] = []
  kids.forEach((node, i) => {
    if (node.kind !== 'element' || node.directives.some((d) => CHAINED.includes(d))) return
    if (kids[i - 1]?.kind !== 'comment')
      problems.push(`${source.path}:${node.line} <${node.tag}> 上方沒有 <!-- -->`)
  })
  return problems
}

/**
 * 測試檔：頂層只有一個 describe，名稱是被測的檔名，每一個測試的標題寫「什麼情況 → 結果」。
 * @param source 讀好的檔
 * @returns describe 與測試標題的問題，測試檔以外是空的
 */
function testProblems(source: Source): string[] {
  const tree = source.tree
  const isTest = source.path.includes('__tests__/') || source.path.startsWith('e2e/')
  if (!tree || !isTest || !source.path.endsWith('.spec.ts')) return []
  const problems: string[] = []

  // 被測的檔名：__tests__ 的上一層同名的 .ts 或 .vue，端對端測試是測試檔自己的名稱
  const base = (source.path.split('/').at(-1) ?? '').replace(/\.spec\.ts$/, '')
  const folder = source.path.split('/').slice(0, -2).join('/')
  const tested = ['.ts', '.vue']
    .map((x) => `${base}${x}`)
    .find((x) => existsSync(join(ROOT, folder, x)))
  const want = source.path.startsWith('e2e/') ? base : (tested ?? `${base}.ts`)

  // 頂層只有一個 describe
  const titles = tree.statements.flatMap((s) => {
    if (!ts.isExpressionStatement(s) || !ts.isCallExpression(s.expression)) return []
    const callee = s.expression.expression.getText(tree)
    const first = s.expression.arguments[0]
    if (!['describe', 'test.describe'].includes(callee)) return []
    return [first && ts.isStringLiteralLike(first) ? first.text : '']
  })
  if (titles.length !== 1 || titles[0] !== want)
    problems.push(`${source.path}:1 頂層要有一個 describe('${want}')`)

  // 每一個測試的標題
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(tree)
      const first = node.arguments[0]
      if (
        TEST_CALLS.includes(name) &&
        first &&
        ts.isStringLiteralLike(first) &&
        !first.text.includes(' → ')
      ) {
        problems.push(
          `${source.path}:${lineAt(source, tree, first.getStart())} 測試標題沒有「 → 」`,
        )
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return problems
}

/**
 * 一個檔的每一個問題。
 * @param path 相對於 repo 根目錄的路徑
 * @returns 每一個問題一行，.css 看檔頭
 */
function problemsOf(path: string): string[] {
  if (path.endsWith('.css')) return headerProblems(readFileSync(join(ROOT, path), 'utf8'), path)
  const source = readSource(path)
  const script = path.endsWith('.vue') ? (source.tree?.text ?? '') : source.text
  return [
    ...headerProblems(script, path),
    ...(source.hasStyle ? [`${path}:1 元件有 <style>`] : []),
    ...(source.isSetup ? [] : [`${path}:1 元件只用 <script setup lang="ts">`]),
    ...segmentProblems(source),
    ...returnsProblems(source),
    ...templateProblems(source),
    ...testProblems(source),
  ]
}

/** 看每一個檔，印出問題 */
function main(): void {
  const files = listFiles(rootsFromArgs(SCOPE), ['.ts', '.vue', '.css'])
  report('註解', files.flatMap(problemsOf), files.length)
}

/**
 * 一個節點前面緊接著的每一段註解。
 * @param tree 那一個節點所在的語法樹
 * @param node 要看的節點
 * @returns 每一段註解的文字，照位置排序，沒有時是空的
 */
export function leadingComments(tree: ts.SourceFile, node: ts.Node): string[] {
  return (ts.getLeadingCommentRanges(tree.text, node.getFullStart()) ?? []).map((r) =>
    tree.text.slice(r.pos, r.end),
  )
}

// 執行
main()
