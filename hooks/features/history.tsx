// history: the session's story in a pane at the right (the `history` option,
// /daiver-prompt-view:history:show): the prompts the person sent, the slash
// commands the person ran, and Claude's answers (its text and its tool calls),
// as the `historyMode` option picks
// (/daiver-prompt-view:history:mode): `fullstory` both, the prompts and
// commands pushed to the right and the answers to the left, `questions` or `answers` one side
// alone, the pane's whole width. A × in its corner closes it; the messages
// live in $.state, so they outlive a reload
import { atom, read, update } from 'claude-code'
import type { CommandRunInput, CommandRunResult, EngineInterface, On, PromptSubmitInput } from 'claude-code'
import { command, failed } from '../shared/commands'
import { config, frameStyle, HISTORY_MODES, HISTORY_VIEWS, hoverStyle, writeConfig } from '../shared/config'
import { setOption } from '../shared/options'
import { transcriptPath } from '../shared/files'
import { hexOf, THEMES } from '../shared/themes'
import { copyButton, toolText } from './copy'
import { noteSubagentCalls } from './tool'
import type { Answer, Prompt, Ran } from '../../types'

export const HISTORY = command('history', 'show')
export const HISTORY_MODE = command('history', 'mode')
export const HISTORY_VIEW = command('history', 'view')
export const PANE = 'history'
const KEEP = 1000

// the transcript row of a prompt, by its text, as the UserMessage render hook
// (prompt.tsx) sees it while the row is on screen: the last resort of a jump
const rows = new Map<string, string>()
export const noteRow = (text: string, requestId: string) => void rows.set(text, requestId)
// a command's output row, by `/name args`, as the CommandOutput render hook
// (command.tsx) sees it: where a press on the command scrolls first
const commandRows = new Map<string, string>()
const commandLine = (name: string, args: string) => `/${name}${args.trim() === '' ? '' : ` ${args.trim()}`}`
export const noteCommandRow = (name: string, args: string, requestId: string) => void commandRows.set(commandLine(name, args), requestId)

// the text of a stored user row: its text blocks joined
const textOf = (content: readonly { type: string; text?: string }[]) =>
  content
    .filter(block => block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')

// a tool call as the pane names it: the tool and its main argument, one line
// (`Bash(ls -la)`, `Read(/src/a.ts)`), the tool alone when it has none
const ARGUMENTS = ['command', 'file_path', 'notebook_path', 'path', 'pattern', 'url', 'query', 'skill', 'description', 'subject', 'prompt']
const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

export function toolLine(name: string, input: unknown) {
  const fields = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {}
  const key = ARGUMENTS.find(one => typeof fields[one] === 'string' && (fields[one] as string).trim() !== '')

  return key === undefined ? name : `${name}(${cut((fields[key] as string).trim().split('\n')[0]!, 80)})`
}

// the blocks of one of Claude's rows as the pane lists them: each text and
// each tool call (thinking and empty text left out)
export function answersOf(content: readonly { type: string; [field: string]: unknown }[], uuid: string, at: number) {
  const found: Answer[] = []

  for (const block of content) {
    if (block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') {
      found.push({ kind: 'text', text: block.text.trim(), at, uuid })
    } else if (block.type === 'tool_use' && typeof block.name === 'string') {
      found.push({ kind: 'tool', text: toolLine(block.name, block.input), at, uuid, ...(typeof block.id === 'string' ? { toolUseId: block.id } : {}) })
    }
  }

  return found
}

// the session's transcript rows: user rows with the prompt as
// `message.content` and the row's `uuid`, Claude's rows with their blocks; a
// subagent's rows (`isSidechain`) are left out
async function transcriptRows($: EngineInterface) {
  const path = await transcriptPath($)
  const found = { prompts: new Map<string, string>(), answers: [] as Answer[], commands: [] as Ran[] }

  if (!(await $.fs.exists(path))) return found

  for (const line of (await $.fs.read(path)).split('\n')) {
    if (line === '') continue
    try {
      const row = JSON.parse(line) as { type?: unknown; uuid?: unknown; isMeta?: unknown; isSidechain?: unknown; timestamp?: unknown; message?: { content?: unknown } }
      if (typeof row.uuid !== 'string' || row.isSidechain === true) continue
      const content = row.message?.content
      // a slash command's echo: a user row (a built-in command) or a local_command
      // row (a plugin's) with its name and arguments; its output, the next
      // local_command row's stdout
      const local = row.type === 'system' && (row as { subtype?: unknown }).subtype === 'local_command' ? (row as { content?: unknown }).content : undefined
      const echo = row.type === 'user' && row.isMeta !== true && typeof content === 'string' ? content : typeof local === 'string' ? local : ''
      const name = /<command-name>\/?([^<]*)<\/command-name>/.exec(echo)
      const output = typeof local === 'string' ? /<local-command-stdout>([\s\S]*?)<\/local-command-stdout>/.exec(local)?.[1] : undefined
      if (name !== null) {
        const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(echo)?.[1] ?? ''
        const at = typeof row.timestamp === 'string' ? Date.parse(row.timestamp) : NaN
        if (!Number.isNaN(at)) found.commands.push({ name: name[1]!.trim(), args: args.trim(), output: '', at, uuid: row.uuid })
      } else if (output !== undefined) {
        const last = found.commands.at(-1)
        if (last !== undefined && last.output === '') last.output = output.trim()
      } else if (row.type === 'user' && row.isMeta !== true && typeof content === 'string') {
        found.prompts.set(content, row.uuid)
      } else if (row.type === 'assistant' && Array.isArray(row.message?.content)) {
        const at = typeof row.timestamp === 'string' ? Date.parse(row.timestamp) : NaN
        if (!Number.isNaN(at)) found.answers.push(...answersOf(row.message.content as { type: string }[], row.uuid, at))
      }
    } catch {
      // a line that is not JSON (a write in progress) is skipped
    }
  }

  return found
}

// an answer's own key: its row and what it is in the row
const answerKey = (one: Answer) => `${one.uuid}:${one.toolUseId ?? one.text}`

// a new tag declines what an earlier shape of Prompt stored
const prompts = atom({ plugin: 'daiver-prompt-view', key: 'prompts' } as const, [], { shape: 'prompts-2' })
const answers = atom({ plugin: 'daiver-prompt-view', key: 'answers' } as const, [], { shape: 'answers-1' })
const commands = atom({ plugin: 'daiver-prompt-view', key: 'commands' } as const, [], { shape: 'commands-1' })
// the pane scrolls by messages, itself: how many of the newest it scrolled past
const skip = atom({ plugin: 'daiver-prompt-view', key: 'skip' } as const, 0)

// the pane, its body on the theme's pane background (darker than the terminal's),
// in the whole window with the historyView option's `full`: Claude Code seats it
// so only when the person asked (a command, a press), so on a session's start
// it opens at the side; Esc takes it back there
function open($: EngineInterface, view = config.historyView) {
  return $.ui.open({ id: PANE, title: 'History', backgroundColor: hexOf(THEMES[config.theme]!.paneBackground), ...(view === 'full' ? { placement: 'full' as const } : {}) })
}

// turns the option, writes it to the config file, opens or closes the pane
// (the buttons row too)
export async function show($: EngineInterface, value: boolean) {
  const deny = await setOption($, 'history', value)

  if (deny !== undefined) return `The prompt history pane was not changed: ${deny}`

  config.history = value
  await writeConfig($)
  if (value) await open($)
  else await $.ui.close({ id: PANE })
  $.ui.invalidate('ui.render')

  return value ? 'The prompt history pane is now shown.' : 'The prompt history pane is now hidden.'
}

// sets the historyView option and moves an open pane there (the command, and
// the switch in the pane's header)
async function setView($: EngineInterface, value: string) {
  const deny = await setOption($, 'historyView', value)

  if (deny !== undefined) return `The history pane's place was not changed: ${deny}`

  config.historyView = value
  // the pane itself is asked for, not the option: a reload of the mod starts from
  // the saved option while the pane stays open
  if ((await $.ui.panes()).some(pane => pane.id === PANE)) await open($)
  $.ui.invalidate('ui.render')

  return value === 'full' ? 'The history pane now opens in the whole window.' : 'The history pane now opens beside the chat.'
}

// the prompts of this session as Claude Code itself logged them, with their
// times: ~/.claude/history.jsonl, a JSON line per prompt typed at any session
// ({ display, timestamp, sessionId }); so the pane lists the prompts sent
// before the mod loaded too
async function logged($: EngineInterface) {
  const path = `${await $.env.get('HOME')}/.claude/history.jsonl`

  if (!(await $.fs.exists(path))) return []
  const session = await $.session.id()
  const list: Prompt[] = []

  for (const line of (await $.fs.read(path)).split('\n')) {
    if (line === '') continue
    try {
      const row = JSON.parse(line) as { display?: unknown; timestamp?: unknown; sessionId?: unknown }
      if (row.sessionId === session && typeof row.display === 'string' && typeof row.timestamp === 'number' && !row.display.startsWith('/')) {
        list.push({ text: row.display, at: row.timestamp })
      }
    } catch {
      // a line that is not JSON (a write in progress) is skipped
    }
  }

  return list
}

// on the session start: the list is seeded from Claude Code's own log (what
// the mod collected itself is kept where the log has no row for it), and the
// pane opens when the option is on
export async function startHistory($: EngineInterface) {
  const seed = await logged($)

  if (seed.length > 0) {
    await update($, prompts, mine => {
      const known = new Set(seed.map(one => `${one.at}:${one.text}`))
      return [...seed, ...mine.filter(one => !known.has(`${one.at}:${one.text}`))].sort((a, b) => a.at - b.at).slice(-KEEP)
    })
  }
  const transcript = await transcriptRows($)
  const story = transcript.answers

  if (story.length > 0) {
    await update($, answers, mine => {
      const known = new Set(story.map(answerKey))
      return [...story, ...mine.filter(one => !known.has(answerKey(one)))].sort((a, b) => a.at - b.at).slice(-KEEP)
    })
  }
  // the transcript's commands, and the ones collected live that it has no row
  // for yet (the same command, within 10 seconds)
  if (transcript.commands.length > 0) {
    await update($, commands, mine => {
      const known = (one: Ran) => transcript.commands.some(row => row.name === one.name && row.args === one.args && Math.abs(row.at - one.at) < 10000)
      return [...transcript.commands, ...mine.filter(one => one.uuid === undefined && !known(one))].sort((a, b) => a.at - b.at).slice(-KEEP)
    })
  }
  if (config.history) await open($)
}

// a press on a message scrolls the transcript to the prompt's row; a row that
// cannot be reached is noted in the debug log alone (no toasts: the mod stays quiet)
async function jump($: EngineInterface, text: string, uuid: string | undefined) {
  const requestId = uuid ?? rows.get(text) ?? (await transcriptRows($)).prompts.get(text)

  if (requestId === undefined) {
    $.ui.log('history: the prompt has no transcript row to scroll to', { to: 'debug' })
    return
  }
  const moved = await $.ui.scroll({ to: { requestId }, block: 'start' })

  if (moved.deny !== undefined) $.ui.log(`history: could not scroll to the prompt: ${moved.deny}`, { to: 'debug' })
}

// a press on an answer scrolls to its row: a tool call's own row (ToolUse, by
// the call's id), else the message's (by the row's uuid)
async function jumpToAnswer($: EngineInterface, answer: Answer) {
  for (const requestId of [answer.toolUseId, answer.uuid]) {
    if (requestId === undefined) continue
    const moved = await $.ui.scroll({ to: { requestId }, block: 'start' })
    if (moved.deny === undefined) return
    $.ui.log(`history: could not scroll to the answer: ${moved.deny}`, { to: 'debug' })
  }
}

// a press on a command scrolls to its output row (noted while drawn), else to
// its echo's row in the transcript (the newest of that line)
async function jumpToCommand($: EngineInterface, ran: Ran) {
  const line = commandLine(ran.name, ran.args)
  const echo = ran.uuid ?? (await transcriptRows($)).commands.findLast(one => commandLine(one.name, one.args) === line)?.uuid

  for (const requestId of [commandRows.get(line), echo]) {
    if (requestId === undefined) continue
    const moved = await $.ui.scroll({ to: { requestId }, block: 'start' })
    if (moved.deny === undefined) return
    $.ui.log(`history: could not scroll to the command: ${moved.deny}`, { to: 'debug' })
  }
  $.ui.log('history: the command has no transcript row to scroll to', { to: 'debug' })
}

// what the pane lists in the historyMode picked, oldest first: the person's
// prompts and commands, Claude's answers, or both by time
// a tool call's whole copy: the call and its result as the transcript file
// holds them (the pane keeps the call's one line alone), as the transcript's
// own copy button gives them; the line when the file has no such call
export async function toolCopy($: EngineInterface, answer: Answer) {
  const id = answer.toolUseId
  const path = await transcriptPath($)

  if (id === undefined || !(await $.fs.exists(path))) return answer.text
  let call: { name: string; input: unknown } | undefined
  let output: unknown

  for (const line of (await $.fs.read(path)).split('\n')) {
    if (!line.includes(id)) continue
    try {
      const row = JSON.parse(line) as { type?: unknown; toolUseResult?: unknown; message?: { content?: unknown } }
      const content = Array.isArray(row.message?.content) ? (row.message.content as { type?: unknown; id?: unknown; name?: unknown; input?: unknown; tool_use_id?: unknown; content?: unknown }[]) : []
      for (const block of content) {
        if (block.type === 'tool_use' && block.id === id && typeof block.name === 'string') call = { name: block.name, input: block.input }
        if (block.type === 'tool_result' && block.tool_use_id === id) {
          const stdout = typeof row.toolUseResult === 'object' && row.toolUseResult !== null && typeof (row.toolUseResult as { stdout?: unknown }).stdout === 'string'
          output = stdout ? row.toolUseResult
            : typeof block.content === 'string' ? block.content
            : Array.isArray(block.content) ? (block.content as { type?: unknown; text?: unknown }[]).filter(one => one.type === 'text' && typeof one.text === 'string').map(one => one.text).join('\n')
            : undefined
        }
      }
    } catch {
      // a row cut short while it is written
    }
  }

  return call === undefined ? answer.text : toolText(call.name, call.input, output)
}

type Item =
  | { who: 'me'; at: number; prompt: Prompt }
  | { who: 'me'; at: number; ran: Ran }
  | { who: 'claude'; at: number; answer: Answer }

function itemsOf(mode: string, mine: readonly Prompt[], ran: readonly Ran[], theirs: readonly Answer[]) {
  const items: Item[] = [
    ...(mode === 'answers' ? [] : mine.map(prompt => ({ who: 'me' as const, at: prompt.at, prompt }))),
    ...(mode === 'answers' ? [] : ran.map(one => ({ who: 'me' as const, at: one.at, ran: one }))),
    ...(mode === 'questions' ? [] : theirs.map(answer => ({ who: 'claude' as const, at: answer.at, answer }))),
  ]

  return items.sort((a, b) => a.at - b.at)
}

// an answer's text as its message shows it: the first lines, the rest a press away
const LINES = 8
// what a message's copy button copies: the whole message, never the pane's
// short form: a prompt's text, a command with its output, an answer's text, a
// tool call with its result
function copyOf($: EngineInterface, item: Item) {
  if ('prompt' in item) return Promise.resolve(item.prompt.text)
  if ('ran' in item) return Promise.resolve([commandLine(item.ran.name, item.ran.args), item.ran.output].filter(part => part !== '').join('\n\n'))
  if (item.answer.kind === 'tool') return toolCopy($, item.answer)

  return Promise.resolve(item.answer.text)
}

// a message's own name for its ✓, the same however the list scrolls
const copyId = (item: Item) =>
  'prompt' in item ? `history:p:${item.at}` : 'ran' in item ? `history:c:${item.at}` : `history:a:${item.answer.uuid}:${item.answer.toolUseId ?? item.answer.text.slice(0, 40)}`

const brief = (text: string, max = LINES) => {
  const lines = text.split('\n')
  const head = cut(lines.slice(0, max).join('\n'), 800)
  return lines.length > max && !head.endsWith('…') ? `${head}\n…` : head
}
// a command's output under its line: the first lines, dim
const OUTPUT_LINES = 3

// the pane's header and its empty body, per historyMode
const HEADERS: Record<string, string> = { fullstory: 'History', questions: 'Prompts', answers: 'Answers' }
const EMPTY: Record<string, string> = { fullstory: 'No messages yet.', questions: 'No prompts yet.', answers: 'No answers yet.' }
const MODE_SET: Record<string, string> = {
  fullstory: "The history pane now lists your prompts, your commands and Claude's answers.",
  questions: 'The history pane now lists your prompts and commands alone.',
  answers: "The history pane now lists Claude's answers alone.",
}
// how far a side is pushed in the whole story: the prompts from the left, the answers from the right
const SHIFT = 8

// a prompt's time as the pane shows it: HH:MM:SS, local time
const clock = (at: number) => {
  const d = new Date(at)
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')
}

// every prompt the person types (not a slash command, not a notification) joins
// the list (called from the one prompt.submit hook, in register.ts)
export async function collectPrompt($: EngineInterface, e: PromptSubmitInput) {
  if (e.origin.kind !== 'composer' && e.origin.kind !== 'bridge') return
  if (e.command !== undefined || e.isMeta === true || e.text.trim() === '') return
  const prompt: Prompt = { text: e.text, at: await $.clock.now() }
  await update($, prompts, list => [...list, prompt].slice(-KEEP))
}

// every slash command the person runs joins the list once it has run, its
// output with it (called from the one matcherless command.run hook, in register.ts)
export async function collectCommand($: EngineInterface, e: CommandRunInput, result: CommandRunResult) {
  if (e.origin.kind !== 'composer' && e.origin.kind !== 'bridge') return
  const ran: Ran = { name: e.command, args: e.args.trim(), output: (result.text ?? '').trim(), at: await $.clock.now() }
  await update($, commands, list => [...list, ran].slice(-KEEP))
}

export function registerHistory(on: On) {
  // show [on|off]: the history option, toggled when no argument
  on('command.run', { command: HISTORY }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg !== '' && arg !== 'on' && arg !== 'off') return { text: `Usage: /${HISTORY} [on|off]` }

    return { text: await show($, arg === '' ? !config.history : arg === 'on') }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  // mode <fullstory|questions|answers>: the historyMode option; the current one when no argument
  on('command.run', { command: HISTORY_MODE }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === '') return { text: `The history pane lists: ${config.historyMode} (one of ${HISTORY_MODES.join(', ')})` }
    if (!HISTORY_MODES.includes(arg)) return { text: `Usage: /${HISTORY_MODE} [${HISTORY_MODES.join('|')}]` }

    const deny = await setOption($, 'historyMode', arg)

    if (deny !== undefined) return { text: `The history pane's messages were not changed: ${deny}` }

    config.historyMode = arg
    await update($, skip, () => 0)
    $.ui.invalidate('ui.render')

    return { text: MODE_SET[arg]! }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  // view <side|full>: the historyView option, an open pane moved there at once;
  // the current one when no argument
  on('command.run', { command: HISTORY_VIEW }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === '') return { text: `The history pane opens: ${config.historyView} (one of ${HISTORY_VIEWS.join(', ')})` }
    if (!HISTORY_VIEWS.includes(arg)) return { text: `Usage: /${HISTORY_VIEW} [${HISTORY_VIEWS.join('|')}]` }

    return { text: await setView($, arg) }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  // Claude's rows on main, as the session stores them: each text and tool call
  // joins the answers; a subagent's tool calls are drawn unframed (tool.tsx)
  on('session.append', { door: 'response' }, async ($, e, next) => {
    if (e.agentId === undefined && e.message.type === 'assistant') {
      const found = answersOf(e.message.content, e.uuid, await $.clock.now())
      if (found.length > 0) await update($, answers, list => [...list, ...found].slice(-KEEP))
    } else if (e.agentId !== undefined && e.message.type === 'assistant' && Array.isArray(e.message.content)) {
      const blocks = e.message.content as readonly { type: string; id?: unknown }[]
      await noteSubagentCalls($, blocks.flatMap(one => (one.type === 'tool_use' && typeof one.id === 'string' ? [one.id] : [])))
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  // a prompt's row, as the session stores it: its uuid joins the prompt (the
  // newest with that text and no uuid yet), what a press scrolls to
  on('session.append', { door: 'prompt' }, async ($, e, next) => {
    if (e.message.type === 'user' && e.message.isMeta !== true && (e.origin.kind === 'composer' || e.origin.kind === 'bridge')) {
      const text = textOf(e.message.content)
      await update($, prompts, list => {
        const i = list.findLastIndex(one => one.text === text && one.uuid === undefined)
        return i === -1 ? list : list.map((one, k) => (k === i ? { ...one, uuid: e.uuid } : one))
      })
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  // the person's close (ctrl+x x, Claude Code's own) turns the option off too;
  // the × turns it off itself, as history:show off (its close is the mod's own)
  on('ui.close', { id: PANE }, async ($, e, next) => {
    if (e.origin.kind === 'person' && config.history) {
      const deny = await setOption($, 'history', false)

      if (deny === undefined) {
        config.history = false
        await writeConfig($)
        $.ui.invalidate('ui.render')
      }
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  // the person's wheel or keys on the pane: the window stays where it is (no
  // `next`), the list under the header moves by messages instead, so the
  // header with the × stays put; a rough 4 rows a message
  on('ui.scroll', { requestId: PANE }, async ($, e) => {
    const count = itemsOf(config.historyMode, await read($, prompts), await read($, commands), await read($, answers)).length
    const step = e.by === 0 ? 0 : Math.sign(e.by) * Math.max(1, Math.round(Math.abs(e.by) / 4))
    await update($, skip, n => Math.min(Math.max(0, (n ?? 0) + step), Math.max(0, count - 1)))

    return {}
  }).catch(() => ({}))

  // the pane: the × in its top right corner, every message of its own (its
  // time on top, its text under), newest first, less the ones scrolled past: a
  // prompt framed in the theme's prompt color, its whole text; a slash command
  // in the command color, `/name args` and its output's first lines, dim, on
  // the prompts' side; an answer's text
  // in the reply color, its first lines; a tool call in the tool color, one
  // line, as the transcript frames them. In the whole story the prompts are
  // pushed from the left and the answers from the right. Under the pointer a
  // message's frame turns the theme's hover color and the other style (dashed
  // over solid frames, solid over dashed ones), back as the pointer leaves;
  // its text stays as it is; the frame in the theme's history color is drawn around the body only
  // while it holds no message
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const mode = config.historyMode
    const list = itemsOf(mode, await read($, prompts), await read($, commands), await read($, answers))
    const past = Math.min(await read($, skip), Math.max(0, list.length - 1))
    const shown = [...list].reverse().slice(past)
    const theme = THEMES[config.theme]!
    const frame = list.length === 0 ? { borderStyle: frameStyle(), borderColor: hexOf(theme.history) } : {}
    // the scrollbar at the list's right edge: a track as tall as the body under
    // the header, its thumb where the list stands (messages a rough 4 rows each);
    // each row a Button (a press carries no position), inverted under the pointer;
    // ▲ over it and ▼ under it move the list a message at a time, dim at its end
    // (the track two rows shorter for them)
    const track = Math.max(3, e.props.scroll.bodyRows - 4)
    const visible = Math.max(1, Math.floor(track / 4))
    const thumb = Math.max(1, Math.round((track * Math.min(visible, list.length)) / Math.max(1, list.length)))
    const thumbAt = list.length > 1 ? Math.round(((track - thumb) * past) / (list.length - 1)) : 0
    const bar = Array.from({ length: track }, (_, row) => row >= thumbAt && row < thumbAt + thumb)
    // a press on the track's row: the list scrolls so the thumb's middle stands
    // on it, as a click on a browser's scrollbar track
    const pastAt = (row: number) =>
      track <= thumb ? 0 : Math.min(Math.max(0, Math.round(((row - Math.floor(thumb / 2)) * (list.length - 1)) / (track - thumb))), list.length - 1)
    const by = (step: number) => update($, skip, n => Math.min(Math.max(0, (n ?? 0) + step), Math.max(0, list.length - 1)))
    // each message's copy button, at its frame's top right (fullscreen only, as the transcript's)
    const corners = await Promise.all(shown.map((item, i) => copyButton($, e, () => copyOf($, item), copyId(item), `c${i}`)))
    const message = (item: Item, i: number) => {
      const isMine = item.who === 'me'
      const color = 'ran' in item ? theme.command : 'prompt' in item ? theme.prompt : item.answer.kind === 'tool' ? theme.tool : theme.reply
      const side = mode !== 'fullstory' ? {} : isMine ? { marginLeft: SHIFT } : { marginRight: SHIFT }
      const text =
        'ran' in item ? commandLine(item.ran.name, item.ran.args)
        : 'prompt' in item ? item.prompt.text.trim()
        : item.answer.kind === 'tool' ? item.answer.text
        : brief(item.answer.text)
      const jumpTo = () =>
        'ran' in item ? jumpToCommand($, item.ran) : 'prompt' in item ? jump($, item.prompt.text, item.prompt.uuid) : jumpToAnswer($, item.answer)
      // over the whole window the chat is out of sight: the pane goes to the side first
      const press = async () => {
        if (e.props.placement === 'full') await open($, 'side')
        await jumpTo()
      }

      return (
        <Box
          key={`m${i}`}
          flexDirection="column"
          borderStyle={frameStyle()}
          borderColor={hexOf(color)}
          paddingX={1}
          hover={{ borderColor: hexOf(theme.hover), borderStyle: hoverStyle() }}
          {...side}
        >
          <Text dimColor>{clock(item.at)}</Text>
          <Button key={`p${i}`} plain hover={{ inverse: false }} onPress={() => press().catch(() => undefined)}>
            {text}
          </Button>
          {'ran' in item && item.ran.output !== '' && <Text dimColor>{brief(item.ran.output, OUTPUT_LINES)}</Text>}
          {corners[i]}
        </Box>
      )
    }

    // (each press returns its promise: Claude Code gives the whole window only to an
    // open made before the press's handler has settled)
    // the header's switch names the place a press moves the pane to: by where it
    // stands now (Esc takes it to the side with the option still `full`), and by
    // the option where no pane gets the whole window (outside fullscreen)
    const isFull = e.viewport?.isFullscreen === true ? e.props.placement === 'full' : config.historyView === 'full'

    return (
      <Box flexDirection="column" paddingX={1} {...frame}>
        <Box justifyContent="space-between">
          <Text bold>
            {HEADERS[mode]} ({list.length}){past > 0 && <Text dimColor> ↑{past}</Text>}
          </Text>
          <Box gap={2}>
            <Button key="view" label={isFull ? '⤡ side' : '⤢ full'} hotkey="f" onPress={() => setView($, isFull ? 'side' : 'full').catch(() => undefined)} />
            <Button key="close" label="×" role="dismiss" hotkey="x" plain onPress={() => show($, false).catch(() => undefined)} />
          </Box>
        </Box>
        {list.length === 0 && <Text dimColor>{EMPTY[mode]}</Text>}
        {list.length > 0 && (
          <Box flexDirection="row">
            <Box flexDirection="column" flexGrow={1}>
              {shown.map(message)}
            </Box>
            {list.length > 1 && (
              <Box flexDirection="column" width={1} marginLeft={1}>
                <Button key="up" plain onPress={() => void by(-1)}>
                  <Text dimColor={past === 0}>▲</Text>
                </Button>
                {bar.map((isThumb, row) => (
                  <Button key={`s${row}`} plain onPress={() => void update($, skip, () => pastAt(row))}>
                    {isThumb ? <Text color={hexOf(theme.history)}>┃</Text> : <Text dimColor>│</Text>}
                  </Button>
                ))}
                <Button key="down" plain onPress={() => void by(1)}>
                  <Text dimColor={past >= list.length - 1}>▼</Text>
                </Button>
              </Box>
            )}
          </Box>
        )}
      </Box>
    )
  })
}
