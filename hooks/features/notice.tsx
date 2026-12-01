// notice: the line under the welcome logo (the model's source, an experiment,
// a settings hint: `Using Opus 5.5 (from settings) · /model`), an element of
// its own, drawn by the mod in the theme's `notice` colors: the words in
// `text`, the slash command after them in `command`. The engine's line is not
// asked for (no `next`): it is one dim run, with no color of its own to change
import type { On } from 'claude-code'
import { config } from '../shared/config'
import { styleOf, THEMES } from '../shared/themes'

const SEPARATOR = ' · '

export function registerNotice(on: On) {
  on('ui.render', { component: 'InfoNotice' }, ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const theme = THEMES[config.theme]!.notice
    const { text, command } = e.props

    return (
      <Box>
        <Text {...styleOf(theme.text)}>
          {text}
          {command === null ? null : SEPARATOR}
          {command === null ? null : <Text {...styleOf(theme.command)}>{command}</Text>}
        </Text>
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
