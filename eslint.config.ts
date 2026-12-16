/** ESLint 的設定：Vue 與 TypeScript 的規則、import 的順序、函式與型別的說明、測試的規則 */

import pluginVitest from '@vitest/eslint-plugin'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import skipFormatting from 'eslint-config-prettier/flat'
import pluginJsdoc from 'eslint-plugin-jsdoc'
import pluginOxlint from 'eslint-plugin-oxlint'
import pluginPerfectionist from 'eslint-plugin-perfectionist'
import pluginPlaywright from 'eslint-plugin-playwright'
import pluginVue from 'eslint-plugin-vue'
import { globalIgnores } from 'eslint/config'

/** 要檢查的檔：程式、端對端測試、檢查的腳本與本地的 MCP 伺服器 */
const SOURCES = ['**/*.{vue,ts,mts,tsx}']

/** 要寫說明的檔：測試以外的程式，含本地的 MCP 伺服器 */
const DOCUMENTED = ['src/**/*.{ts,vue}', 'scripts/**/*.ts', 'mcp/**/*.ts']

/** 測試檔 */
const TESTS = ['src/**/__tests__/*.ts', 'mcp/src/**/__tests__/*.ts']

/** 規則照順序套用，後面的優先 */
export default defineConfigWithVueTs(
  { files: SOURCES, name: 'app/files-to-lint' },

  globalIgnores([
    '**/dist/**',
    '**/dist-ssr/**',
    '**/coverage/**',
    'playwright-report/**',
    'test-results/**',
  ]),

  ...pluginVue.configs['flat/recommended'],
  vueTsConfigs.strict,

  // 型別與寫法：不用 any、非空斷言與 as；型別的 import 分開寫；命名照 PascalCase 與 camelCase
  {
    name: 'app/typescript',
    rules: {
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { format: ['camelCase'], selector: 'default' },
        { format: ['camelCase', 'UPPER_CASE', 'PascalCase'], selector: 'variable' },
        { format: ['camelCase', 'PascalCase'], selector: 'import' },
        { format: ['camelCase', 'PascalCase'], selector: 'function' },
        { format: ['PascalCase'], selector: 'typeLike' },
        { format: null, selector: ['objectLiteralProperty', 'typeProperty'] },
        { format: ['camelCase'], leadingUnderscore: 'allow', selector: 'parameter' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-warning-comments': ['error', { location: 'anywhere', terms: ['todo', 'fixme', 'xxx'] }],
    },
  },

  // Vue：只用 script setup 與 TypeScript，區塊與巨集的順序，props 與 emits 用型別宣告
  {
    files: ['**/*.vue'],
    name: 'app/vue',
    rules: {
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
      'vue/block-order': ['error', { order: ['script[setup]', 'template'] }],
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/component-name-in-template-casing': [
        'error',
        'PascalCase',
        { registeredComponentsOnly: false },
      ],
      'vue/define-emits-declaration': ['error', 'type-literal'],
      'vue/define-macros-order': [
        'error',
        { order: ['defineOptions', 'defineProps', 'defineEmits', 'defineModel', 'defineSlots'] },
      ],
      'vue/define-props-declaration': ['error', 'type-based'],
      'vue/no-v-html': 'error',
      'vue/require-typed-ref': 'error',
    },
  },

  // import 的分組與順序、named import 的順序
  {
    name: 'app/imports',
    plugins: { perfectionist: pluginPerfectionist },
    rules: {
      'perfectionist/sort-imports': ['error', { type: 'natural' }],
      'perfectionist/sort-named-exports': ['error', { type: 'natural' }],
      'perfectionist/sort-named-imports': ['error', { type: 'natural' }],
    },
  },

  // 頂層的每一個宣告、型別與每一個欄位上方的文件註解；函式的參數、回傳與拋出的錯誤
  {
    files: DOCUMENTED,
    ignores: TESTS,
    name: 'app/jsdoc',
    plugins: { jsdoc: pluginJsdoc },
    rules: {
      'jsdoc/check-param-names': 'error',
      'jsdoc/no-types': 'error',
      'jsdoc/require-description': 'error',
      'jsdoc/require-jsdoc': [
        'error',
        {
          contexts: [
            'Program > FunctionDeclaration',
            'Program > VariableDeclaration',
            'Program > TSInterfaceDeclaration',
            'Program > TSTypeAliasDeclaration',
            'Program > ExportNamedDeclaration > FunctionDeclaration',
            'Program > ExportNamedDeclaration > VariableDeclaration',
            'Program > ExportNamedDeclaration > TSInterfaceDeclaration',
            'Program > ExportNamedDeclaration > TSTypeAliasDeclaration',
            'Program > ExportDefaultDeclaration:not([declaration.type="Identifier"])',
            'TSInterfaceBody > TSPropertySignature',
            'TSInterfaceBody > TSMethodSignature',
            'Program > TSTypeAliasDeclaration > TSTypeLiteral > TSPropertySignature',
            'Program > ExportNamedDeclaration > TSTypeAliasDeclaration > TSTypeLiteral > TSPropertySignature',
          ],
          require: { ArrowFunctionExpression: false, FunctionDeclaration: false },
        },
      ],
      'jsdoc/require-param': ['error', { checkDestructured: false }],
      'jsdoc/require-param-description': 'error',
      'jsdoc/require-returns': ['error', { forceReturnsWithAsync: true }],
      'jsdoc/require-returns-description': 'error',
      'jsdoc/require-throws': 'error',
    },
  },

  {
    ...pluginPlaywright.configs['flat/recommended'],
    files: ['e2e/**/*.{test,spec}.{js,ts,jsx,tsx}'],
  },

  {
    ...pluginVitest.configs.recommended,
    files: TESTS,
  },

  ...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),

  skipFormatting,
)
