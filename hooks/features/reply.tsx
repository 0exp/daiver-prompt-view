// reply: Claude's own replies in the transcript, each text block framed in a
// box of the theme's `reply` color (neon blue by default). The engine's drawing
// (markdown, the bullet) goes inside the frame as it is. The engine's block
// carries its own `marginTop: 1` (the gap between messages), which would be a
// blank row under the frame's top border: an inner Box pulls it back by one
// and the frame takes the gap outside instead.
// On the terminal the engine sizes a markdown table to the terminal's width,
// four columns wider than the frame's inside, so a block with a table is drawn
// by the mod (`table.tsx`): its text as the engine's markdown, its tables fitted
// to the frame. The frame's top right corner holds the copy buttons (`copy.tsx`),
// on a row of their own where the block's first row reaches them.
// In the fullscreen terminal, the one that takes clicks, a block with a code
// fence is drawn by the mod too; each fence and each table has copy buttons of
// its own there
import type { On } from 'claude-code'
import { config, frameStyle } from '../shared/config'
import { hexOf, THEMES } from '../shared/themes'
import { isCornerApart, partButtons, replyCorner } from './copy'
import { drawReply, partsOf } from './table'

export function registerReply(on: On) {
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (!config.borders || !config.chatBorders) return next(e)
    const corner = await replyCorner($, e)
    const isApart = corner !== null && isCornerApart(partsOf(e.props.text), e.viewport?.columns ?? 80)
    const frame = { borderStyle: frameStyle(), borderColor: hexOf(THEMES[config.theme]!.reply), paddingX: 1, paddingTop: isApart ? 1 : 0, marginTop: 1 }

    const parts = e.surface === 'terminal' && !e.props.isSummary ? partsOf(e.props.text) : []
    const buttons = await partButtons($, e, parts)
    if (parts.some(part => part.kind === 'table') || buttons.some(button => button !== null)) {
      const t = $.ui.resolve(e)
      const { Box } = t
      return (
        <Box {...frame}>
          {drawReply(t, parts, e.props.isFirstOfReply, buttons)}
          {corner}
        </Box>
      )
    }

    const block = await next(e)
    const { Box } = $.ui.resolve(e)

    return (
      <Box {...frame}>
        <Box flexDirection="column" marginTop={-1}>
          {block}
        </Box>
        {corner}
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
