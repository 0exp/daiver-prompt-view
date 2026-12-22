// formats: a reply's markdown table as the text of another place: TSV and CSV
// for a spreadsheet, each cell as the plain text it shows, and Jira's wiki
// markup, each cell's inline markdown turned into Jira's own. The table's
// buttons (`partButtons` in `copy.tsx`) copy these
import type { Part, Table } from './table'

// how a format writes each piece of a cell's inline markdown; `text` a literal
type Writer = {
  text: (text: string) => string
  code: (code: string) => string
  link: (label: string, url: string) => string
  image: (alt: string, url: string) => string
  bold: (inner: string) => string
  italic: (inner: string) => string
  strike: (inner: string) => string
  lineBreak: string
}

// code first, so nothing inside it is read as markdown; `*x*`, `_x_` and
// `__x__` only at a word's edge, so `2*3*4` and `snake_case` stay as they are
const EDGE = '(?<![\\p{L}\\p{N}_*])'
const END = '(?![\\p{L}\\p{N}_*])'
const INLINE = new RegExp([
  '(?<tick>`+)(?<code>.*?[^`])\\k<tick>(?!`)',
  '\\\\(?<escaped>[!-/:-@\\[-`{-~])',
  '(?<bang>!?)\\[(?<label>[^\\]]*)\\]\\((?<url>[^)\\s]*)(?:\\s+"[^"]*")?\\)',
  '<(?<auto>https?://[^>\\s]+)>',
  '(?<br><br\\s*/?>)',
  '\\*\\*(?<bold>\\S(?:.*?\\S)??)\\*\\*',
  `${EDGE}__(?<bold2>\\S(?:.*?\\S)??)__${END}`,
  '~~(?<strike>\\S(?:.*?\\S)??)~~',
  `${EDGE}\\*(?<italic>\\S(?:.*?\\S)??)\\*${END}`,
  `${EDGE}_(?<italic2>\\S(?:.*?\\S)??)_${END}`,
].join('|'), 'giu')

function write(w: Writer, cell: string): string {
  let out = ''
  let at = 0
  for (const match of cell.matchAll(INLINE)) {
    out += w.text(cell.slice(at, match.index))
    at = match.index + match[0].length
    const g = match.groups as Record<string, string | undefined>
    const bold = g.bold ?? g.bold2
    const italic = g.italic ?? g.italic2
    if (g.code !== undefined) out += w.code(g.code.trim())
    else if (g.escaped !== undefined) out += w.text(g.escaped)
    else if (g.url !== undefined) out += g.bang ? w.image(g.label ?? '', g.url) : w.link(write(w, g.label ?? ''), g.url)
    else if (g.auto !== undefined) out += w.link('', g.auto)
    else if (g.br !== undefined) out += w.lineBreak
    else if (bold !== undefined) out += w.bold(write(w, bold))
    else if (g.strike !== undefined) out += w.strike(write(w, g.strike))
    else if (italic !== undefined) out += w.italic(write(w, italic))
  }
  return out + w.text(cell.slice(at))
}

const same = (text: string) => text
const PLAIN: Writer = {
  text: same,
  code: same,
  link: (label, url) => label || url,
  image: (alt, url) => alt || url,
  bold: same,
  italic: same,
  strike: same,
  lineBreak: ' ',
}

// Jira's own marks in a literal text: a macro's braces, a link's brackets, a
// cell's pipe, a `*`, and a `_` at a word's edge
const jiraText = (text: string) => text
  .replace(/[{}[\]|*]/g, '\\$&')
  .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
const jiraUrl = (url: string) => url.replace(/\|/g, '%7C')
const JIRA: Writer = {
  text: jiraText,
  code: code => `{{${jiraText(code)}}}`,
  link: (label, url) => label ? `[${label}|${jiraUrl(url)}]` : `[${jiraUrl(url)}]`,
  image: (_, url) => `!${jiraUrl(url)}!`,
  bold: inner => `*${inner}*`,
  italic: inner => `_${inner}_`,
  strike: inner => `-${inner}-`,
  lineBreak: '\\\\ ',
}

const quoted = (cell: string) => `"${cell.replace(/"/g, '""')}"`

function sheetOf(table: Table, separator: string, isQuoted: (cell: string) => boolean) {
  return [table.header, ...table.rows]
    .map(row => row.map(cell => {
      const plain = write(PLAIN, cell).replace(/\s+/g, ' ').trim()
      return isQuoted(plain) ? quoted(plain) : plain
    }).join(separator))
    .join('\n')
}

// a tab never stands in a cell; a cell that opens with `"` is quoted, as a
// spreadsheet would take the quote for its own
export const tsvOf = (table: Table) => sheetOf(table, '\t', cell => cell.startsWith('"'))

// RFC 4180: a cell with a comma or a quote is quoted, its quotes doubled
export const csvOf = (table: Table) => sheetOf(table, ',', cell => /[",]/.test(cell))

// an empty cell holds a space: Jira reads `||` as a header's mark
export function jiraOf(table: Table) {
  const line = (row: string[], mark: string) => mark + row.map(cell => write(JIRA, cell).trim() || ' ').join(mark) + mark
  return [line(table.header, '||'), ...table.rows.map(row => line(row, '|'))].join('\n')
}

// a table's buttons, in order: the first copies its markdown as written
export const TABLE_FORMATS: { name: string; textOf: (part: Extract<Part, { kind: 'table' }>) => string }[] = [
  { name: 'md', textOf: part => part.text },
  { name: 'tsv', textOf: part => tsvOf(part.table) },
  { name: 'csv', textOf: part => csvOf(part.table) },
  { name: 'jira', textOf: part => jiraOf(part.table) },
]
