// agents: the line of the main loop's state and the background work by kind
// and state, and a line per live subagent; written to <mod dir>/agents/<session>,
// which the status line script prints after the modes line
import type { AgentStatus, EngineInterface, On, PromptSubmitInput } from 'claude-code'
import { config } from '../shared/config'
import { home, sync } from '../shared/files'
import { markSeen } from '../shared/seen'
import { sgr, THEMES } from '../shared/themes'
import { toolLine } from './history'
import { noteSubagentCalls } from './tool'
import { settleSprite, wakeSprite } from './sprite'

type State = 'pending' | 'running' | 'waiting' | 'idle'
type Kind = 'agent' | 'shell' | 'monitor'
type Task = { kind: 'shell' | 'monitor'; state: State }
type Main = 'idle' | 'thinking'

const STATES: readonly State[] = ['pending', 'running', 'waiting', 'idle']
const LIVE: ReadonlySet<AgentStatus> = new Set(['pending', 'running', 'waiting', 'idle'])

const BOLD = '\x1b[1m'
const UNBOLD = '\x1b[22m'
const RESET = '\x1b[0m'

// a subagent's task on its `->` line is cut to this many characters
const TASK_MAX = 60

const toState = (status: string): State =>
  status === 'pending' ? 'pending' : status === 'waiting' ? 'waiting' : status === 'idle' ? 'idle' : 'running'

// 7s, 1m05s, 1h02m
const elapsed = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const pad = (n: number) => String(n).padStart(2, '0')

  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.floor(s / 60)}m${pad(s % 60)}s`
  return `${Math.floor(s / 3600)}h${pad(Math.floor(s / 60) % 60)}m`
}

// a model id as the agents line shows it: claude-opus-5-5 -> opus-5.5,
// claude-haiku-4-5-20251001 -> haiku-4.5; anything else as it is
export const shortModel = (id: string) =>
  id
    .replace(/^claude-/, '')
    .replace(/-\d{8}$/, '')
    .replace(/-(\d+)-(\d+)(?=$|\[)/, '-$1.$2')

const clip = (text: string, max = TASK_MAX) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

type Group = 'agents' | 'sub' | 'sh' | 'mon'

const pair = (key: string, value: number, color = '') =>
  `${BOLD}${key}${UNBOLD}:${color}${value}${color === '' ? '' : sgr(THEMES[config.theme].gray)}`

// the key in the kind's color (agents: gray), the value colored only when non-zero
const kindPair = (key: Group, value: number | 'main') => {
  const { kind, gray } = THEMES[config.theme]
  const label = key === 'agents' ? `${BOLD}${key}${UNBOLD}` : `${sgr(kind[key])}${BOLD}${key}${UNBOLD}${sgr(gray)}`
  return `${label}:${value !== 0 ? `${sgr(kind[key])}${value}${sgr(gray)}` : value}`
}

type Summary = { label: string; time: string; agents: number | 'main'; byKind: Record<Kind, number>; byState: Record<State, number> }

// the line itself: the main loop's state, the work by kind, then by state
const summary = ({ label, time, agents, byKind, byState }: Summary) => {
  const theme = THEMES[config.theme]
  const GRAY = sgr(theme.gray)

  return (
    `${GRAY}⚙ ${BOLD}main${UNBOLD}:${label}${time}${GRAY} │ ${kindPair('agents', agents)} ` +
    `(${kindPair('sub', byKind.agent)} ${kindPair('sh', byKind.shell)} ${kindPair('mon', byKind.monitor)}) -> ` +
    STATES.map(state => pair(state, byState[state], byState[state] > 0 ? sgr(theme.state[state]) : '')).join(' ') +
    RESET
  )
}

// the line of a session nothing is known of yet: an idle main loop, zeros
// everywhere. The script prints it (<mod dir>/agents.idle) while the session
// has no agents file of its own: before its start hook ran, or when it never did
const idleLine = () =>
  `${summary({
    label: `${sgr(THEMES[config.theme].main.idle)}idle`,
    time: '',
    agents: 0,
    byKind: { agent: 0, shell: 0, monitor: 0 },
    byState: { pending: 0, running: 0, waiting: 0, idle: 0 },
  })}\n`

async function writeIdle($: EngineInterface) {
  await sync($, `${await home($)}/agents.idle`, idleLine())
}

// shells and monitors have no listing API: tracked from their tool calls,
// dropped on their task-notification, TaskStop, or the Stop hook's snapshot
const tasks = new Map<string, Task>()
let file: string | undefined
// the main loop: its turn, and its tool calls in flight (parallel calls stack)
let main: Main = 'idle'
// whether the main loop is busy now, as the agents line says (Clawd's sprite moves then)
export const isMainBusy = () => main !== 'idle'
const mainTools: string[] = []
// what the session waits on the person for (`permission prompt`, `input
// needed`, ...), as session.state says; a dialog the person opened themselves
// (/config, /model) does not count
let asked: string | undefined
// whether the session waits for the person now (Clawd waves then)
export const isAskingPerson = () => asked !== undefined
// when the main loop left idle: the run time of the current prompt
let mainSince: number | undefined
// the run time of the last finished prompt, shown while idle
let mainLast: number | undefined
// when each live agent was first listed: `AgentInfo` has no start time
const agentSince = new Map<string, number>()
// what each live agent works on now: its last tool call, as `Bash(git status)`
const agentActivity = new Map<string, string>()
// the main loop's output style, from its system prompt: a fork copies that
// prompt, so it runs in the same style; any other subagent has a system prompt
// of its own, which no output style touches (`none`)
let mainStyle = 'default'
let shown = ''

async function refresh($: EngineInterface) {
  const agents = (await $.agent.list()).filter(agent => LIVE.has(agent.status))
  const now = await $.clock.now()
  const byKind: Record<Kind, number> = { agent: agents.length, shell: 0, monitor: 0 }
  const byState: Record<State, number> = { pending: 0, running: 0, waiting: 0, idle: 0 }

  for (const agent of agents) byState[toState(agent.status)] += 1
  for (const task of tasks.values()) {
    byKind[task.kind] += 1
    byState[task.state] += 1
  }

  const theme = THEMES[config.theme]
  const GRAY = sgr(theme.gray)
  const WHITE = sgr(theme.white)
  const ELAPSED_COLOR = sgr(theme.elapsed)
  const KIND_COLOR = (kind: Group) => sgr(theme.kind[kind])
  const MAIN_COLOR = (state: keyof typeof theme.main) => sgr(theme.main[state])
  const tool = mainTools.at(-1)
  // an idle main loop still waits while background work is pending, running or waiting
  const busy = byState.pending + byState.running + byState.waiting
  const mainState = main === 'idle' && busy > 0 ? 'waiting' : main
  const mainLabel =
    asked !== undefined
      ? `${MAIN_COLOR('waiting')}waiting for you:${asked}`
      : tool !== undefined
      ? `${MAIN_COLOR('tool')}tool:${tool}`
      : `${MAIN_COLOR(mainState)}${mainState}`
  const mainTime =
    main !== 'idle'
      ? mainSince === undefined ? '' : ` ${ELAPSED_COLOR}(${elapsed(now - mainSince)})`
      : mainLast === undefined ? '' : ` ${GRAY}(ltt:${WHITE}${elapsed(mainLast)}${GRAY})`

  const total = byKind.agent + byKind.shell + byKind.monitor
  // only the main loop at work (thinking or in a tool call): `agents:main` instead of a zero
  const agentsValue = total === 0 && (tool !== undefined || main !== 'idle') ? 'main' : total
  const line = summary({ label: mainLabel, time: mainTime, agents: agentsValue, byKind, byState })

  const live = new Set(agents.map(agent => agent.id))
  for (const id of agentSince.keys()) if (!live.has(id)) agentSince.delete(id)
  for (const id of agentActivity.keys()) if (!live.has(id)) agentActivity.delete(id)
  for (const agent of agents) if (!agentSince.has(agent.id)) agentSince.set(agent.id, now)

  // one `-> (<model>:<effort>:<outputstyle>) <type> (time:<run time>) [<task>] (<current work>)` line per live
  // agent, oldest first; a teammate goes by its name; the current work cut to
  // the agentActivityLength option, left out at 0
  const subs = agents
    .map(agent => ({ agent, since: agentSince.get(agent.id) ?? now }))
    .sort((a, b) => a.since - b.since)
    .map(({ agent, since }) => {
      const who = agent.type === 'teammate' && agent.name !== undefined ? agent.name : agent.type
      const activity = agentActivity.get(agent.id)
      // (model:effort:outputstyle): the effort set for it, else the one its
      // last request carried; `-` where nothing is known yet
      const model = agent.model === undefined ? '-' : shortModel(agent.model)
      const effort = agent.effort ?? agent.lastRequest?.effort ?? '-'
      const style = agent.type === 'fork' ? mainStyle : 'none'
      const how =
        `(${WHITE}${model}${GRAY}:${sgr(theme.effort)}${effort}${GRAY}:${sgr(theme.ostyle)}${style}${GRAY}) `
      return (
        `${GRAY}-> ${how}${KIND_COLOR('sub')}${who}${GRAY} (time:${ELAPSED_COLOR}${elapsed(now - since)}${GRAY}) ` +
        `[${WHITE}${clip(agent.description)}${GRAY}]` +
        (activity === undefined || config.activityLength === 0 ? '' : ` (${clip(activity, config.activityLength)})`) +
        RESET
      )
    })

  const text = [line, ...subs].map(row => `${row}\n`).join('')

  if (file === undefined) return
  // the session's id is read again on every write: a resumed or forked session
  // goes on under a new id with no new start, and the status line asks for that id
  const current = await agentsFile($)
  if (current !== file) {
    file = current
    shown = ''
  }
  if (text === shown) return
  shown = text
  await $.fs.write(file, text)
}

// draws the line again at once, in the current theme
export async function redrawAgents($: EngineInterface) {
  shown = ''
  await writeIdle($)
  await refresh($)
}

// this session's agents file, by the id the session goes by now
async function agentsFile($: EngineInterface) {
  return `${await home($)}/agents/${await $.session.id()}`
}

// on every session start (and so every reload): the state starts over
export async function startAgents($: EngineInterface) {
  file = await agentsFile($)
  shown = ''
  main = 'idle'
  mainTools.length = 0
  mainSince = undefined
  mainLast = undefined
  agentSince.clear()
  agentActivity.clear()
  await writeIdle($)
  // the timer first: a start heard before Claude Code has bound the session
  // refuses $.agent.list, and the next second's refresh draws the line instead
  $.clock.every(1000, () => {
    void refresh($).catch(() => undefined)
    void wakeSprite($).catch(() => undefined)
  })
  await refresh($).catch(() => undefined)
}

// a task notification's prompt ends the tasks it names (called from the one
// prompt.submit hook, in register.ts)
export function forgetNotifiedTasks(e: PromptSubmitInput) {
  if (e.origin.kind === 'task-notification') {
    for (const [, id] of e.text.matchAll(/<task-id>([^<]+)<\/task-id>/g)) tasks.delete(id.trim())
  }
}

export function registerAgents(on: On) {
  // the session starts or stops waiting for the person: the line says so at once
  on('session.state', async ($, e, next) => {
    asked = e.status === 'waiting' && e.waitingFor !== 'dialog open' ? (e.waitingFor ?? 'input needed') : undefined
    await refresh($)
    await wakeSprite($)

    return next(e)
  }).catch(($, e, next) => next(e))

  // the main loop's output style, for a fork's line
  on('prompt.compose', (_$, e, next) => {
    markSeen('prompt.compose')
    mainStyle = e.outputStyle?.name ?? 'default'
    return next(e)
  }).catch((_$, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    if (main === 'idle') mainSince = await $.clock.now()
    main = 'thinking'
    mainTools.length = 0
    await refresh($)
    await wakeSprite($)

    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      if (main !== 'idle' && mainSince !== undefined) mainLast = (await $.clock.now()) - mainSince
      main = 'idle'
      mainTools.length = 0
      mainSince = undefined
      await refresh($)
      await settleSprite($)
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    if (e.agentId !== undefined) {
      // a subagent's call: its row is drawn unframed (tool.tsx), and it is the
      // agent's current work on its line until its next call
      await noteSubagentCalls($, [e.tool_use_id])
      agentActivity.set(e.agentId, toolLine(e.tool, e))
      await refresh($)
      return next(e)
    }

    mainTools.push(e.tool)
    await refresh($)

    try {
      return await next(e)
    } finally {
      const at = mainTools.lastIndexOf(e.tool)
      if (at !== -1) mainTools.splice(at, 1)
      await refresh($)
    }
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    const id = ran.deny === undefined && ran.isError !== true ? ran.result.backgroundTaskId : undefined

    if (id !== undefined) tasks.set(id, { kind: 'shell', state: 'running' })

    return ran
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Monitor' }, async ($, e, next) => {
    const ran = await next(e)

    if (ran.deny === undefined && ran.isError !== true) tasks.set(ran.result.taskId, { kind: 'monitor', state: 'running' })

    return ran
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'TaskStop' }, async ($, e, next) => {
    const ran = await next(e)
    const id = e.task_id ?? e.shell_id

    if (id !== undefined && ran.deny === undefined) tasks.delete(id)

    return ran
  }).catch(($, e, next) => next(e))

  on('classic.Stop', ($, e, next) => {
    markSeen('classic.Stop')
    const live = new Map((e.background_tasks ?? []).map(task => [task.id, task]))

    for (const id of tasks.keys()) if (!live.has(id)) tasks.delete(id)
    for (const task of live.values()) {
      const kind = task.type === 'shell' ? 'shell' : task.type === 'monitor' ? 'monitor' : undefined
      if (kind !== undefined) tasks.set(task.id, { kind, state: toState(task.status) })
    }

    return next(e)
  }).catch(($, e, next) => next(e))

}
