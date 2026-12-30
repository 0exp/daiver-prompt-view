// copy: a `⧉` at the top right of every framed box in the transcript (the
// person's prompt, Claude's reply, a tool call, a slash command's output) that
// copies the box's own text, its markdown as written, with nothing of the frame.
// A tool call copies as the call and its result (`toolText`). It stands one
// column in from the border (`COPY_RIGHT`), not pressed against it: offsets
// of -1 put it outside the frame, where nothing showed on screen.
// A reply's corner labels it `⧉ plain` and has two more before it, `⧉ jira` and
// `⧉ gitlab`: the whole block as Jira's markup and as GitLab's markdown (`replyCorner`).
// A code fence in a reply has a `⧉` of its own, at its left, that copies the
// fence's lines alone (`partButtons`); a shell session's, its commands alone
// (`commandsOf`). A markdown table has a row of them over it, copying the whole
// table, whatever of it the screen cut or wrapped: its markdown as written, TSV,
// CSV, Jira's markup (`formats.ts`). A press shows `✓` there for a moment. Drawn in the
// fullscreen terminal alone, the one that takes clicks; on a desktop surface and
// on the main screen the frame stays as it is
import type { EngineInterface, RenderInput, RenderSurface } from 'claude-code'
import { atom, memberOf, read, update } from 'claude-code'
import { MESSAGE_FORMATS, TABLE_FORMATS } from './formats'
import { toolLine } from './history'
import type { Part } from './table'
import { widthOf } from './table'

// how long the ✓ stays after a press
export const COPIED_MS = 1500
export const COPY_GLYPH = '⧉'
export const COPIED_GLYPH = '✓'
// the columns between the button and the frame's right border
export const COPY_RIGHT = 1

// whether a message's text was just copied, one per drawn row
const copied = atom({ plugin: 'daiver-prompt-view', key: 'copied' } as const, false)

async function copyText($: EngineInterface, surface: RenderSurface, text: string, requestId: string) {
  const result = await $.ui.copy({ text, surface })
  if (!result.isCopied) {
    await $.ui.log(`daiver-prompt-view: copy: nothing copied (${result.reason})`, { to: 'debug' })
    return
  }
  await update($, memberOf(copied, { requestId }), () => true)
  await $.clock.sleep(COPIED_MS)
  await update($, memberOf(copied, { requestId }), () => false)
}

// the text of a result: as it is, Bash's stdout and stderr, else its JSON
function resultText(output: unknown) {
  if (output === undefined || output === null) return ''
  if (typeof output === 'string') return output
  if (typeof output === 'object' && typeof (output as { stdout?: unknown }).stdout === 'string') {
    const { stdout, stderr } = output as { stdout: string; stderr?: unknown }
    return [stdout, typeof stderr === 'string' ? stderr : ''].filter(part => part.trim() !== '').join('\n')
  }
  return JSON.stringify(output, null, 2)
}

// what a tool call's box copies: the call (a Bash call as its whole command,
// `$ ls -la`, any other as `Read(/a/b.ts)`) and, once it ended, its result
export function toolText(tool: string, input: unknown, output: unknown) {
  const command = (input as { command?: unknown } | null)?.command
  const call = tool === 'Bash' && typeof command === 'string' ? `$ ${command}` : toolLine(tool, input)
  const result = resultText(output).trimEnd()
  return result === '' ? call : `${call}\n\n${result}`
}

// the corner button, for the frame to hold as its last child; null where it is not drawn
export async function copyCorner($: EngineInterface, e: RenderInput<'UserMessage' | 'AssistantMessage' | 'ToolUse' | 'CommandOutput'>, text: string) {
  if (text.trim() === '') return null

  return copyButton($, e, () => Promise.resolve(text), e.requestId, 'copy')
}

// the label of the reply's button that copies the text as written
const PLAIN = { name: 'plain' }

// a reply's corner: a button per `MESSAGE_FORMATS` entry and, at their right, the one every frame has, labelled `plain`
export async function replyCorner($: EngineInterface, e: RenderInput<'AssistantMessage'>) {
  const { text } = e.props
  if (text.trim() === '') return null
  const others = await Promise.all(MESSAGE_FORMATS.map(({ name, textOf }) =>
    copyButton($, e, () => Promise.resolve(textOf(text)), `${e.requestId}:${name}`, `copy-${name}`, { isInline: true, label: name })))
  const own = await copyButton($, e, () => Promise.resolve(text), e.requestId, 'copy', { isInline: true, label: PLAIN.name })
  if (own === null || others.some(one => one === null)) return null
  const { Box } = $.ui.resolve(e)

  return (
    <Box position="absolute" top={0} right={COPY_RIGHT} flexDirection="row" columnGap={2}>
      {others}
      {own}
    </Box>
  )
}

// a row of labelled buttons, two columns between them
const rowOf = (formats: { name: string }[]) => formats.map(format => `${COPY_GLYPH} ${format.name}`).join('  ')
// what the reply's corner takes of a row: `⧉ jira  ⧉ gitlab  ⧉ plain` and a gap before it
const CORNER_COLUMNS = widthOf(`  ${rowOf([...MESSAGE_FORMATS, PLAIN])}`)
// what else a row of the frame holds: two borders, two of padding, the bullet's two
const FRAME_COLUMNS = 6

// whether a reply's first row is too long to stand beside its corner: the frame
// then gives the corner a row of its own, so it covers no text
export function isCornerApart(parts: Part[], columns: number) {
  const first = parts[0]
  if (first === undefined) return false
  const room = columns - FRAME_COLUMNS - COPY_RIGHT - CORNER_COLUMNS
  // a table's first row is its buttons', `⧉ md  ⧉ tsv  …`; a fence's `⧉ ` stands before its code
  const width = first.kind === 'table' ? widthOf(rowOf(TABLE_FORMATS))
    : first.kind === 'code' ? 2 + widthOf(first.code.split('\n')[0]!)
    : widthOf(first.text.split('\n')[0]!)
  return width > room
}

// the button itself, at a frame's top right: `id` names what was copied (a
// transcript row's requestId, a history pane's message), `text` gives the text
// at the press (a history pane's tool call reads its call and result then);
// `key` the Button's own, one per button where a site holds several;
// `isInline` leaves its placing to the caller (a code fence's own column, a
// table's row); `label` stands after the glyph
export async function copyButton($: EngineInterface, e: { surface: RenderSurface; viewport?: { isFullscreen?: boolean } }, text: () => Promise<string>, id: string, key: string, { isInline = false, label = '' } = {}) {
  if (e.surface !== 'terminal' || e.viewport?.isFullscreen !== true) return null
  const isDone = (await read($, memberOf(copied, { requestId: id }))) ?? false
  const { Box, Button } = $.ui.resolve(e as RenderInput<'Pane'>)
  const button = (
    <Button
      key={key}
      label={`${isDone ? COPIED_GLYPH : COPY_GLYPH}${label && ` ${label}`}`}
      plain
      dimColor={!isDone}
      onPress={press => void text().then(one => copyText($, press.surface, one, id)).catch(() => undefined)}
    />
  )
  if (isInline) return button

  return (
    <Box position="absolute" top={0} right={COPY_RIGHT}>
      {button}
    </Box>
  )
}

// the fences whose lines are a shell's; an untagged fence is one when its first line is a command
const SHELLS = new Set(['sh', 'bash', 'zsh', 'fish', 'shell', 'console', 'terminal', 'shell-session', 'sh-session', 'shellsession'])
// a command line as a shell session shows it: `$ ` or `% ` and the command
const PROMPT = /^\s*[$%] /

// what a fence's button copies: in a shell's fence written as a session (its
// commands after a `$ ` or `% ` prompt), the commands alone, their prompts and
// the output between them dropped, a command continued by a trailing `\` kept
// whole; any other fence, its lines as written
export function commandsOf(lang: string, code: string) {
  const lines = code.split('\n')
  const first = lines.find(line => line.trim() !== '') ?? ''
  const isShell = SHELLS.has(lang) || (lang === '' && PROMPT.test(first))
  if (!isShell || !lines.some(line => PROMPT.test(line))) return code

  const commands: string[] = []
  let isContinued = false
  for (const line of lines) {
    if (isContinued) commands.push(line)
    else if (PROMPT.test(line)) commands.push(line.replace(PROMPT, ''))
    else continue
    isContinued = /\\\s*$/.test(line)
  }
  return commands.join('\n')
}

// the copy buttons of each part of a reply block: a code fence's copies its
// lines alone, without its markers; a table has a row of them, one per format
// (`TABLE_FORMATS`), each labelled with its name; null for prose, an empty
// fence, and where buttons are not drawn
export async function partButtons($: EngineInterface, e: RenderInput<'AssistantMessage'>, parts: Part[]) {
  const { Box } = $.ui.resolve(e)
  const count = { code: 0, table: 0 }
  const button = (name: string, text: string, label = '') =>
    copyButton($, e, () => Promise.resolve(text), `${e.requestId}:${name}`, name, { isInline: true, label })

  return Promise.all(parts.map(async part => {
    if (part.kind === 'text') return null
    const name = `${part.kind}${count[part.kind]++}`
    if (part.kind === 'code') {
      const text = commandsOf(part.lang, part.code)
      return text.trim() === '' ? null : button(name, text)
    }
    const row = await Promise.all(TABLE_FORMATS.map(format => button(`${name}-${format.name}`, format.textOf(part), format.name)))
    if (row.some(one => one === null)) return null
    return <Box flexDirection="row" flexWrap="wrap" columnGap={2}>{row}</Box>
  }))
}
