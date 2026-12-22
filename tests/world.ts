import type { AgentInfo, On, SessionUsage } from 'claude-code'
import { mock } from 'claude-code/testing'

export const DIR = '/home/me/.claude/daiver-prompt-view'

// the world beneath the plugin: a filesystem in memory (the shipped script and
// what the plugin writes), no agents, the plugin's /config rows and their changes
// `configRows: false`: the plugin's /config rows filtered out, as a plugin above may
// `clock: false`: no clock here, for a test that brings `mock.clock`
// `settingsDenied: true`: every settings read refused, as a plugin above may
// `agentsDown: true`: $.agent.list refused, as before Claude Code binds the session
export function world(on: On, { configRows = true, clock: hasClock = true, settingsDenied = false, agentsDown = false } = {}) {
  const files = new Map<string, string>()
  const sets: string[] = []
  const state = new Map<string, { value: unknown; version: number }>()
  const panes = { open: [] as string[], closed: [] as string[], background: undefined as unknown, placement: undefined as unknown }
  const toasts: string[] = []
  const logs: string[] = []
  // the settings beneath the plugin, as the files hold them; a test sets `settings.value`
  const settings = { value: {} as Record<string, unknown> }
  // the time $.clock.now answers; a test sets `clock.now`
  const clock = { now: 0 }
  // the /config values as saved, by field, over the rows' own: another session's save sets one
  const saved: Record<string, unknown> = {}
  // the id the session goes by; a test sets `session.id`, as a resume or a fork does
  const session = { id: 's1' }
  // the session's live agents, as $.agent.list answers them; a test pushes one
  const live: AgentInfo[] = []
  // the session's credential handle, as $.session.authorize answers it: none
  // (no first-party login) unless a test sets `auth.value`
  // the session's usage, as $.session.usage answers it; a test sets `usage.promptCache`
  const usage = { startedAt: 0, context: {}, rateLimits: [], promptCache: undefined } as unknown as SessionUsage
  const auth = { value: null as { handle: string; kind: 'bearer' | 'api-key' } | null }

  on('fs.exists', ($, e) => ({ value: files.has(e.path) || e.path.endsWith('/statusline/daiver-prompt-view.sh') }))
  on('fs.read', ($, e) => ({ value: files.get(e.path) ?? '#!/bin/sh\n' }))
  mock.env(on, { HOME: '/home/me' })
  on('fs.write', ($, e) => {
    files.set(e.path, e.text)
    return { value: undefined }
  })
  on('agent.list', () => (agentsDown ? { deny: 'no session is bound in this process' } : { value: live }))
  on('session.id', () => ({ value: session.id }))
  on('session.usage', () => ({ value: { ...usage } }))
  on('session.state', ($, e) => ({ status: e.status }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('session.authorize', () => ({ value: auth.value }))
  on('session.cwd', () => ({ value: '/home/me/proj' }))
  if (hasClock) on('clock.now', () => ({ value: clock.now }))
  on('settings.read', () => (settingsDenied ? { deny: 'refused by a plugin above' } : { value: settings.value }))
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  // a family's members (an `id`) each kept apart, as the engine keeps them
  const where = (e: { plugin: string; key: string; id?: string }) => e.id === undefined ? `${e.plugin}.${e.key}` : `${e.plugin}.${e.key}#${e.id}`
  on('state.get', ($, e) => ({ value: state.get(where(e)) ?? { value: undefined, version: 0 } }))
  on('state.set', ($, e) => {
    const version = (state.get(where(e))?.version ?? 0) + 1
    state.set(where(e), { value: e.value, version })
    return { value: { isSet: true, version } }
  })
  on('ui.open', ($, e) => {
    if (!panes.open.includes(e.id)) panes.open.push(e.id)
    panes.background = e.backgroundColor
    panes.placement = e.placement
    return { value: { isPlaced: true } }
  })
  on('ui.panes', () => ({ value: panes.open.map(id => ({ id, title: id, isShown: true, isFocused: false, isPlaced: true })) }))
  on('ui.close', ($, e) => {
    panes.open = panes.open.filter(id => id !== e.id)
    panes.closed.push(e.id)
    return { value: undefined }
  })
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('ui.log', ($, e) => {
    logs.push(e.text)
    return { value: undefined }
  })
  // as Claude Code names an installed plugin's rows: with its marketplace
  const provider = { plugin: 'daiver-prompt-view@daiver-prompt-view', tier: 'user' } as const
  on('config.list', $ => ({
    value: (!configRows ? [] : [
      { key: `${$.plugin.name}.clodikStyle`, label: "Clawd's style", kind: 'choice', value: 'text', provider, isLocked: false },
      { key: `${$.plugin.name}.clodikAnimate`, label: 'Animate Clawd always', kind: 'boolean', value: false, provider, isLocked: false },
      { key: `${$.plugin.name}.clodikAnimation`, label: "Clawd's animation", kind: 'choice', value: 'matrix', provider, isLocked: false },
      { key: `${$.plugin.name}.theme`, label: 'Color theme', kind: 'choice', value: 'default', provider, isLocked: false },
      { key: `${$.plugin.name}.history`, label: 'Show the prompt history pane', kind: 'boolean', value: false, provider, isLocked: false },
      { key: `${$.plugin.name}.toasts`, label: 'Show the toasts', kind: 'boolean', value: false, provider, isLocked: false },
      { key: `${$.plugin.name}.historyMode`, label: "Prompt history pane's messages", kind: 'choice', value: 'fullstory', provider, isLocked: false },
      { key: `${$.plugin.name}.historyView`, label: "Prompt history pane's place", kind: 'choice', value: 'side', provider, isLocked: false },
      { key: `${$.plugin.name}.borders`, label: 'Show the frames', kind: 'boolean', value: true, provider, isLocked: false },
      { key: `${$.plugin.name}.chatBorders`, label: "Show the chat's frames", kind: 'boolean', value: true, provider, isLocked: false },
      { key: `${$.plugin.name}.statuslineBorders`, label: "Show the status line's frame", kind: 'boolean', value: true, provider, isLocked: false },
      { key: `${$.plugin.name}.statuslineUsage`, label: "Show the session's tokens and cost", kind: 'boolean', value: true, provider, isLocked: false },
      { key: `${$.plugin.name}.statuslineWeekReset`, label: "Show the weekly limit's reset date and time", kind: 'boolean', value: false, provider, isLocked: false },
      { key: `${$.plugin.name}.statuslineCache`, label: "Show the prompt cache's state", kind: 'boolean', value: true, provider, isLocked: false },
      { key: `${$.plugin.name}.statuslineView`, label: "Status line's usage bars", kind: 'choice', value: 'line-view', provider, isLocked: false },
      { key: `${$.plugin.name}.buttons`, label: 'Show the buttons row', kind: 'boolean', value: true, provider, isLocked: false },
      { key: `${$.plugin.name}.themeButtons`, label: 'Show the theme buttons', kind: 'boolean', value: false, provider, isLocked: false },
      { key: `${$.plugin.name}.panel`, label: 'Show the status line as a panel above the prompt', kind: 'boolean', value: false, provider, isLocked: false },
      { key: `${$.plugin.name}.borderStyle`, label: 'Frame style', kind: 'choice', value: 'dashed', provider, isLocked: false },
    ] as const).map(row => ({ ...row, value: saved[row.key.split('.').at(-1)!] ?? row.value })),
  }))
  on('config.set', ($, e) => {
    sets.push(`${e.key.split('.').at(-1)}=${e.value}`)
    saved[e.key.split('.').at(-1)!] = e.value
    return { value: e.value }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('prompt.autocomplete', () => ({ suggestions: [] }))

  return { files, usage, settings, clock, session, auth, live, saved, sets, panes, toasts, logs, state, config: () => files.get(`${DIR}/config`), agents: () => files.get(`${DIR}/agents/s1`) }
}

export const start = { cwd: '/tmp', surface: 'terminal', isInteractive: true } as const

// a command of the plugin typed at the prompt: /daiver-prompt-view:<feature>:<name> <args>
export const run = (command: string, args = '') => ({
  command: `daiver-prompt-view:${command}`,
  args,
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 120 },
}) as const

// the prompt box with the caret at the end, as prompt.autocomplete sees it
export const typed = (text: string) => {
  const start = text.lastIndexOf(' ') + 1
  return { text, cursor: text.length, token: text.slice(start), start }
}

export const conf = (clodik: boolean, animate: boolean, animation: string, theme = 'default', history = false, borders = true, statuslineBorders = true, chatBorders = true, borderStyle = 'dashed', padding = -1, usage = true, weekReset = false, view = 'line-view', cache = true) =>
  `clodik=${clodik}\nanimate=${animate}\nanimation=${animation}\ntheme=${theme}\nhistory=${history}\nborders=${borders}\nchatBorders=${chatBorders}\nstatuslineBorders=${statuslineBorders}\nborderStyle=${borderStyle}\npadding=${padding}\nusage=${usage}\nweekReset=${weekReset}\nview=${view}\ncache=${cache}\n`
