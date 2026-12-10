// panel: the status line as a panel above the prompt (the `panel` option,
// statusline:panel [on|off]). The script still draws every line, as the
// status line runs it, but the mod takes its output from the StatusLine site
// and leaves that site empty; the panel draws the lines (their colors read
// from the escapes) in a frame of its own, the buttons row and the sprite
// Clawd beside them inside it (buttons.tsx), a sprite whatever the
// clodikStyle option says (clodikStyleNow). The script draws for the panel's
// width (`panel=` in the config file) and without its frame.
//
// A render hook cannot write $.state, so the StatusLine hook keeps the output
// in a module variable and a timer publishes it to `statusText`, which the
// band reads while drawing: a new output redraws the panel alone
import type { EngineInterface, On } from 'claude-code'
import { atom, read, update } from 'claude-code'
import { command, failed } from '../shared/commands'
import { config, writeConfig } from '../shared/config'
import { setOption } from '../shared/options'

export const PANEL = command('statusline', 'panel')

// how often the latest output is published to the panel
const PUBLISH_MS = 250

const statusText = atom({ plugin: 'daiver-prompt-view', key: 'statusText' } as const, '')
// the script's last output as the StatusLine site saw it, what the panel has
// of it, and the width the band asks the script to draw for
const latest = { text: '', published: '', width: undefined as number | undefined }
// what /daiver-prompt-view:mod:doctor says of the panel
export const panelStats = { seen: 0, drawn: 0, published: 0, ticks: 0, lastError: undefined as string | undefined }

// the panel's width for the script, by the band's render hook: written to the
// config file by the timer, a render hook writing nothing
export function notePanelWidth(columns: number) {
  latest.width = columns
  panelStats.drawn += 1
}

// the lines the panel draws: the script's output as last published
export async function panelLines($: EngineInterface) {
  const text = await read($, statusText)
  const lines = text.split('\n')
  while (lines.length > 0 && lines.at(-1)!.replace(/\x1b\[[0-9;]*m/g, '').trim() === '') lines.pop()
  return lines
}

export type Span = { text: string; color?: string; bold?: true; dimColor?: true }

// the 16 colors of SGR 30-37 and 90-97, as the panel's Text draws them
const BASIC = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']
const hex = (r: number, g: number, b: number) => `#${[r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')}`

// a 256-color index as #rrggbb: the 16 basic ones by name, the cube, the grays
function color256(n: number): string {
  if (n < 8) return BASIC[n]!
  if (n < 16) return `${BASIC[n - 8]!}Bright`
  if (n >= 232) {
    const v = 8 + (n - 232) * 10
    return hex(v, v, v)
  }
  const k = n - 16
  const level = (i: number) => (i === 0 ? 0 : 55 + i * 40)
  return hex(level(Math.floor(k / 36)), level(Math.floor(k / 6) % 6), level(k % 6))
}

// one line of the script's output as spans of one style each: the SGR escapes
// it carries read for the foreground color, bold and dim; any other escape dropped
export function spansOf(line: string): Span[] {
  const spans: Span[] = []
  let style: Omit<Span, 'text'> = {}
  let at = 0
  const push = (text: string) => {
    if (text !== '') spans.push({ text, ...style })
  }

  for (const m of line.matchAll(/\x1b\[([0-9;]*)m/g)) {
    push(line.slice(at, m.index))
    at = m.index! + m[0].length
    const codes = m[1] === '' ? [0] : m[1]!.split(';').map(Number)
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i]!
      if (c === 0) style = {}
      else if (c === 1) style = { ...style, bold: true }
      else if (c === 2) style = { ...style, dimColor: true }
      else if (c === 22) style = { ...(style.color === undefined ? {} : { color: style.color }) }
      else if (c === 39) style = { ...(style.bold ? { bold: true as const } : {}), ...(style.dimColor ? { dimColor: true as const } : {}) }
      else if (c >= 30 && c <= 37) style = { ...style, color: BASIC[c - 30]! }
      else if (c >= 90 && c <= 97) style = { ...style, color: `${BASIC[c - 90]!}Bright` }
      else if (c === 38 && codes[i + 1] === 2) {
        style = { ...style, color: hex(codes[i + 2] ?? 0, codes[i + 3] ?? 0, codes[i + 4] ?? 0) }
        i += 4
      } else if (c === 38 && codes[i + 1] === 5) {
        style = { ...style, color: color256(codes[i + 2] ?? 0) }
        i += 2
      } else if (c === 48) i += codes[i + 1] === 2 ? 4 : 2
    }
  }
  push(line.slice(at).replace(/\x1b\[[^a-zA-Z]*[a-zA-Z]/g, ''))

  return spans
}

// on every session start (and so every reload): the timer that hands the panel
// the script's newest output and the script the panel's width
export function startPanel($: EngineInterface) {
  $.clock.every(PUBLISH_MS, () => void publish($).catch(() => undefined))
}

async function publish($: EngineInterface) {
  if (!config.panel) return
  panelStats.ticks += 1
  // the width first: the script draws for it whatever becomes of the text
  if (latest.width !== undefined && latest.width !== config.panelWidth) {
    try {
      config.panelWidth = latest.width
      await writeConfig($)
    } catch (error) {
      config.panelWidth = undefined
      panelStats.lastError = `config: ${String((error as Error)?.message ?? error)}`
    }
  }
  if (latest.text !== latest.published) {
    try {
      await update($, statusText, () => latest.text)
      latest.published = latest.text
      panelStats.published += 1
    } catch (error) {
      panelStats.lastError = `statusText: ${String((error as Error)?.message ?? error)}`
    }
  }
}

// the doctor's line: whether the panel is on, the status line outputs it took,
// its draws, the timer's ticks and the outputs handed to it, the width the
// script draws for, the last thing that failed
export function panelReport() {
  if (!config.panel) return 'panel: off'
  const width = config.panelWidth === undefined ? 'not yet written' : String(config.panelWidth)
  return `panel: on, status line outputs taken ${panelStats.seen}, panel drawn ${panelStats.drawn}, timer ticks ${panelStats.ticks}, outputs handed ${panelStats.published}, width ${width}${panelStats.lastError === undefined ? '' : `, last failure: ${panelStats.lastError}`}`
}

// the panel option, as statusline:panel and the buttons row's panel switch
// set it: saved, written to the config file, the band redrawn; the reason
// when /config refused it
export async function setPanel($: EngineInterface, value: boolean) {
  const deny = await setOption($, 'panel', value)
  if (deny !== undefined) return deny

  config.panel = value
  await writeConfig($)
  $.ui.invalidate('ui.render')

  return undefined
}

export function registerPanel(on: On) {
  // panel [on|off]: the panel option, toggled when no argument
  on('command.run', { command: PANEL }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg !== '' && arg !== 'on' && arg !== 'off') return { text: `Usage: /${PANEL} [on|off]` }

    const value = arg === '' ? !config.panel : arg === 'on'
    const deny = await setPanel($, value)

    if (deny !== undefined) return { text: `The status line panel was not changed: ${deny}` }

    return { text: value ? 'The status line is now a panel above the prompt.' : 'The status line is now under the prompt again.' }
  }).catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  // the status line's site: with the panel on, its output is kept for the
  // panel and the site left empty; one an organization manages is left as it is
  on('ui.render', { component: 'StatusLine' }, ($, e, next) => {
    if (!config.panel || e.props.isManaged) return next(e)

    latest.text = e.props.text ?? ''
    panelStats.seen += 1
    const { Box } = $.ui.resolve(e)

    return <Box key="status-in-panel" />
  }).catch(($, e, next) => next(e))
}
