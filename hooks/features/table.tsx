// table: markdown tables in a framed reply, drawn by the mod. The engine sizes
// a table to the terminal's width, not to the box it is drawn in, so inside a
// frame (two borders and a column of padding each side) its right edge is cut
// or its corners wrap to the next row. Here every column is a Box as wide as
// its widest cell that shrinks with the room it has (`flexShrink`), so the
// grid lines and the cells of one column always keep one width; the vertical
// lines are absolute columns of `│` stretched over the row and clipped to it
import type { Elements } from 'claude-code'

export type Align = 'left' | 'center' | 'right'
export type Table = { header: string[]; align: Align[]; rows: string[][] }
// a code fence: `text` the fence as written (its markers, info string and
// lines, moved left by the fence's own indent), `code` its lines alone, `lang`
// the info string's first word, lowercased ('' with none). A table's `text` is
// its markdown as written, moved left by the header's indent
export type Part = { kind: 'text'; text: string } | { kind: 'table'; text: string; table: Table } | { kind: 'code'; text: string; code: string; lang: string }

type Els = Pick<Elements['terminal'], 'Box' | 'Text' | 'Markdown'>

const FENCE = /^\s{0,3}(`{3,}|~{3,})/
export const DELIMITER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/
const ITEMS = { left: 'flex-start', center: 'center', right: 'flex-end' } as const

// a row's cells: outer pipes dropped, `\|` kept as a pipe, a pipe inside `code` kept
export function cellsOf(line: string) {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1)
  const cells: string[] = []
  let cell = ''
  let code = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!
    if (c === '\\' && s[i + 1] === '|') {
      cell += '|'
      i++
      continue
    }
    if (c === '`') code = !code
    if (c === '|' && !code) {
      cells.push(cell.trim())
      cell = ''
      continue
    }
    cell += c
  }
  cells.push(cell.trim())
  return cells
}

function alignOf(cell: string): Align {
  const c = cell.trim()
  if (c.startsWith(':') && c.endsWith(':')) return 'center'
  if (c.endsWith(':')) return 'right'
  return 'left'
}

// a reply's text cut into its markdown tables, its code fences and the text
// around them; a table inside a code fence stays in the fence. A fence not
// closed (a reply still streaming) runs to the end of the text
export function partsOf(text: string): Part[] {
  const lines = text.split('\n')
  const parts: Part[] = []
  let prose: string[] = []
  const flush = () => {
    const body = prose.join('\n').replace(/^\s*\n/, '').trimEnd()
    if (body.trim()) parts.push({ kind: 'text', text: body })
    prose = []
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const open = FENCE.exec(line)
    if (open) {
      flush()
      const mark = open[1]!
      const indent = line.length - line.trimStart().length
      // a line of the fence loses as many leading spaces as the fence has, no more
      const dedent = (one: string) => one.replace(new RegExp(`^ {0,${indent}}`), '')
      const body: string[] = []
      let close: string | undefined
      for (i++; i < lines.length; i++) {
        const end = FENCE.exec(lines[i]!)?.[1]
        if (end && end[0] === mark[0] && end.length >= mark.length && lines[i]!.trim() === end) {
          close = lines[i]!
          break
        }
        body.push(dedent(lines[i]!))
      }
      const raw = [dedent(line), ...body, ...(close === undefined ? [] : [dedent(close)])]
      const lang = (line.trimStart().slice(mark.length).trim().split(/\s+/)[0] ?? '').toLowerCase()
      parts.push({ kind: 'code', text: raw.join('\n'), code: body.join('\n'), lang })
      continue
    }
    const next = lines[i + 1]
    const header = line.includes('|') ? cellsOf(line) : []
    if (header.length && next !== undefined && DELIMITER.test(next) && cellsOf(next).length === header.length) {
      flush()
      const align = cellsOf(next).map(alignOf)
      const rows: string[][] = []
      const start = i
      i += 2
      while (i < lines.length && lines[i]!.includes('|') && lines[i]!.trim() && !FENCE.test(lines[i]!)) {
        const cells = cellsOf(lines[i]!)
        rows.push(header.map((_, n) => cells[n] ?? ''))
        i++
      }
      i--
      const indent = line.length - line.trimStart().length
      const source = lines.slice(start, i + 1).map(one => one.replace(new RegExp(`^\\s{0,${indent}}`), '').trimEnd()).join('\n')
      parts.push({ kind: 'table', text: source, table: { header, align, rows } })
      continue
    }
    prose.push(line)
  }
  flush()
  return parts
}

// the text a cell shows, its inline markdown dropped: what its width is counted by
export function plainOf(cell: string) {
  return cell
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/\*(\S(?:.*?\S)?)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
}

function isWide(cp: number) {
  return (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3)
    || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xff60)
    || (cp >= 0xffe0 && cp <= 0xffe6) || (cp >= 0x1f300 && cp <= 0x1faff) || (cp >= 0x20000 && cp <= 0x3fffd)
}

// cells a text takes on the terminal: wide (CJK, emoji) twice, joiners and marks none
export function widthOf(text: string) {
  let width = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    if (cp < 32 || (cp >= 0x300 && cp <= 0x36f) || cp === 0x200d || (cp >= 0xfe00 && cp <= 0xfe0f)) continue
    width += isWide(cp) ? 2 : 1
  }
  return width
}

// each column's width as drawn when the room allows: its widest cell and a column of padding each side
export function widthsOf(table: Table) {
  return table.header.map((head, i) =>
    Math.max(1, widthOf(plainOf(head)), ...table.rows.map(row => widthOf(plainOf(row[i] ?? '')))) + 2)
}

export function drawTable(t: Els, table: Table) {
  const { Box, Text, Markdown } = t
  const widths = widthsOf(table)
  const last = widths.length - 1
  // a cell wraps to at most as many rows as it has characters
  const tall = Math.min(1000, Math.max(...widths))
  const bar = Array.from({ length: tall }, () => '│').join('\n')

  const glyph = (ch: string) => (
    <Box width={1} flexShrink={0}>
      <Text>{ch}</Text>
    </Box>
  )
  const column = () => (
    <Box width={1} flexShrink={0}>
      <Box position="absolute" top={0} bottom={0} left={0} width={1} overflow="hidden">
        <Text>{bar}</Text>
      </Box>
    </Box>
  )
  const line = (left: string, middle: string, right: string) => (
    <Box flexDirection="row" height={1} overflow="hidden">
      {glyph(left)}
      {widths.map((width, i) => [
        <Box width={width} minWidth={3} flexShrink={1} height={1} overflow="hidden">
          <Text>{'─'.repeat(width)}</Text>
        </Box>,
        glyph(i === last ? right : middle),
      ])}
    </Box>
  )
  const row = (cells: string[], isHeader: boolean) => (
    <Box flexDirection="row">
      {column()}
      {cells.map((cell, i) => [
        <Box width={widths[i]!} minWidth={3} flexShrink={1} paddingX={1} flexDirection="column" alignItems={ITEMS[table.align[i] ?? 'left']}>
          {isHeader
            ? <Text bold>{plainOf(cell) || ' '}</Text>
            : plainOf(cell) === cell ? <Text>{cell || ' '}</Text> : <Markdown text={cell} />}
        </Box>,
        column(),
      ])}
    </Box>
  )

  return (
    <Box flexDirection="column">
      {line('┌', '┬', '┐')}
      {row(table.header, true)}
      {line('├', '┼', '┤')}
      {table.rows.map(cells => row(cells, false))}
      {line('└', '┴', '┘')}
    </Box>
  )
}

// a reply block drawn by the mod: the bullet that opens a reply, then each run
// of text as the engine's markdown, each table as above, and each code fence
// as the engine's markdown. `buttons` holds each part's copy buttons, null where
// none is drawn: a fence's in a column of its own at the left, a table's a row
// over it, so neither covers anything and a table keeps the frame's width
export function drawReply(t: Els, parts: Part[], isFirstOfReply: boolean, buttons: unknown[] = []) {
  const { Box, Text, Markdown } = t
  const draw = (part: Part, n: number) => {
    const body = part.kind === 'table' ? drawTable(t, part.table) : <Markdown text={part.text} />
    const button = buttons[n] ?? null
    if (button === null) return body
    if (part.kind === 'table') {
      return (
        <Box flexDirection="column">
          {button as never}
          {body}
        </Box>
      )
    }
    return (
      <Box flexDirection="row">
        <Box flexShrink={0} marginRight={1}>
          {button as never}
        </Box>
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          {body}
        </Box>
      </Box>
    )
  }
  return (
    <Box flexDirection="row">
      <Box width={2} flexShrink={0}>
        <Text>{isFirstOfReply ? '●' : ' '}</Text>
      </Box>
      <Box flexDirection="column" flexGrow={1} flexShrink={1} gap={1}>
        {parts.map(draw)}
      </Box>
    </Box>
  )
}
