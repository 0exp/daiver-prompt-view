// formats: a reply's markdown table as the text of another place: TSV and CSV
// for a spreadsheet, each cell as the plain text it shows, and Jira's wiki
// markup, each cell's inline markdown turned into Jira's own. The table's
// buttons (`partButtons` in `copy.tsx`) copy these. A whole reply turns into
// Jira's markup too (`jiraMessage`), and into GitLab's markdown
// (`gitlabMessage`), for the reply's corner (`replyCorner`)
import type { Part, Table } from './table'
import { cellsOf, DELIMITER, partsOf } from './table'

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

// the languages Jira's {code} highlights, by the names a fence gives them; any
// other makes Jira print an error over the block, so it goes in {noformat}
const JIRA_LANGS: Record<string, string> = {
  bash: 'bash', sh: 'bash', zsh: 'bash', fish: 'bash', shell: 'bash', console: 'bash',
  c: 'c', cpp: 'c++', 'c++': 'c++', cs: 'c#', csharp: 'c#', 'c#': 'c#', css: 'css', erlang: 'erlang',
  go: 'go', golang: 'go', groovy: 'groovy', haskell: 'haskell', html: 'html', java: 'java',
  js: 'javascript', jsx: 'javascript', javascript: 'javascript', ts: 'javascript', tsx: 'javascript', typescript: 'javascript',
  json: 'json', lua: 'lua', perl: 'perl', php: 'php', py: 'python', python: 'python', r: 'r',
  rb: 'ruby', ruby: 'ruby', scala: 'scala', sql: 'sql', swift: 'swift', xml: 'xml', yaml: 'yaml', yml: 'yaml',
}

function jiraCode(lang: string, code: string) {
  const name = Object.hasOwn(JIRA_LANGS, lang) && !code.includes('{code') ? JIRA_LANGS[lang] : undefined
  return name === undefined ? `{noformat}\n${code}\n{noformat}` : `{code:${name}}\n${code}\n{code}`
}

const RULE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/
const QUOTE = /^\s{0,3}>\s?/
const ITEM = /^(\s*)(?:[-*+]|(\d+)[.)])\s+(.*)$/
const TASK = /^\[([ xX])\]\s+/

// prose, line by line. A list's marks are its levels' (`*` a bullet, `#` a
// number); the blank lines between its items go, since Jira ends a list at one.
// A numbered list that starts past 1 (one a code block has cut in two) keeps
// its numbers as text: Jira would count it from 1 again
function jiraProse(text: string) {
  const lines = text.split('\n')
  const out: string[] = []
  let levels: { indent: number; mark: string }[] = []
  let isGap = false
  const add = (line: string) => {
    if (isGap && out.length > 0) out.push('')
    isGap = false
    out.push(line)
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (line.trim() === '') {
      isGap = true
      continue
    }
    const heading = HEADING.exec(line)
    if (heading || RULE.test(line)) {
      levels = []
      add(heading ? `h${heading[1]!.length}. ${write(JIRA, heading[2]!)}` : '----')
      continue
    }
    if (QUOTE.test(line)) {
      const quote: string[] = []
      for (; i < lines.length && QUOTE.test(lines[i]!); i++) quote.push(lines[i]!.replace(QUOTE, ''))
      i--
      levels = []
      add(`{quote}\n${jiraMessage(quote.join('\n'))}\n{quote}`)
      continue
    }
    const item = ITEM.exec(line)
    if (item) {
      const indent = item[1]!.length
      const number = item[2]
      if (levels.length > 0) isGap = false
      while (levels.length > 1 && indent < levels.at(-1)!.indent) levels.pop()
      const level = levels.at(-1)
      const isSame = level !== undefined && indent < level.indent + 2
      const isKept = isSame && (level.mark === '*') === (number === undefined)
      if (isSame && !isKept) levels.pop()
      if (!isKept) levels.push({ indent, mark: number === undefined ? '*' : Number(number) === 1 ? '#' : '' })
      const body = item[3]!
      const task = TASK.exec(body)
      const content = (task ? (task[1] === ' ' ? '☐ ' : '☑ ') : '') + write(JIRA, task ? body.slice(task[0].length) : body)
      if (levels.at(-1)!.mark === '') {
        // apart from a list over it, whose last item would take it in
        if (/^[*#]+ /.test(out.at(-1) ?? '')) isGap = true
        add(`${number}. ${content}`)
      } else {
        add(`${levels.map(one => one.mark).join('')} ${content}`)
      }
      continue
    }
    // an indented line goes on with its item, a line after a gap ends the list
    if (levels.length > 0 && /^\s{2,}/.test(line)) isGap = false
    else if (isGap) levels = []
    add(write(JIRA, line.trim()))
  }
  return out.join('\n')
}

// a whole message's markdown as Jira's wiki markup
export function jiraMessage(text: string): string {
  return partsOf(text)
    .map(part => part.kind === 'table' ? jiraOf(part.table) : part.kind === 'code' ? jiraCode(part.lang, part.code) : jiraProse(part.text))
    .join('\n\n')
}

// what GitLab would take for its own in a line of prose: a tag it drops from
// the page (`<id>`), a mention that notifies someone (`@name`). Matched before
// them and kept as written: code, an escape, a link's target, a bare address,
// the tags GitLab draws. References (`#12`, `!34`) stay live
const GITLAB_INLINE = new RegExp([
  '(`+).*?[^`]\\1(?!`)',
  '\\\\.',
  '\\]\\([^)]*\\)',
  '<?https?://[^\\s>]+>?',
  '</?(?:br|details|summary|kbd|sub|sup)\\b[^>]*>',
  '(?<own><(?=[a-z/!?])|(?<![\\p{L}\\p{N}_./@-])@(?=[a-z0-9_]))',
].join('|'), 'giu')

const gitlabLine = (line: string) =>
  line.replace(GITLAB_INLINE, (found, ...rest) => (rest.at(-1) as { own?: string }).own === undefined ? found : `\\${found}`)

const QUOTES = /^(?:\s{0,3}>\s?)+/
// a fence at any depth of a list; a backtick one has no backtick after its marks
const FENCE_OPEN = /^\s*(?:(?:[-*+]|\d+[.)])\s+)*(`{3,}(?!.*`)|~{3,})/
// lines no break may follow or stand before: a block of its own, a link's definition
const APART = /^\s*(?:<\/?(?:details|summary)\b|\[[^\]]+\]:)/i

// a whole message's markdown as GitLab shows it the way the terminal does:
// GitLab joins the lines of a paragraph into one, so each but the last ends in
// a `\`, its hard break. Code blocks and tables stay as written, a table
// followed at once by text gets the blank line that ends it
export function gitlabMessage(text: string) {
  const lines = text.split('\n')
  const bare = lines.map(line => line.replace(QUOTES, ''))
  const isQuoted = (i: number) => QUOTES.test(lines[i]!)
  const isTable = (i: number) => {
    const next = bare[i + 1]
    return bare[i]!.includes('|') && next !== undefined && DELIMITER.test(next) && cellsOf(next).length === cellsOf(bare[i]!).length
  }
  // whether a line is a paragraph's, or an item's, that the next may go on with
  const isProse = (i: number) => {
    const line = bare[i]!
    return line.trim() !== '' && !HEADING.test(line) && !RULE.test(line) && !APART.test(line) && !FENCE_OPEN.test(line) && !isTable(i)
  }
  const out: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const mark = FENCE_OPEN.exec(bare[i]!)?.[1]
    if (mark !== undefined) {
      out.push(lines[i]!)
      for (i++; i < lines.length; i++) {
        out.push(lines[i]!)
        const end = bare[i]!.trim()
        if (end.length >= mark.length && end === mark[0]!.repeat(end.length)) break
      }
      continue
    }
    if (isTable(i)) {
      out.push(gitlabLine(lines[i]!), lines[i + 1]!)
      for (i += 2; i < lines.length && bare[i]!.includes('|') && !FENCE_OPEN.test(bare[i]!); i++) out.push(gitlabLine(lines[i]!))
      i--
      if (i + 1 < lines.length && isProse(i + 1)) out.push(isQuoted(i) && isQuoted(i + 1) ? '>' : '')
      continue
    }
    const goesOn = i + 1 < lines.length && isProse(i) && isProse(i + 1) && !ITEM.test(bare[i + 1]!)
      && isQuoted(i) === isQuoted(i + 1) && !/(?:\\| {2}|<br\s*\/?>)$/i.test(lines[i]!)
    out.push(gitlabLine(lines[i]!) + (goesOn ? '\\' : ''))
  }
  return out.join('\n')
}

// a reply's own buttons, before `⧉ plain`, the text as written
export const MESSAGE_FORMATS: { name: string; textOf: (text: string) => string }[] = [
  { name: 'jira', textOf: jiraMessage },
  { name: 'gitlab', textOf: gitlabMessage },
]

// a table's buttons, in order: the first copies its markdown as written
export const TABLE_FORMATS: { name: string; textOf: (part: Extract<Part, { kind: 'table' }>) => string }[] = [
  { name: 'md', textOf: part => part.text },
  { name: 'tsv', textOf: part => tsvOf(part.table) },
  { name: 'csv', textOf: part => csvOf(part.table) },
  { name: 'jira', textOf: part => jiraOf(part.table) },
]
