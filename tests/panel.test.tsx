import { expect, mock, test } from 'claude-code/testing'
import { spansOf } from '../hooks/features/panel'
import { hexOf, THEMES } from '../hooks/shared/themes'
import { conf, run, start, world } from './world'

const BAND = {
  plugin: 'daiver-prompt-view',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 115, scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

const STATUS = (text: string | null, isManaged = false) => ({
  plugin: 'daiver-prompt-view',
  component: 'StatusLine',
  requestId: 'status',
  surface: 'terminal',
  props: { text, isManaged, isWorking: false, maxRows: 5, columns: 120 },
}) as const

const OUTPUT = '\x1b[38;2;255;255;255mOpus 5.5\x1b[0m -> [demo]\n\x1b[1;38;2;255;95;215mctx\x1b[0m ███░░░░░░░ 37%\n'

test('the escapes of a line become spans of one style each', () => {
  expect(spansOf('\x1b[38;2;255;0;0mred\x1b[0m plain \x1b[1;38;2;0;0;255mbold blue\x1b[22m blue \x1b[39mnone')).toEqual([
    { text: 'red', color: '#ff0000' },
    { text: ' plain ' },
    { text: 'bold blue', bold: true, color: '#0000ff' },
    { text: ' blue ', color: '#0000ff' },
    { text: 'none' },
  ])
  expect(spansOf('\x1b[90mgray\x1b[0m \x1b[38;5;196mx\x1b[2mdim')).toEqual([
    { text: 'gray', color: 'blackBright' },
    { text: ' ' },
    { text: 'x', color: '#ff0000' },
    { text: 'dim', color: '#ff0000', dimColor: true },
  ])
})

test('panel toggles the option, on and off set it', async ($, on) => {
  const { sets } = world(on)
  await $.session.start(start)

  expect((await $.command.run(run('statusline:panel'))).text).toBe('The status line is now a panel above the prompt.')
  expect((await $.command.run(run('statusline:panel', 'off'))).text).toBe('The status line is now under the prompt again.')
  await $.command.run(run('statusline:panel', 'on'))
  expect(sets).toEqual(['panel=true', 'panel=false', 'panel=true'])
  expect((await $.command.run(run('statusline:panel', 'maybe'))).text).toBe('Usage: /daiver-prompt-view:statusline:panel [on|off]')
})

test('with the panel off the status line is left as it is, and the config has no panel width', async ($, on) => {
  const { config } = world(on)
  await $.session.start(start)

  const status = await $.ui.mount(STATUS(OUTPUT))
  expect(await status.find({ key: 'status-in-panel' })).toBeUndefined()
  expect(await status.keepsBeneath()).toBe(true)
  await status.unmount()
  expect(config()).toBe(conf(true, false, 'matrix'))
})

test('with the panel on the status line moves above the prompt: its lines in color in its frame, the buttons over it in a frame of their own', { options: { panel: true } }, async ($, on) => {
  const { config } = world(on, { clock: false })
  const clock = mock.clock(on)
  await $.session.start(start)

  // before the panel says its width, the script takes the terminal's; Clawd is the panel's sprite
  expect(config()).toBe(`${conf(false, false, 'matrix')}panel=auto\n`)

  const status = await $.ui.mount(STATUS(OUTPUT))
  expect(await status.find({ key: 'status-in-panel' })).toBeDefined()
  expect(await status.keepsBeneath()).toBe(false)
  await status.unmount()

  const band = await $.ui.mount(BAND)
  // the timer hands the panel the output; the panel draws it at its next redraw
  await clock.advance(250)
  await band.redraw()

  expect((await band.find({ type: 'Text', text: /^ctx$/ }))?.props).toMatchObject({ color: '#ff5fd7', bold: true })
  expect((await band.find({ type: 'Text', text: /^Opus 5\.5$/ }))?.props.color).toBe('#ffffff')
  expect((await band.find({ key: 'borders' }))?.props.label).toBe('▣ borders: on')
  expect((await band.find({ key: 'panel' }))?.props.borderStyle).toBe('dashed')
  // under the pointer, its frame lighter: the kit's drawing leaves hover styles out, so the color is pinned on the theme
  expect(hexOf(THEMES.default!.frameHover)).toBe('#f5a587')
  expect(hexOf(THEMES.default!.frame)).toBe('#d77757')
  // the buttons outside the panel's frame, in their own, as wide as the panel
  expect((await band.find({ key: 'buttons-row' }))?.props).toMatchObject({ borderStyle: 'dashed', borderColor: '#963c3c', paddingX: 1, width: 115 })
  // the frame, its padding: the script draws for the rest
  expect(config()).toBe(`${conf(false, false, 'matrix')}panel=99\n`)
  await band.unmount()
})

test('in the panel Clawd is a sprite beside its lines whatever his style; off the panel his style holds again', { options: { panel: true } }, async ($, on) => {
  const { config, sets } = world(on, { clock: false })
  const clock = mock.clock(on)
  on('ui.blit', () => ({ value: {} }))
  await $.session.start(start)

  const band = await $.ui.mount(BAND)
  await clock.advance(250)

  expect((await band.find({ type: 'Raster' }))?.props.key).toBe('clawd')
  expect(config()).toBe(`${conf(false, false, 'matrix')}panel=99\n`)
  await band.unmount()

  const note = ' While the status line is a panel, Clawd stays a sprite in it.'
  expect((await $.command.run(run('clodik:style'))).text).toBe(`Clawd's style: text (one of text, sprite)${note}`)
  expect((await $.command.run(run('clodik:style', 'sprite'))).text).toBe('Clawd is now a sprite above the prompt.')
  expect((await $.command.run(run('clodik:style'))).text).toBe("Clawd's style: sprite (one of text, sprite)")
  expect((await $.command.run(run('clodik:style', 'text'))).text).toBe(`Clawd's style is now text.${note}`)
  expect(sets).toEqual(['clodikStyle=sprite', 'clodikStyle=text'])

  // the panel off: the status line draws him in glyphs again
  await $.command.run(run('statusline:panel', 'off'))
  expect(config()).toBe(conf(true, false, 'matrix'))
})

test('a session start heard before Claude Code binds the session still fills the panel: every feature starts', { options: { panel: true } }, async ($, on) => {
  world(on, { clock: false, agentsDown: true })
  const clock = mock.clock(on)
  await $.session.start(start)

  const status = await $.ui.mount(STATUS(OUTPUT))
  await status.unmount()
  const band = await $.ui.mount(BAND)
  await clock.advance(250)
  await band.redraw()

  expect(await band.find({ type: 'Text', text: /^ctx$/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /^Opus 5\.5$/ })).toBeDefined()
  await band.unmount()
  expect((await $.command.run(run('mod:doctor'))).text).toContain('start: every feature started')
})

test("an organization's status line is left as it is", { options: { panel: true } }, async ($, on) => {
  world(on)
  await $.session.start(start)

  const status = await $.ui.mount(STATUS(OUTPUT, true))
  expect(await status.find({ key: 'status-in-panel' })).toBeUndefined()
  expect(await status.keepsBeneath()).toBe(true)
  await status.unmount()
})
