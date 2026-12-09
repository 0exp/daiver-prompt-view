// copy: a `⧉` at the top right of every framed box in the transcript (the
// person's prompt, Claude's reply, a tool call, a slash command's output) that
// copies the box's own text, its markdown as written, with nothing of the frame.
// A tool call copies as the call and its result (`toolText`). It stands one
// column in from the border (`COPY_RIGHT`), not pressed against it: offsets
// of -1 put it outside the frame, where nothing showed on screen.
// A code fence in a reply has a `⧉` of its own, at its right, that copies the
// fence's lines alone (`codeButtons`); a shell session's, its commands alone
// (`commandsOf`). A press shows `✓` there for a moment. Drawn in the
// fullscreen terminal alone, the one that takes clicks; on a desktop surface and
// on the main screen the frame stays as it is
import type { EngineInterface, RenderInput, RenderSurface } from 'claude-code'
import { atom, memberOf, read, update } from 'claude-code'
import { toolLine } from './history'
import type { Part } from './table'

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

// the button itself, at a frame's top right: `id` names what was copied (a
// transcript row's requestId, a history pane's message), `text` gives the text
// at the press (a history pane's tool call reads its call and result then);
// `key` the Button's own, one per button where a site holds several;
// `isInline` leaves its placing to the caller (a code fence's own column)
export async function copyButton($: EngineInterface, e: { surface: RenderSurface; viewport?: { isFullscreen?: boolean } }, text: () => Promise<string>, id: string, key: string, isInline = false) {
  if (e.surface !== 'terminal' || e.viewport?.isFullscreen !== true) return null
  const isDone = (await read($, memberOf(copied, { requestId: id }))) ?? false
  const { Box, Button } = $.ui.resolve(e as RenderInput<'Pane'>)
  const button = (
    <Button
      key={key}
      label={isDone ? COPIED_GLYPH : COPY_GLYPH}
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

// a copy button per code fence of a reply block, in order: each copies the
// fence's lines alone, without its markers; null where buttons are not drawn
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

export async function codeButtons($: EngineInterface, e: RenderInput<'AssistantMessage'>, parts: Part[]) {
  const fences = parts.flatMap(part => part.kind === 'code' ? [commandsOf(part.lang, part.code)] : [])
  return Promise.all(fences.map((code, n) =>
    code.trim() === '' ? null : copyButton($, e, () => Promise.resolve(code), `${e.requestId}:code${n}`, `code${n}`, true)))
}
