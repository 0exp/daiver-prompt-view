// welcome: the logo at the top of a session (Clawd, `Claude Code v2.1.0`, the
// model and the plan, the working folder), drawn by the mod exactly as Claude
// Code draws it, in the theme's `welcome` colors instead of the engine's own.
// The engine's logo is not asked for (no `next`): its colors are not the
// mod's to change. What the person must see (a warning about their access, an
// expired trial, the Remote Control status) the engine still draws, on a line
// of its own after this one
import type { On } from 'claude-code'
import { config } from '../shared/config'
import { hexOf, styleOf, THEMES } from '../shared/themes'

// Clawd as the engine draws him, a row of spans each: the glyphs, and whether
// they sit on his eyes' color (the head's row, where the quadrants left open
// are his eyes, and the body under it) or on the terminal's own
const CLAWD: [glyphs: string, isOnEyes: boolean][][] = [
  [[' ▐', false], ['▛███▛█', true]],
  [['▝▜', false], ['█████', true], ['█▀', false]],
  [[' ▝▝   ▝▝ ', false]],
]
const CLAWD_WIDTH = 9
// what the engine keeps beside the text: Clawd, the gap, its own indent
const BESIDE = 15
const SEPARATOR = ' · '

export function registerWelcome(on: On) {
  on('ui.render', { component: 'Welcome' }, ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const theme = THEMES[config.theme]!.welcome
    const { version, model, plan, cwd, agent } = e.props
    const eyes = hexOf(theme.eyes)
    // the model and the plan on one line while they fit, else a line each, as the engine splits them
    const room = Math.max((e.viewport?.columns ?? 80) - BESIDE, 20)
    const billing = [model, plan].filter(part => part !== '')
    const lines = billing.join(SEPARATOR).length > room ? billing : [billing.join(SEPARATOR)]
    const place = [agent === null ? '' : `@${agent}`, cwd].filter(part => part !== '').join(SEPARATOR)

    return (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={2} alignItems="center">
          <Box flexDirection="column" flexShrink={0} width={CLAWD_WIDTH}>
            {CLAWD.map(row => (
              <Text>
                {row.map(([glyphs, isOnEyes]) => (
                  <Text color={hexOf(theme.clawd)} {...(isOnEyes ? { backgroundColor: eyes } : {})}>{glyphs}</Text>
                ))}
              </Text>
            ))}
          </Box>
          <Box flexDirection="column">
            <Text wrap="truncate-end">
              <Text {...styleOf(theme.title)}>Claude Code</Text>
              <Text {...styleOf(theme.version)}>{` v${version}`}</Text>
            </Text>
            {lines.filter(line => line !== '').map(line => (
              <Text wrap="truncate-end" {...styleOf(theme.model)}>{line}</Text>
            ))}
            {place === '' ? null : <Text wrap="truncate-middle" {...styleOf(theme.cwd)}>{place}</Text>}
          </Box>
        </Box>
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
