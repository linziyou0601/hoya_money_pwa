/** 給 AI 代理的工具：名稱、說明與參數的 JSON Schema，給 AI 看的寫英文，瀏覽器的 WebMCP 與本地的 MCP 伺服器共用；工具做的事在 services/webmcp.ts */

import type { ParamKind } from '@/types/lens'
import type { ToolSchema, ToolSpec } from '@/types/tool'

import { ITEM_KINDS } from './write'

/** 工具的預設與上限：搜尋一頁幾筆、列出規則往後看幾天、讀價格看幾天 */
export const WEBMCP_LIMITS = {
  pageSize: 50,
  pageMax: 200,
  ruleDays: 92,
  ruleDaysMax: 3660,
  priceDays: 30,
  priceDaysMax: 366,
}

/** 鏡頭的每一種參數是什麼，交給 AI 讀寫法時一起看 */
export const WEBMCP_PARAM_KINDS: Record<ParamKind, string> = {
  bool: 'true or false',
  day: 'a day written as YYYY-MM-DD',
  grain: 'one of the grains',
  int: 'a whole number',
  kind: 'one of the line kinds',
  lens: 'the id of a lens whose result is read',
  lensIn: 'the id of a lens whose results are matched',
  node: 'the id of a node, which also covers its lower nodes',
  num: 'a number',
  rrule: 'a repeat written as an RRULE',
  rule: 'the id of a rule',
  show: 'a purpose of a lens',
  tag: 'a tag',
  text: 'any text',
  unit: 'the code of a unit',
  unitOf: 'the code of a unit to value in',
}

/** 每一個工具：讀的工具標明只讀，交回的字裡有使用者寫的時候標明 */
export const WEBMCP_TOOLS = {
  summary: {
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    description:
      'Read a summary of the Hoya ledger: today, the reporting unit, every node with its id, name, upper node and whether it holds value, every unit, how many entries and rules there are and when the entries start and end, and every lens with its id and name. Call this first to learn the ids the other tools take.',
    inputSchema: { properties: {}, type: 'object' },
    name: 'read_ledger_summary',
  },
  formats: {
    annotations: { readOnlyHint: true, untrustedContentHint: false },
    description:
      'Describe how the Hoya ledger stores things, to read before writing items: the fields of every kind of item, where a field ending with ? is optional; the values allowed for week days, repeats, hues, badge bases, badge trims and markets, the built-in ones and those the enabled sources declare; how a lens is written, with the kind of every parameter of its where, range, by and formula calls; every formula function with its signature, where it is used and its parameters; and the names a formula reads. A value written as $name in a lens is a parameter given when the lens is evaluated.',
    inputSchema: { properties: {}, type: 'object' },
    name: 'describe_formats',
  },
  item: {
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    description:
      'Read the full stored content of one item of the Hoya ledger: an entry, node, unit, data source, rule or lens, or the ledger settings. Units are found by code, data sources by key and the others by id; built-in lenses have ids starting with @.',
    inputSchema: {
      properties: {
        id: {
          description:
            'Id of the entry, node, rule or lens, code of the unit or key of the data source. Not used for the ledger settings.',
          type: 'string',
        },
        kind: {
          description: 'The kind of item; ledger is the ledger settings.',
          enum: [...ITEM_KINDS, 'ledger'],
          type: 'string',
        },
      },
      required: ['kind'],
      type: 'object',
    },
    name: 'read_item',
  },
  search: {
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    description:
      'Find entries of the Hoya ledger by note text, node, tag and period, newest first, one page at a time. An entry matches when one of its lines matches every given condition.',
    inputSchema: {
      properties: {
        limit: {
          description: `How many entries to return. Defaults to ${WEBMCP_LIMITS.pageSize}.`,
          maximum: WEBMCP_LIMITS.pageMax,
          minimum: 1,
          type: 'integer',
        },
        nodes: {
          description: 'Ids of nodes; a line matches when one of its ends is under one of them.',
          items: { type: 'string' },
          type: 'array',
        },
        offset: {
          description: 'How many matching entries to skip. Defaults to 0.',
          minimum: 0,
          type: 'integer',
        },
        since: daySchema('First day. Defaults to the first day of the entries.'),
        tags: {
          description: 'Tags; a line matches when it has one of them.',
          items: { type: 'string' },
          type: 'array',
        },
        text: { description: 'Text the note of the entry contains.', type: 'string' },
        until: daySchema('Last day. Defaults to the last day of the entries.'),
      },
      type: 'object',
    },
    name: 'search_entries',
  },
  rules: {
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    description:
      'List the rules of the Hoya ledger with every period that is due or planned from today until some days ahead. A period with vars needs a value for each of them when it is realized; every other period comes with the lines it records. A rule without a repeat is an entry template and has no periods.',
    inputSchema: {
      properties: {
        days: {
          description: `How many days after today to list. Defaults to ${WEBMCP_LIMITS.ruleDays}.`,
          maximum: WEBMCP_LIMITS.ruleDaysMax,
          minimum: 1,
          type: 'integer',
        },
        rule: { description: 'Id of one rule. Defaults to every rule.', type: 'string' },
      },
      type: 'object',
    },
    name: 'list_rules',
  },
  lens: {
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    description:
      'Read the result of one lens of the Hoya ledger: its value for the cell that contains today, its level, and every row with the label and value of each cell. Take a lens id from read_ledger_summary.',
    inputSchema: {
      properties: {
        lens: { description: 'Id of the lens.', type: 'string' },
        params: paramsSchema(),
        unit: {
          description: 'Unit code to show the values in. Defaults to the reporting unit.',
          type: 'string',
        },
      },
      required: ['lens'],
      type: 'object',
    },
    name: 'read_lens_result',
  },
  evaluate: {
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    description:
      'Evaluate a lens without saving it and read its result the same way as read_lens_result. The lens is checked like a lens saved by hand; when it is refused, the problems come back as text. Read describe_formats to write it.',
    inputSchema: {
      properties: {
        lens: {
          description: 'The lens as it would be stored. id and name may be left out.',
          type: 'object',
        },
        params: paramsSchema(),
        unit: {
          description: 'Unit code to show the values in. Defaults to the unit of the lens.',
          type: 'string',
        },
      },
      required: ['lens'],
      type: 'object',
    },
    name: 'evaluate_lens',
  },
  prices: {
    annotations: { readOnlyHint: true, untrustedContentHint: false },
    description:
      'Read the price of one unit of the Hoya ledger for each day of a period: the price and the unit it is quoted in, whether it comes from the market or from the pricing of the unit, and the value of one unit in another unit. Market prices are the ones the app has kept.',
    inputSchema: {
      properties: {
        in: {
          description: 'Code of the unit to value it in. Defaults to the reporting unit.',
          type: 'string',
        },
        since: daySchema(
          `First day. Defaults to ${WEBMCP_LIMITS.priceDays} days up to until. At most ${WEBMCP_LIMITS.priceDaysMax} days.`,
        ),
        unit: { description: 'Code of the unit to price.', type: 'string' },
        until: daySchema('Last day. Defaults to today.'),
      },
      required: ['unit'],
      type: 'object',
    },
    name: 'read_prices',
  },
  entry: {
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    description:
      'Record one entry in the Hoya ledger. An entry happens at one moment and has one or more lines; each line moves an amount of a unit from one node to another node. Take node ids and unit codes from read_ledger_summary. The entry is checked like an entry typed by hand; when it is refused, the problems come back as text and nothing is recorded.',
    inputSchema: {
      properties: {
        at: {
          description: 'When the money moved, as an ISO 8601 date-time. Defaults to now.',
          type: 'string',
        },
        lines: {
          description: 'The lines of the entry, at least one.',
          items: {
            properties: {
              amount: { description: 'The amount that leaves the from node.', type: 'number' },
              from: { description: 'Id of the node the amount leaves.', type: 'string' },
              on: daySchema('The day the line counts on. Defaults to the local day of at.'),
              tags: { description: 'Tags of the line.', items: { type: 'string' }, type: 'array' },
              to: { description: 'Id of the node the amount enters.', type: 'string' },
              toAmount: {
                description: 'The amount that enters the to node, when it differs from amount.',
                type: 'number',
              },
              toUnit: {
                description: 'Unit code of toAmount, when it differs from unit.',
                type: 'string',
              },
              unit: { description: 'Unit code of amount.', type: 'string' },
            },
            required: ['from', 'to', 'amount', 'unit'],
            type: 'object',
          },
          minItems: 1,
          type: 'array',
        },
        note: { description: 'A note for the entry.', type: 'string' },
      },
      required: ['lines'],
      type: 'object',
    },
    name: 'record_entry',
  },
  write: {
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    description: withKept(
      `Change the Hoya ledger: add, update or remove one item, merge one node into another, rename a tag or remove a tag. add and update take the whole item in body, written as describe_formats says; update replaces the whole item, so read it first with read_item. The ledger settings are the kind ledger and are only updated. Removing a rule keeps its entries. Every change is checked like a change made by hand; when it is refused, the problems come back as text and nothing changes.`,
    ),
    inputSchema: {
      properties: {
        body: {
          description: 'add and update: the whole item. add makes an id when it is left out.',
          type: 'object',
        },
        dropBetween: {
          description:
            'merge: also remove the transfers between the two nodes, which are refused otherwise. Defaults to false.',
          type: 'boolean',
        },
        from: {
          description: 'merge: id of the node merged away. renameTag: the tag as it is now.',
          type: 'string',
        },
        id: {
          description: 'remove: id of the item, code of the unit or key of the data source.',
          type: 'string',
        },
        kind: {
          description: 'add, update and remove: the kind of item; ledger is the ledger settings.',
          enum: [...ITEM_KINDS, 'ledger'],
          type: 'string',
        },
        op: {
          description: 'What to do.',
          enum: ['add', 'update', 'remove', 'merge', 'renameTag', 'removeTag'],
          type: 'string',
        },
        tag: { description: 'removeTag: the tag to remove.', type: 'string' },
        to: {
          description: 'merge: id of the node kept. renameTag: the new tag.',
          type: 'string',
        },
      },
      required: ['op'],
      type: 'object',
    },
    name: 'write_item',
  },
  realize: {
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    description:
      'Record one period of a rule of the Hoya ledger as an entry, the same as realizing it by hand. Take the rule id and the day from list_rules; a period with vars needs a value for each of them in params.',
    inputSchema: {
      properties: {
        day: daySchema('The day of the period.'),
        params: {
          description: 'Values of the vars of the period, by name, each a number.',
          type: 'object',
        },
        rule: { description: 'Id of the rule.', type: 'string' },
      },
      required: ['rule', 'day'],
      type: 'object',
    },
    name: 'realize_period',
  },
  sync: {
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    description: withKept(
      `Sync the Hoya ledger with its storage now, the same as pressing sync in the app, and read what the app said and the sync status.`,
    ),
    inputSchema: { properties: {}, type: 'object' },
    name: 'sync_now',
  },
  backup: {
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    description: withKept(
      `Keep a backup of the Hoya ledger in its storage now, the same as pressing back up in the app, and read what the app said.`,
    ),
    inputSchema: { properties: {}, type: 'object' },
    name: 'make_backup',
  },
} satisfies Record<string, ToolSpec>

/**
 * 一天的參數：說明後面接上日的寫法。
 * @param description 說明
 * @returns 參數的寫法
 */
function daySchema(description: string): ToolSchema {
  return { description: `${description} Written as YYYY-MM-DD.`, type: 'string' }
}

/**
 * 帶參數的鏡頭的參數的值。
 * @returns 參數的寫法
 */
function paramsSchema(): ToolSchema {
  return {
    description:
      'Values of the parameters of a lens, by the name written after $ in the lens. Needed only for a lens with parameters.',
    type: 'object',
  }
}

/**
 * 會改帳本或儲存空間的工具的說明：最後寫出留給人在應用程式裡做的事。
 * @param description 說明
 * @returns 說明
 */
function withKept(description: string): string {
  return `${description} Clearing the ledger, deleting all data, restoring a backup, moving to another device, keys and tokens stay with the person in the app.`
}
