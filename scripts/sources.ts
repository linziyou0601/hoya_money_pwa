/** 檢查共用的讀檔：列出要檢查的檔，把 .ts 與 .vue 讀成語法樹、註解、字串、宣告的名稱與 template 的節點 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import ts from 'typescript'
import { parse } from 'vue/compiler-sfc'

/** 一段註解 */
export interface Comment {
  /** 註解的內容，含註解的符號 */
  text: string
  /** 在檔案裡的第幾行 */
  line: number
}

/** 一個字串或一段 template 的文字 */
export interface Literal {
  /** 字串的內容 */
  text: string
  /** 在檔案裡的第幾行 */
  line: number
}

/** 一個宣告的名稱 */
export interface Declared {
  /** 名稱 */
  name: string
  /** 在檔案裡的第幾行 */
  line: number
}

/** template 的一個節點：檢查用得到的欄位 */
export interface TemplateNode {
  /** 節點的種類：element、text、comment、interpolation 或其他 */
  kind: 'comment' | 'element' | 'interpolation' | 'other' | 'text'
  /** 元素的標籤，其餘是空字串 */
  tag: string
  /** 文字與註解的內容，其餘是空字串 */
  content: string
  /** 靜態屬性的名稱與值 */
  attributes: Array<[string, string]>
  /** 指令的名稱，不含 v- */
  directives: string[]
  /** 在檔案裡的第幾行 */
  line: number
  /** 裡面的節點 */
  children: TemplateNode[]
}

/** 讀好的一個檔 */
export interface Source {
  /** 相對於 repo 根目錄的路徑，以 / 分隔 */
  path: string
  /** 整個檔的內容 */
  text: string
  /** TypeScript 的語法樹：.ts 是整個檔，.vue 是 script setup 的內容，沒有 script 時沒有 */
  tree: ts.SourceFile | undefined
  /** script 在整個檔裡由第幾行開始，.ts 是 0 */
  scriptLine: number
  /** .vue 的 template 的根節點，其餘沒有 */
  template: TemplateNode | undefined
  /** .vue 有沒有 style 區塊 */
  hasStyle: boolean
  /** .vue 的 script 只有一段 script setup，.ts 是 true */
  isSetup: boolean
}

/** repo 的根目錄 */
export const ROOT = join(import.meta.dirname, '..')

/** 每一支檢查預設看的範圍：程式、端對端測試、檢查的腳本、本地的 MCP 伺服器與根目錄的設定 */
export const SCOPE = [
  'src',
  'e2e',
  'scripts',
  'mcp',
  'eslint.config.ts',
  'playwright.config.ts',
  'vite.config.ts',
  'vitest.config.ts',
]

/** 不往下找的資料夾 */
const SKIPPED = new Set([
  '.git',
  'coverage',
  'dist',
  'node_modules',
  'playwright-report',
  'test-results',
])

/** compiler-core 的節點種類的編號 */
const NODE_KIND: Record<number, TemplateNode['kind']> = {
  1: 'element',
  2: 'text',
  3: 'comment',
  5: 'interpolation',
}

/**
 * compiler-core 的節點轉成檢查用的節點。
 * @param node compiler-core 的節點
 * @returns 檢查用的節點，連同裡面的每一個節點
 */
function toNode(node: unknown): TemplateNode {
  const field = (key: string): unknown =>
    typeof node === 'object' && node !== null ? Reflect.get(node, key) : undefined
  const kindNumber = field('type')
  const kind = typeof kindNumber === 'number' ? (NODE_KIND[kindNumber] ?? 'other') : 'other'
  const loc = field('loc')
  const start = typeof loc === 'object' && loc !== null ? Reflect.get(loc, 'start') : undefined
  const line = typeof start === 'object' && start !== null ? Reflect.get(start, 'line') : 0

  // 靜態屬性：名稱與文字的值，指令：名稱
  const props = field('props')
  const attributes: Array<[string, string]> = []
  const directives: string[] = []
  for (const prop of Array.isArray(props) ? props : []) {
    const name = String(Reflect.get(prop, 'name'))
    if (Reflect.get(prop, 'type') === 7) directives.push(name)
    if (Reflect.get(prop, 'type') !== 6) continue
    const value = Reflect.get(prop, 'value')
    const content = typeof value === 'object' && value !== null ? Reflect.get(value, 'content') : ''
    attributes.push([name, typeof content === 'string' ? content : ''])
  }

  // 其餘的欄位：裡面的節點、文字、標籤
  const children = field('children')
  const content = field('content')
  const tag = field('tag')
  return {
    attributes,
    children: Array.isArray(children) ? children.map(toNode) : [],
    content: typeof content === 'string' ? content : '',
    directives,
    kind,
    line: typeof line === 'number' ? line : 0,
    tag: typeof tag === 'string' ? tag : '',
  }
}

/**
 * 列出要檢查的檔。
 * @param roots 由哪幾個資料夾或檔案找起，相對於 repo 根目錄
 * @param extensions 要哪幾種副檔名，含點
 * @returns 相對於 repo 根目錄、以 / 分隔的路徑，照字母排序，資料夾不存在時略過
 */
export function listFiles(roots: string[], extensions: string[]): string[] {
  const found: string[] = []
  const walk = (path: string): void => {
    const full = join(ROOT, path)
    const stat = statSync(full, { throwIfNoEntry: false })
    if (!stat) return
    if (stat.isFile()) {
      if (extensions.some((x) => path.endsWith(x))) found.push(path.split(sep).join('/'))
      return
    }
    for (const name of readdirSync(full)) if (!SKIPPED.has(name)) walk(join(path, name))
  }
  for (const root of roots) walk(root)
  return [...new Set(found)].sort()
}

/**
 * 由命令列取要檢查的範圍。
 * @param defaults 沒有給參數時的範圍
 * @returns 命令列給的路徑，沒有給時是 defaults
 */
export function rootsFromArgs(defaults: string[]): string[] {
  const given = process.argv.slice(2).map((x) => relative(ROOT, join(process.cwd(), x)))
  return given.length ? given : defaults
}

/**
 * 讀一個檔。
 * @param path 相對於 repo 根目錄的路徑
 * @returns 讀好的檔，.vue 沒有 script setup 時語法樹是沒有
 */
export function readSource(path: string): Source {
  const text = readFileSync(join(ROOT, path), 'utf8')
  if (!path.endsWith('.vue')) {
    const tree = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    return { hasStyle: false, isSetup: true, path, scriptLine: 0, template: undefined, text, tree }
  }

  // .vue：script setup 的內容另外讀成語法樹，template 轉成檢查用的節點
  const { descriptor } = parse(text, { filename: path })
  const script = descriptor.scriptSetup ?? descriptor.script
  const tree = script
    ? ts.createSourceFile(path, script.content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    : undefined
  const ast = descriptor.template?.ast
  return {
    hasStyle: descriptor.styles.length > 0,
    isSetup: descriptor.scriptSetup !== null && descriptor.script === null,
    path,
    scriptLine: script ? script.loc.start.line - 1 : 0,
    template: ast ? toNode(ast) : undefined,
    text,
    tree,
  }
}

/**
 * 一個位置在整個檔裡是第幾行。
 * @param source 讀好的檔
 * @param position 在語法樹的文字裡的位置
 * @returns 由 1 起算的行號
 */
export function lineOf(source: Source, position: number): number {
  if (!source.tree) return 0
  return source.tree.getLineAndCharacterOfPosition(position).line + 1 + source.scriptLine
}

/**
 * 列出 script 裡的每一段註解。
 * @param source 讀好的檔
 * @returns 每一段註解，照位置排序、不重複，沒有 script 時是空的
 */
export function commentsOf(source: Source): Comment[] {
  const tree = source.tree
  if (!tree) return []
  const seen = new Map<number, Comment>()
  const add = (ranges: ts.CommentRange[] | undefined): void => {
    for (const r of ranges ?? []) {
      if (!seen.has(r.pos)) {
        seen.set(r.pos, { line: lineOf(source, r.pos), text: tree.text.slice(r.pos, r.end) })
      }
    }
  }
  const visit = (node: ts.Node): void => {
    add(ts.getLeadingCommentRanges(tree.text, node.getFullStart()))
    add(ts.getTrailingCommentRanges(tree.text, node.getEnd()))
    ts.forEachChild(node, visit)
  }
  visit(tree)
  add(ts.getLeadingCommentRanges(tree.text, tree.endOfFileToken.getFullStart()))
  return [...seen.entries()].sort((a, b) => a[0] - b[0]).map(([, c]) => c)
}

/**
 * 列出 script 裡的每一個字串與樣板字串的文字。
 * @param source 讀好的檔
 * @returns 每一個字串，沒有 script 時是空的
 */
export function literalsOf(source: Source): Literal[] {
  const tree = source.tree
  if (!tree) return []
  const found: Literal[] = []
  const visit = (node: ts.Node): void => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      found.push({ line: lineOf(source, node.getStart()), text: node.text })
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

/**
 * 列出 script 裡宣告的每一個名稱：變數、函式、參數、型別、介面、欄位與屬性。
 * @param source 讀好的檔
 * @returns 每一個宣告的名稱，沒有 script 時是空的
 */
export function declaredOf(source: Source): Declared[] {
  const tree = source.tree
  if (!tree) return []
  const found: Declared[] = []
  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) ||
      ts.isFunctionDeclaration(node) ||
      ts.isParameter(node) ||
      ts.isTypeAliasDeclaration(node) ||
      ts.isInterfaceDeclaration(node) ||
      ts.isPropertySignature(node) ||
      ts.isMethodSignature(node) ||
      ts.isClassDeclaration(node)
    ) {
      const name = node.name
      if (name && ts.isIdentifier(name)) {
        found.push({ line: lineOf(source, name.getStart()), name: name.text })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

/**
 * 依序走過 template 的每一個節點。
 * @param root template 的根節點
 * @param visit 每一個節點呼叫一次
 */
export function walkTemplate(root: TemplateNode, visit: (node: TemplateNode) => void): void {
  visit(root)
  for (const child of root.children) walkTemplate(child, visit)
}

/**
 * 印出問題，有問題時把結束的狀態設成 1。
 * @param title 這一支檢查的名稱
 * @param problems 每一個問題一行
 * @param checked 看了幾個檔
 */
export function report(title: string, problems: string[], checked: number): void {
  if (problems.length) {
    console.log(`${title}：看了 ${checked} 個檔，${problems.length} 個問題`)
    for (const p of problems) console.log(`  ${p}`)
    process.exitCode = 1
    return
  }
  console.log(`${title}：看了 ${checked} 個檔，沒有問題`)
}
