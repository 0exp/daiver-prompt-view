// statusline: the status line script and what it reads besides its input. The
// plugin's folder moves with each GitHub update: the status line runs a copy at
// a stable path (<mod dir>/statusline.sh), refreshed on every session start
import type { EngineInterface, On } from 'claude-code'
import { command, failed } from '../shared/commands'
import { adoptSaved, config, STATUSLINE_VIEWS, writeConfig } from '../shared/config'
import { savedOptions, setOption } from '../shared/options'
import { home, sync } from '../shared/files'
import { markSeen } from '../shared/seen'

const SCRIPT = 'statusline/daiver-prompt-view.sh'

export const USAGE = command('statusline', 'show-usage')
export const WEEK_RESET = command('statusline', 'show-week-reset')
export const CACHE = command('statusline', 'show-cache')
export const VIEW = command('statusline', 'view')
// how statusLine.command names the script: the installed copy's path
const SCRIPT_COPY = 'daiver-prompt-view/statusline.sh'
// the status line's input has no auto memory state: <mod dir>/automemory holds
// it, a file per session (`on`, `off`, or `unknown` when nothing could be
// read), for the script's <automemory:…> segment
const AUTO_MEMORY_KEY = 'autoMemoryEnabled'

// /pause-memory, as the prompt footer's mode label says it
let memoryPaused = false
// the engine left the memory section out though no setting turned it off: a kind
// of session without auto memory (remote, restricted, ...)
let memoryBlocked = false

// the setting from the settings files themselves, for when a plugin above
// refuses the mod's settings read: user, then project, then local, the last
// that holds it winning (managed settings are not files a plugin can name);
// undefined when none holds it, null when none could be read
async function autoMemoryFromFiles($: EngineInterface) {
  const cwd = await $.session.cwd()
  const paths = [`${await $.env.get('HOME')}/.claude/settings.json`, `${cwd}/.claude/settings.json`, `${cwd}/.claude/settings.local.json`]
  let value: unknown
  let isRead = false

  for (const path of paths) {
    try {
      if (!(await $.fs.exists(path))) {
        isRead = true
        continue
      }
      const settings = JSON.parse(await $.fs.read(path)) as Record<string, unknown>
      isRead = true
      if (AUTO_MEMORY_KEY in settings) value = settings[AUTO_MEMORY_KEY]
    } catch {
      // unreadable or not JSON: the others may still say
    }
  }

  return isRead ? value : null
}

// where the auto memory state was told from
export type MemorySource = 'paused' | 'env' | 'blocked' | 'settings' | 'files' | 'none'

// as the engine decides, for what a plugin can see: the switch variable beats
// the setting; the setting from the merged settings, else from the files, else
// unknown (never a guess of on)
export async function autoMemory($: EngineInterface): Promise<{ state: 'on' | 'off' | 'unknown'; source: MemorySource }> {
  const env = (await $.env.get('CLAUDE_CODE_DISABLE_AUTO_MEMORY'))?.toLowerCase() ?? ''

  if (memoryPaused) return { state: 'off', source: 'paused' }
  if (['1', 'true', 'yes', 'on'].includes(env)) return { state: 'off', source: 'env' }
  if (['0', 'false', 'no', 'off'].includes(env)) return { state: 'on', source: 'env' }
  if (memoryBlocked) return { state: 'off', source: 'blocked' }

  const merged = await $.settings.read({ key: AUTO_MEMORY_KEY }).then(
    value => ({ value }),
    () => undefined,
  )
  if (merged !== undefined) return { state: merged.value === false ? 'off' : 'on', source: 'settings' }

  const value = await autoMemoryFromFiles($)

  return value === null ? { state: 'unknown', source: 'none' } : { state: value === false ? 'off' : 'on', source: 'files' }
}

async function writeAutoMemory($: EngineInterface) {
  const path = `${await home($)}/automemory/${await $.session.id()}`

  await sync($, path, `${(await autoMemory($)).state}\n`)
}

// when the main conversation's prompt cache expires, for the script's
// (warm:…) / (cold) after pch: epoch seconds, 0 when nothing is cached, `-`
// before the session's first response
async function writeCache($: EngineInterface) {
  const { promptCache } = await $.session.usage()
  const at = promptCache === undefined ? '-' : String(Math.floor((promptCache.expiresAt ?? 0) / 1000))

  await sync($, `${await home($)}/cache/${await $.session.id()}`, `${at}\n`)
}

// the script copy the status line runs, written only when the plugin's own differs
async function installScript($: EngineInterface) {
  await sync($, `${await home($)}/statusline.sh`, await $.fs.read(`${$.plugin.root}/${SCRIPT}`))
}

// on every session start (and so every reload): the script copy, its config and theme, auto memory
export async function startStatusline($: EngineInterface) {
  await installScript($)
  await readPadding($)
  await writeConfig($)
  await writeAutoMemory($)
  await writeCache($).catch(() => undefined)
  // a second's refresh, as the status line's: /memory changes the setting any time
  $.clock.every(1000, () => writeAutoMemory($))
  // the padding drawn, again every few seconds: a settings file or a plugin above
  // may change it; and the options another session changed, so the shared config
  // file is not written back with this session's old ones (the frames redrawn)
  // the script copy too: a reload that does not start the session again (or
  // another session's older plugin) must not leave it behind the plugin's
  $.clock.every(5000, async () => {
    await installScript($).catch(() => undefined)
    if (adoptSaved(await savedOptions($).catch(() => ({})))) $.ui.invalidate('ui.render')
    await readPadding($)
    await writeConfig($)
    // a session that goes on under a new id (a resume, /clear) has no file yet
    await writeCache($).catch(() => undefined)
  })
}

// the settings as the engine merges them, with statusLine.padding set to the
// statuslinePadding option while statusLine runs this mod's script (nothing
// is written to settings.json: every reader of the merged settings, the status
// line's own Box included, reads the padding from here). A read of one source
// is left as that file holds it
// the padding Claude Code draws the status line with, from statusLine as the
// merged settings hold it: its padding (none: 0, as the engine's Box takes it)
// while it runs this mod's script; undefined for another status line or none
export function drawnPadding(line: unknown) {
  const own = line as { command?: unknown; padding?: unknown } | undefined

  if (typeof own !== 'object' || own === null || typeof own.command !== 'string' || !own.command.includes(SCRIPT_COPY)) return undefined

  return Number.isInteger(own.padding) ? (own.padding as number) : 0
}

// this mod's settings.read hook ran since the last readPadding; the skip noted once a load
let hookRan = false
let skipNoted = false

// the frame is built for the padding the engine draws with, not the option's
// alone: a plugin seated above (an organization's) may send settings.read on
// past this mod's hook, and the settings.json padding is then the one drawn. A
// read the hooks refuse leaves the option's
async function readPadding($: EngineInterface) {
  hookRan = false
  const drawn = drawnPadding(await $.settings.read({ key: 'statusLine' }).catch(() => undefined))

  config.drawnPadding = drawn
  if (drawn !== undefined && drawn !== config.padding && !hookRan && !skipNoted) {
    skipNoted = true
    $.ui.log(
      `daiver-prompt-view: statuslinePadding ${config.padding} is not applied: a plugin above passes settings.read on past this mod; the status line keeps statusLine.padding ${drawn} from the settings files, and its frame follows it`,
      { to: 'debug' },
    )
  }
}

// whether a settings read reaches this mod's hook now: `answered` (it ran),
// `passed` (a plugin above sent the read on past it) or `refused` (denied)
export async function settingsHook($: EngineInterface): Promise<'answered' | 'passed' | 'refused'> {
  hookRan = false
  const isRead = await $.settings.read({ key: 'statusLine' }).then(
    () => true,
    () => false,
  )

  return !isRead ? 'refused' : hookRan ? 'answered' : 'passed'
}

export function withPadding(settings: Readonly<Record<string, unknown>>) {
  const line = settings.statusLine as { command?: unknown } | undefined

  if (typeof line !== 'object' || line === null || typeof line.command !== 'string' || !line.command.includes(SCRIPT_COPY)) return settings

  return { ...settings, statusLine: { ...line, padding: config.padding } }
}

export function registerStatusline(on: On) {
  // statusline:show-usage [on|off]: the statuslineUsage option, the session's
  // tokens and cost on the first line; toggled when no argument
  on('command.run', { command: USAGE }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg !== '' && arg !== 'on' && arg !== 'off') return { text: `Usage: /${USAGE} [on|off]` }

    const value = arg === '' ? !config.usage : arg === 'on'
    const deny = await setOption($, 'statuslineUsage', value)

    if (deny !== undefined) return { text: `The session's tokens and cost were not changed: ${deny}` }

    config.usage = value
    await writeConfig($)

    return { text: `The session's tokens and cost are now ${value ? 'shown' : 'hidden'}.` }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  // statusline:show-week-reset [on|off]: the statuslineWeekReset option, the
  // weekly limit's reset date and time after its percentage; toggled when no
  // argument
  on('command.run', { command: WEEK_RESET }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg !== '' && arg !== 'on' && arg !== 'off') return { text: `Usage: /${WEEK_RESET} [on|off]` }

    const value = arg === '' ? !config.weekReset : arg === 'on'
    const deny = await setOption($, 'statuslineWeekReset', value)

    if (deny !== undefined) return { text: `The weekly limit's reset date and time were not changed: ${deny}` }

    config.weekReset = value
    await writeConfig($)

    return { text: `The weekly limit's reset date and time are now ${value ? 'shown' : 'hidden'}.` }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  // statusline:show-cache [on|off]: the statuslineCache option, the prompt
  // cache's state after pch's percentage; toggled when no argument
  on('command.run', { command: CACHE }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg !== '' && arg !== 'on' && arg !== 'off') return { text: `Usage: /${CACHE} [on|off]` }

    const value = arg === '' ? !config.cache : arg === 'on'
    const deny = await setOption($, 'statuslineCache', value)

    if (deny !== undefined) return { text: `The prompt cache's state was not changed: ${deny}` }

    config.cache = value
    await writeConfig($)

    return { text: `The prompt cache's state is now ${value ? 'shown' : 'hidden'}.` }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  // each request moves the cache's expiry
  on('session.measure', { changed: 'promptCache' }, async ($, e, next) => {
    await writeCache($)

    return next(e)
  }).catch(($, e, next) => next(e))

  // statusline:view <line-view|block-view>: the statuslineView option, how the
  // ctx, lmt, rst and pch bars are drawn; the current one when no argument
  on('command.run', { command: VIEW }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === '') return { text: `Usage bars: ${config.view} (one of ${STATUSLINE_VIEWS.join(', ')})` }
    if (!STATUSLINE_VIEWS.includes(arg)) return { text: `Usage: /${VIEW} [${STATUSLINE_VIEWS.join('|')}]` }

    const deny = await setOption($, 'statuslineView', arg)

    if (deny !== undefined) return { text: `The usage bars' view was not changed: ${deny}` }

    config.view = arg
    await writeConfig($)

    return { text: `The usage bars are now drawn as ${arg}.` }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  on('settings.read', async ($, e, next) => {
    hookRan = true
    markSeen('settings.read')
    const result = await next(e)

    return e.source === undefined && result.deny === undefined ? { value: withPadding(result.value) } : result
  }).catch(($, e, next) => next(e))

  // the prompt's memory section is the engine's own answer for this session
  on('prompt.section', { name: 'memory' }, async ($, e, next) => {
    markSeen('prompt.section')
    const result = await next(e)

    memoryBlocked = result.text === null && !memoryPaused && (await $.settings.read({ key: AUTO_MEMORY_KEY }).catch(() => undefined)) !== false
    await writeAutoMemory($)

    return result
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    memoryPaused = e.props.modes.includes('memory paused')

    return next(e)
  }).catch(($, e, next) => next(e))
}
