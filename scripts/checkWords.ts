/** 用字的檢查：註解、測試標題、檔名、宣告的名稱與語系的字裡不能出現的字，與給人看的字都走語系 */

import ts from 'typescript'

import {
  commentsOf,
  declaredOf,
  listFiles,
  literalsOf,
  readSource,
  report,
  rootsFromArgs,
  SCOPE,
  type Source,
  walkTemplate,
} from './sources.ts'

/** 一個字的規則：名稱、比對的寫法 */
interface WordRule {
  /** 規則的名稱 */
  name: string
  /** 比對的寫法 */
  pattern: RegExp
}

/** 每一種字的規則：註解、語系的字與測試標題都要過 */
const WORDS: WordRule[] = [
  {
    name: '不用的詞',
    pattern: /心智圖|圖鑑|原型|財富島|上一版|舊版|第\s*[0-9一二三四五六七八九十]+\s*層|mindMap/,
  },
  { name: '補述', pattern: /例如|（(?![^）]*）\s*→)/ },
  { name: '否定的陳述', pattern: /不是|而是|並非|就是|其實|還是|照樣|本來/ },
  { name: '不用的動詞', pattern: /搬|拆|掛|跟|寫死|抓|蓋|認得|擋|砍|拿掉|丟/ },
  { name: '單字的族、類', pattern: /(?<![家])族|(?<![分種歸人])類(?![別似型])/ },
  { name: '全形或長的連字', pattern: /[—–＋]/ },
]

/** 一種語系的介面用字：語系 → 規則；比對的字串是語系檔裡的字，except 的檔不查 */
const LOCALE_WORDS: Record<string, Array<WordRule & { except?: RegExp }>> = {
  'zh-CN': [
    { name: '單字的岛，岛屿才是詞彙表的寫法', pattern: /岛(?![屿主])/ },
    { name: '裝置寫本装置、其他装置', pattern: /这台|这一台|别台|另一台|这个装置/ },
    { name: '讀不到寫目前读取不到', pattern: /读不到/ },
    { name: '少了、多了、不對寫缺少、多出、不符', pattern: /少了|多了|不对/ },
    { name: '介面不叫栏位或字段', pattern: /栏位|字段/, except: /\/problems\.ts$/ },
  ],
  'zh-TW': [
    { name: '單字的島，島嶼才是詞彙表的寫法', pattern: /島(?![嶼主])/ },
    { name: '裝置寫本裝置、其他裝置', pattern: /這台|這一台|別台|另一台|這個裝置/ },
    { name: '讀不到寫目前讀取不到', pattern: /讀不到/ },
    { name: '少了、多了、不對寫缺少、多出、不符', pattern: /少了|多了|不對/ },
    { name: '介面不叫欄位', pattern: /欄位/, except: /\/problems\.ts$/ },
  ],
}

/** 審過的條款：隱私權政策與服務條款的字照審過的原文，句子的規則不適用，只檢查不用的詞 */
const REVIEWED = /^src\/locales\/[^/]+\/legal\.ts$/

/** 語系的檔：語系的名稱在第二段 */
const LOCALE_DIR = /^src\/locales\/([^/]+)\//

/** 中文的語系：中英排版的規則 */
const ZH_LOCALE = /^src\/locales\/zh-[^/]+\//

/** 中英排版：中文與英文、數字之間留一個空格，全形標點的兩邊不留空格 */
const SPACING: WordRule[] = [
  { name: '中英之間沒有空格', pattern: /[㐀-鿿][A-Za-z0-9]|[A-Za-z0-9][㐀-鿿]/ },
  { name: '全形標點旁邊的空格', pattern: / [，。、；：！？「」（）]|[，。、；：！？「」（）] / },
]

/** 註解與測試標題另外不寫數得出來的個數 */
const COUNT: WordRule = {
  name: '數得出來的個數',
  pattern:
    /(?<!第\s*)(?<![0-9.])(?:[0-9]+|[二三四五六七八九十兩]+)\s*(?:個|種|筆|項|條|張|支|段|層|份|樣)/,
}

/** 詞彙表的別名：宣告的名稱分成單字後不能出現 */
const ALIASES = [
  'achievement',
  'candle',
  'category',
  'emblem',
  'ohlc',
  'posting',
  'snapshot',
  'ticker',
  'transaction',
  'tx',
  'txn',
]

/** 過渡態的名稱開頭 */
const TRANSIENT = /^(temp|tmp|old|new)(?=[A-Z_]|$)/

/** 註解掉的程式 */
const COMMENTED_CODE =
  /^\s*(?:(?:const|let|var)\s+[\w{[]+\s*=|import\s+[\w{*'"]|export\s+(?:const|function|default|type|interface)\b|return\s+[\w(]|(?:if|for)\s*\(|await\s+\w)|;\s*$/

/** 中日韓的字 */
const CJK = /[぀-ヿ㐀-鿿가-힯]/

/** 給人看的字要走語系的資料夾：程式裡的字串與 template 的文字不能有中日韓的字，語系、測試與測試的資料除外 */
const TEXT_FREE = /^src\/(?!locales\/|__fixtures__\/)(?!.*__tests__\/)/

/** 檔名的寫法：.vue 是 PascalCase，.ts 是 camelCase，index.ts、.d.ts 與工具的設定檔照框架 */
const FILE_NAMES: Array<[RegExp, RegExp]> = [
  [/\.config\.ts$/, /^[a-z]+\.config\.ts$/],
  [/\.vue$/, /^[A-Z][A-Za-z0-9]*\.vue$/],
  [/\.spec\.ts$/, /^[A-Za-z][A-Za-z0-9]*\.spec\.ts$/],
  [/\.d\.ts$/, /^[a-z][A-Za-z0-9-]*\.d\.ts$/],
  [/\.ts$/, /^(?:index|[a-z][A-Za-z0-9]*)\.ts$/],
]

/**
 * 測試檔裡 describe、it、test 的標題。
 * @param source 讀好的檔
 * @returns 每一個標題與它的行號
 */
function testTitles(source: Source): Array<{ line: number; text: string }> {
  const tree = source.tree
  if (!tree) return []
  const found: Array<{ line: number; text: string }> = []
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const first = node.arguments[0]
      if (
        ['describe', 'it', 'test'].includes(node.expression.text) &&
        first &&
        ts.isStringLiteralLike(first)
      ) {
        found.push({
          line: tree.getLineAndCharacterOfPosition(first.getStart()).line + 1,
          text: first.text,
        })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

/**
 * 一個檔的每一個問題。
 * @param source 讀好的檔
 * @returns 每一個問題一行
 */
function problemsOf(source: Source): string[] {
  const at = (line: number): string => `${source.path}:${line}`
  const problems: string[] = []
  const isLocale = source.path.startsWith('src/locales/')
  const isTest = source.path.includes('__tests__/') || source.path.startsWith('e2e/')

  // 檔名
  const base = source.path.split('/').at(-1) ?? ''
  const shape = FILE_NAMES.find(([ext]) => ext.test(base))
  if (shape && !shape[1].test(base)) problems.push(`${at(1)} 檔名的寫法：${base}`)
  for (const p of wordProblems(source.path, false)) problems.push(`${at(1)} 檔名：${p}`)

  // 註解：字的規則與數得出來的個數，註解掉的程式
  for (const c of commentsOf(source)) {
    for (const p of wordProblems(c.text, true)) problems.push(`${at(c.line)} 註解：${p}`)
    const body = c.text.replace(/^\/\*+|\*+\/$|^\/\//g, '')
    if (body.split('\n').some((x) => COMMENTED_CODE.test(x.replace(/^\s*\*/, '')))) {
      problems.push(`${at(c.line)} 註解掉的程式`)
    }
  }

  // 測試標題
  if (isTest) {
    for (const t of testTitles(source)) {
      for (const p of wordProblems(t.text, true)) problems.push(`${at(t.line)} 測試標題：${p}`)
    }
  }

  // 宣告的名稱：不用的詞、別名、過渡態的開頭
  for (const d of declaredOf(source)) {
    for (const p of wordProblems(d.name, false)) problems.push(`${at(d.line)} 名稱：${p}`)
    const words = wordsOfName(d.name)
    for (const w of words.filter((x) => ALIASES.includes(x))) {
      problems.push(`${at(d.line)} 名稱用了詞彙表的別名：${d.name}（${w}）`)
    }
    if (TRANSIENT.test(d.name)) problems.push(`${at(d.line)} 過渡態的名稱：${d.name}`)
  }

  // 字串：語系的字照字的規則，中文的語系另外照中英排版，其餘的程式不能有中日韓的字
  for (const l of literalsOf(source)) {
    if (isLocale)
      for (const p of wordProblems(l.text, false, REVIEWED.test(source.path)))
        problems.push(`${at(l.line)} 語系：${p}`)
    for (const p of localeProblems(source.path, l.text)) problems.push(`${at(l.line)} 語系：${p}`)
    if (ZH_LOCALE.test(source.path))
      for (const rule of SPACING) {
        const hit = rule.pattern.exec(l.text)
        if (hit) problems.push(`${at(l.line)} 中英排版：${rule.name}「${hit[0]}」`)
      }
    if (TEXT_FREE.test(source.path) && CJK.test(l.text)) {
      problems.push(`${at(l.line)} 給人看的字沒有走語系：${l.text.slice(0, 30)}`)
    }
  }

  // template：註解照字的規則，文字與靜態屬性不能有中日韓的字
  if (source.template) {
    walkTemplate(source.template, (node) => {
      if (node.kind === 'comment') {
        for (const p of wordProblems(node.content, true))
          problems.push(`${at(node.line)} 註解：${p}`)
      }
      const texts = node.kind === 'text' ? [node.content] : node.attributes.map(([, v]) => v)
      if (TEXT_FREE.test(source.path) && texts.some((x) => CJK.test(x))) {
        problems.push(
          `${at(node.line)} 給人看的字沒有走語系：${texts.join(' ').trim().slice(0, 30)}`,
        )
      }
    })
  }
  return problems
}

/** 看每一個檔，印出問題 */
function main(): void {
  const files = listFiles(rootsFromArgs(SCOPE), ['.ts', '.vue'])
  report(
    '用字',
    files.flatMap((f) => problemsOf(readSource(f))),
    files.length,
  )
}

/**
 * 一段文字違反了哪幾條字的規則。
 * @param text 要看的文字
 * @param withCount 要不要看數得出來的個數
 * @param reviewed 審過的條款：只看不用的詞
 * @returns 違反的規則名稱與比對到的字，都沒有時是空的
 */
export function wordProblems(text: string, withCount: boolean, reviewed = false): string[] {
  const rules = reviewed ? WORDS.slice(0, 1) : withCount ? [...WORDS, COUNT] : WORDS
  const found: string[] = []
  for (const rule of rules) {
    const hit = rule.pattern.exec(text)
    if (hit) found.push(`${rule.name}「${hit[0]}」`)
  }
  return found
}

/**
 * 一段語系的字違反了哪幾條介面用字的規則。
 * @param path 語系檔的路徑
 * @param text 語系檔裡的一段字
 * @returns 違反的規則名稱與比對到的字；審過的條款與沒有規則的語系是空的
 */
export function localeProblems(path: string, text: string): string[] {
  const rules = LOCALE_WORDS[LOCALE_DIR.exec(path)?.[1] ?? ''] ?? []
  if (REVIEWED.test(path)) return []
  const found: string[] = []
  for (const rule of rules) {
    const hit = rule.pattern.exec(text)
    if (hit && !rule.except?.test(path)) found.push(`${rule.name}「${hit[0]}」`)
  }
  return found
}

/**
 * 一個宣告的名稱分成小寫的單字。
 * @param name 宣告的名稱
 * @returns 照大小寫與底線分開的單字
 */
export function wordsOfName(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_]+/)
    .filter(Boolean)
    .map((x) => x.toLowerCase())
}

// 執行
main()
