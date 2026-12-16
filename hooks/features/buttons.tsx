// buttons: a row above the prompt with switches, each showing where it
// stands: the borders (the `borders` option, as `chat:show-borders` turns it),
// the history pane (the `history` option, as `history:show` turns it) and, on
// the terminal, the status line's panel (the `panel` option, as
// `statusline:panel` turns it). A click presses one, and so does its hotkey
// while the row holds the focus (ctrl+x tab): `b` the borders, `h` the
// history, `p` the panel. Under everything, in a row of its own, the band's
// last, a button per color theme,
// one for every entry of THEMES (a new theme gets its own with no change here),
// the current one marked: a press sets the theme, as view:theme does, no key
// of its own; drawn while the `themeButtons` option is on, off by default
// (`chat:show-theme-buttons`). The row itself is the
// `buttons` option, on by default (`chat:show-buttons`); it yields to a survey.
// With the clodikStyle option's `sprite`, Clawd stands at the row's right end
// (sprite.tsx), on the terminal, with or without the buttons. With the panel
// option on (panel.tsx), the row is the status line's panel: its lines and the
// sprite beside them in its frame, the buttons over it in a frame of their own
import type { EngineInterface, On } from 'claude-code'
import { command, failed } from '../shared/commands'
import { config, frameStyle } from '../shared/config'
import { setOption } from '../shared/options'
import { hexOf, THEME_NAMES, THEMES } from '../shared/themes'
import { setFrames } from './chat'
import { show } from './history'
import { notePanelWidth, panelLines, setPanel, spansOf } from './panel'
import { isSprite, noteSpriteSite, SPRITE_COLUMNS, SPRITE_KEY, SPRITE_ROWS } from './sprite'
import { setTheme } from './view'

export const BUTTONS = command('chat', 'show-buttons')
export const THEME_BUTTONS = command('chat', 'show-theme-buttons')

// how the band treated the row since the mod loaded, for mod:doctor: how many
// times the mod drew it, how many times the band's list was heard and how many
// of those held the row (a plugin above may answer the band over the mod, or
// leave the row out of its list)
export const band = { drawn: 0, lists: 0, listed: 0, isCollapsed: false, maxRows: 0 }

// what a switch reads: its name and where it stands
export const switchLabel = (name: string, isOn: boolean) => `${name}: ${isOn ? 'on' : 'off'}`

async function pressBorders($: EngineInterface) {
  const deny = await setFrames($, 'borders', !config.borders)
  if (deny !== undefined) await $.ui.log(`daiver-prompt-view: buttons: the borders were not changed: ${deny}`, { to: 'debug' })
}

// what a theme button reads: its theme and whether it is the current one
export const themeLabel = (name: string, isCurrent: boolean) => `${isCurrent ? '●' : '○'} theme: ${name}`

async function pressTheme($: EngineInterface, name: string) {
  if (name === config.theme) return
  const deny = await setTheme($, name)
  if (deny !== undefined) await $.ui.log(`daiver-prompt-view: buttons: the theme was not changed: ${deny}`, { to: 'debug' })
}

async function pressHistory($: EngineInterface) {
  await show($, !config.history)
}

async function pressPanel($: EngineInterface) {
  const deny = await setPanel($, !config.panel)
  if (deny !== undefined) await $.ui.log(`daiver-prompt-view: buttons: the panel was not changed: ${deny}`, { to: 'debug' })
}

// show-buttons / show-theme-buttons [on|off]: the buttons or the themeButtons
// option, toggled when no argument
async function toggleOption($: EngineInterface, args: string, name: string, key: 'buttons' | 'themeButtons', what: string) {
  const arg = args.trim().toLowerCase()

  if (arg !== '' && arg !== 'on' && arg !== 'off') return { text: `Usage: /${name} [on|off]` }

  const value = arg === '' ? !config[key] : arg === 'on'
  const deny = await setOption($, key, value)

  if (deny !== undefined) return { text: `${what} was not changed: ${deny}` }

  config[key] = value
  $.ui.invalidate('ui.render')

  return { text: `${what} ${key === 'buttons' ? 'is' : 'are'} now ${value ? 'shown' : 'hidden'}.` }
}

export function registerButtons(on: On) {
  on('command.run', { command: BUTTONS }, ($, e) => toggleOption($, e.args, BUTTONS, 'buttons', 'The buttons row'))
    .catch(($, e, next) => failed(next.error.message ?? next.error.kind))
  on('command.run', { command: THEME_BUTTONS }, ($, e) => toggleOption($, e.args, THEME_BUTTONS, 'themeButtons', 'The theme buttons'))
    .catch(($, e, next) => failed(next.error.message ?? next.error.kind))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const withSprite = isSprite() && e.surface === 'terminal'
    const withPanel = config.panel && e.surface === 'terminal'

    if (e.props.hasSurvey || (!config.buttons && !withSprite && !withPanel)) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    if (config.buttons) band.drawn += 1
    // every button in the theme's buttons color, on and off alike: the label says which;
    // dimColor dims the brackets Claude Code draws around it, which take no color of their own
    const color = hexOf(THEMES[config.theme]!.buttons)
    const borders = switchLabel('▣ borders', config.borders)
    const history = switchLabel('≡ history', config.history)
    const panel = switchLabel('▤ panel', config.panel)
    // framed in the theme's buttonsFrame color while the frames are on, as every frame of the mod;
    // lighter (buttonsFrameHover) while the pointer is over the row, back as it leaves;
    // with the panel, a frame of their own over the panel's, as wide as it
    const theme = THEMES[config.theme]!
    const frame = config.borders
      ? { borderStyle: frameStyle(), borderColor: hexOf(theme.buttonsFrame), paddingX: 1, hover: { borderColor: hexOf(theme.buttonsFrameHover) } }
      : {}
    const wide = withPanel ? { width: e.props.bodyColumns } : {}

    const buttons = !config.buttons ? null : (
      <Box key="buttons-row" flexDirection="row" {...frame} {...wide}>
        <Button key="borders" hotkey="b" label={borders} dimColor onPress={() => void pressBorders($).catch(() => undefined)}>
          <Text color={color}>{borders}</Text>
        </Button>
        <Text> </Text>
        <Button key="history" hotkey="h" label={history} dimColor onPress={() => void pressHistory($).catch(() => undefined)}>
          <Text color={color}>{history}</Text>
        </Button>
        {e.surface !== 'terminal' ? null : [
          <Text key="gap-panel"> </Text>,
          <Button key="panel-switch" hotkey="p" label={panel} dimColor onPress={() => void pressPanel($).catch(() => undefined)}>
            <Text color={color}>{panel}</Text>
          </Button>,
        ]}
      </Box>
    )

    // the theme buttons: a row of their own, always the band's last (under the
    // panel and Clawd too), framed as the buttons row is
    const themes = !config.buttons || !config.themeButtons ? null : (
      <Box key="theme-row" flexDirection="row" {...frame} {...wide}>
        {THEME_NAMES.flatMap((name, i) => {
          const label = themeLabel(name, name === config.theme)
          return [
            i === 0 ? null : <Text key={`gap-${name}`}> </Text>,
            <Button key={`theme-${name}`} label={label} dimColor onPress={() => void pressTheme($, name).catch(() => undefined)}>
              <Text color={color}>{label}</Text>
            </Button>,
          ]
        })}
      </Box>
    )

    if (withPanel && e.surface === 'terminal') {
      // the status line's lines, the sprite at their right: framed as the status
      // line is (borders and statuslineBorders), in its frame color; the buttons
      // over the panel, in their own frame; the script draws for the room the lines have
      const { Raster } = $.ui.resolve(e)
      const isFramed = config.borders && config.statuslineBorders
      // lighter (frameHover) while the pointer is over the panel, as the buttons' frame
      const box = isFramed ? { borderStyle: frameStyle(), borderColor: hexOf(theme.frame), hover: { borderColor: hexOf(theme.frameHover) } } : {}
      notePanelWidth(Math.max(20, e.props.bodyColumns - (isFramed ? 2 : 0) - 2 - (withSprite ? SPRITE_COLUMNS + 1 : 0)))
      const lines = await panelLines($)

      return (
        <Box key="panel-band" flexDirection="column" width={e.props.bodyColumns}>
          {buttons}
          <Box key="panel" flexDirection="row" paddingX={1} width={e.props.bodyColumns} {...box}>
            <Box key="panel-lines" flexDirection="column" flexGrow={1} flexShrink={1}>
              {lines.map(line => (
                <Text wrap="truncate-end">
                  {line === '' ? ' ' : spansOf(line).map(({ text, ...style }) => <Text {...style}>{text}</Text>)}
                </Text>
              ))}
            </Box>
            {!withSprite ? null : (
              <Box key="clawd-box" flexShrink={0} marginLeft={1}>
                <Raster key={SPRITE_KEY} columns={SPRITE_COLUMNS} rows={SPRITE_ROWS} cells={noteSpriteSite(e.requestId)} />
              </Box>
            )}
          </Box>
          {themes}
        </Box>
      )
    }

    if (!withSprite || e.surface !== 'terminal') {
      if (buttons === null) return next(e)
      if (themes === null) return buttons
      return (
        <Box key="buttons-band" flexDirection="column">
          {buttons}
          {themes}
        </Box>
      )
    }

    // Clawd at the row's right end, the buttons (if any) at its left, both on its foot
    const { Raster } = $.ui.resolve(e)

    const clawdRow = (
      <Box key="clawd-row" flexDirection="row" alignItems="flex-end" justifyContent="space-between" width={e.props.bodyColumns}>
        {buttons ?? <Box key="no-buttons" />}
        <Box key="clawd-box" flexShrink={0}>
          <Raster key={SPRITE_KEY} columns={SPRITE_COLUMNS} rows={SPRITE_ROWS} cells={noteSpriteSite(e.requestId)} />
        </Box>
      </Box>
    )

    if (themes === null) return clawdRow

    return (
      <Box key="clawd-band" flexDirection="column" width={e.props.bodyColumns}>
        {clawdRow}
        {themes}
      </Box>
    )
  }).catch(($, e, next) => next(e))

  // the band's list as it reaches the mod: whether the row is in it
  on('ui.render', { component: 'AbovePromptList' }, ($, e, next) => {
    band.lists += 1
    band.isCollapsed = e.props.isCollapsed
    band.maxRows = e.props.maxRows
    if (e.props.rows.some(row => row.plugin === $.plugin.name)) band.listed += 1

    return next(e)
  }).catch(($, e, next) => next(e))
}

const times = (n: number) => `${n} time${n === 1 ? '' : 's'}`

// the doctor's line on the row
export function bandReport() {
  if (!config.buttons) return 'buttons row: off (the buttons option); /daiver-prompt-view:chat:show-buttons on draws it'
  if (band.drawn === 0) return 'buttons row: never asked of the mod since it loaded: a plugin above answers the band over it'
  if (band.lists === 0) return `buttons row: drawn ${times(band.drawn)}, the band's list never reached the mod: a plugin above arranges the band without it`
  if (band.listed === 0) return `buttons row: drawn ${times(band.drawn)}, left out of the band's list all ${times(band.lists)}: a plugin above takes it away`

  const shown = band.isCollapsed
    ? 'the band is collapsed: ctrl+x ctrl+a (or its [+]) opens it'
    : band.maxRows < 1 ? 'the band has no row left above the prompt' : `the band open, ${band.maxRows} rows`

  return `buttons row: drawn ${times(band.drawn)}, in the band's list ${band.listed} of ${times(band.lists)}; ${shown}`
}
