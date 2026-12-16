import { expect, test } from 'claude-code/testing'
import { hexOf, THEME_NAMES, THEMES } from '../hooks/shared/themes'
import { conf, run, start, world } from './world'

const BAND = {
  plugin: 'daiver-prompt-view',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 115, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

test('the row shows the borders and the history switches where they stand', async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)

  expect((await ui.find({ key: 'borders' }))?.props.label).toBe('▣ borders: on')
  expect((await ui.find({ key: 'history' }))?.props.label).toBe('≡ history: off')
  expect((await ui.find({ key: 'borders' }))?.props.hotkey).toBe('b')
  expect((await ui.find({ key: 'history' }))?.props.hotkey).toBe('h')
  expect((await ui.find({ type: 'Text', text: '▣ borders: on' }))?.props.color).toBe('#808080')
  expect((await ui.find({ key: 'borders' }))?.props.dimColor).toBe(true)
  expect((await ui.find({ key: 'history' }))?.props.dimColor).toBe(true)
  expect((await ui.find({ type: 'Text', text: '≡ history: off' }))?.props.color).toBe('#808080')
  await ui.unmount()
})

test('a press on borders turns the borders option, as show-borders does', async ($, on) => {
  const { sets, config } = world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)

  await ui.press({ key: 'borders' })
  expect(sets).toEqual(['borders=false'])
  expect(config()).toBe(conf(true, false, 'matrix', 'default', false, false))
  await ui.unmount()

  const again = await $.ui.mount(BAND)

  expect((await again.find({ key: 'borders' }))?.props.label).toBe('▣ borders: off')
  await again.press({ key: 'borders' })
  expect(sets).toEqual(['borders=false', 'borders=true'])
  await again.unmount()
})

test('a press on history opens the pane and a second one closes it', async ($, on) => {
  const { sets, panes } = world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)

  await ui.press({ key: 'history' })
  expect(panes.open).toEqual(['history'])
  await ui.unmount()

  const again = await $.ui.mount(BAND)

  expect((await again.find({ key: 'history' }))?.props.label).toBe('≡ history: on')
  await again.press({ key: 'history' })
  expect(panes.open).toEqual([])
  expect(sets).toEqual(['history=true', 'history=false'])
  await again.unmount()
})

test('a press on panel turns the status line into the panel above the prompt and back, as statusline:panel does', async ($, on) => {
  const { sets, config } = world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)

  expect((await ui.find({ key: 'panel-switch' }))?.props).toMatchObject({ label: '▤ panel: off', hotkey: 'p', dimColor: true })
  expect((await ui.find({ type: 'Text', text: '▤ panel: off' }))?.props.color).toBe('#808080')
  await ui.press({ key: 'panel-switch' })
  expect(sets).toEqual(['panel=true'])
  expect(config()).toBe(`${conf(false, false, 'matrix')}panel=auto\n`)
  await ui.unmount()

  const again = await $.ui.mount(BAND)

  expect((await again.find({ key: 'panel-switch' }))?.props.label).toBe('▤ panel: on')
  await again.press({ key: 'panel-switch' })
  expect(sets).toEqual(['panel=true', 'panel=false'])
  expect(config()).toBe(conf(true, false, 'matrix'))
  await again.unmount()
})

test('the panel switch is on the terminal alone, where the panel is drawn', async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect(await ui.find({ key: 'borders' })).toBeDefined()
  expect(await ui.find({ key: 'panel-switch' })).toBeUndefined()
  await ui.unmount()
})

test('show-buttons toggles the row, on and off set it', async ($, on) => {
  const { sets } = world(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start(start)

  expect((await $.command.run(run('chat:show-buttons'))).text).toBe('The buttons row is now hidden.')

  const ui = await $.ui.mount(BAND)

  expect(await ui.find({ key: 'borders' })).toBeUndefined()
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()

  expect((await $.command.run(run('chat:show-buttons'))).text).toBe('The buttons row is now shown.')
  expect((await $.command.run(run('chat:show-buttons', 'off'))).text).toBe('The buttons row is now hidden.')
  expect((await $.command.run(run('chat:show-buttons', 'on'))).text).toBe('The buttons row is now shown.')
  expect(sets).toEqual(['buttons=false', 'buttons=true', 'buttons=false', 'buttons=true'])
  expect((await $.command.run(run('chat:show-buttons', 'maybe'))).text).toBe('Usage: /daiver-prompt-view:chat:show-buttons [on|off]')
})

test('the row yields to a survey', async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true } })

  expect(await ui.find({ key: 'borders' })).toBeUndefined()
  await ui.unmount()
})

test("the doctor tells whether the row reached the band's list", async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)
  await ui.unmount()
  expect((await $.command.run(run('mod:doctor'))).text).toContain("buttons row: drawn 1 time, in the band's list 1 of 1 time; the band open, 10 rows")

  await $.command.run(run('chat:show-buttons', 'off'))
  expect((await $.command.run(run('mod:doctor'))).text).toContain('buttons row: off (the buttons option)')
})

test("the row is framed in the theme's buttonsFrame color while the frames are on", async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Box' }))?.props).toMatchObject({ key: 'buttons-row', borderStyle: 'dashed', borderColor: '#963c3c', paddingX: 1 })
  await ui.press({ key: 'borders' })
  await ui.unmount()

  const bare = await $.ui.mount(BAND)
  expect((await bare.find({ type: 'Box' }))?.props.borderStyle).toBeUndefined()
  await bare.unmount()
})

// the kit's drawing leaves hover styles out: the row is a keyed Box (a hover scope),
// and the color under the pointer is pinned on the theme
test("the row's frame under the pointer takes the theme's buttonsFrameHover color, lighter than its own", () => {
  expect(hexOf(THEMES.default!.buttonsFrameHover)).toBe('#f58c8c')
  expect(hexOf(THEMES.default!.buttonsFrame)).toBe('#963c3c')
})

test('the theme buttons are off by default; show-theme-buttons toggles them, on and off set them', async ($, on) => {
  const { sets } = world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'theme-default' })).toBeUndefined()
  expect(await ui.find({ key: 'borders' })).toBeDefined()
  await ui.unmount()

  expect((await $.command.run(run('chat:show-theme-buttons'))).text).toBe('The theme buttons are now shown.')
  const shown = await $.ui.mount(BAND)
  expect(await shown.find({ key: 'theme-default' })).toBeDefined()
  await shown.unmount()

  expect((await $.command.run(run('chat:show-theme-buttons', 'off'))).text).toBe('The theme buttons are now hidden.')
  expect((await $.command.run(run('chat:show-theme-buttons', 'on'))).text).toBe('The theme buttons are now shown.')
  expect((await $.command.run(run('chat:show-theme-buttons'))).text).toBe('The theme buttons are now hidden.')
  expect(sets).toEqual(['themeButtons=true', 'themeButtons=false', 'themeButtons=true', 'themeButtons=false'])
  expect((await $.command.run(run('chat:show-theme-buttons', 'maybe'))).text).toBe('Usage: /daiver-prompt-view:chat:show-theme-buttons [on|off]')
})

test('the row holds a button per theme, the current one marked, no key of its own', async ($, on) => {
  world(on)
  await $.session.start(start)
  await $.command.run(run('chat:show-theme-buttons', 'on'))

  const ui = await $.ui.mount(BAND)

  for (const name of THEME_NAMES) {
    const button = await ui.find({ key: `theme-${name}` })
    expect(button?.props.label).toBe(`${name === 'default' ? '●' : '○'} theme: ${name}`)
    expect(button?.props.hotkey).toBeUndefined()
  }
  await ui.unmount()
})

test('a press on a theme button sets the theme, as view:theme does', async ($, on) => {
  const { sets } = world(on)
  await $.session.start(start)
  await $.command.run(run('chat:show-theme-buttons', 'on'))
  sets.length = 0

  const ui = await $.ui.mount(BAND)

  await ui.press({ key: 'theme-cyberpunk' })
  expect(sets).toEqual(['theme=cyberpunk'])
  await ui.unmount()

  const again = await $.ui.mount(BAND)

  expect((await again.find({ key: 'theme-cyberpunk' }))?.props.label).toBe('● theme: cyberpunk')
  expect((await again.find({ key: 'theme-default' }))?.props.label).toBe('○ theme: default')
  await again.press({ key: 'theme-cyberpunk' })
  expect(sets).toEqual(['theme=cyberpunk'])
  await again.unmount()
})

// the Boxes' keys in document order, those the band's rows are drawn in
const rowsOf = async (ui: { findAll: (q: { type: string }) => Promise<{ props: Record<string, unknown> }[]> }) =>
  (await ui.findAll({ type: 'Box' })).map(box => box.props.key).filter(key => ['buttons-row', 'theme-row', 'panel', 'clawd-row'].includes(key as string))

test('the theme buttons stand in a row of their own, under the switches, framed as they are', async ($, on) => {
  world(on)
  await $.session.start(start)
  await $.command.run(run('chat:show-theme-buttons', 'on'))

  const ui = await $.ui.mount(BAND)
  expect(await rowsOf(ui)).toEqual(['buttons-row', 'theme-row'])
  expect((await ui.findAll({ type: 'Box' })).find(box => box.props.key === 'theme-row')?.props)
    .toMatchObject({ borderStyle: 'dashed', borderColor: '#963c3c', paddingX: 1 })
  expect(await ui.find({ key: 'gap-default' })).toBeUndefined()
  await ui.unmount()
})

test('the theme row is the band\'s last, under Clawd and under the panel', async ($, on) => {
  world(on)
  await $.session.start(start)
  await $.command.run(run('chat:show-theme-buttons', 'on'))
  await $.command.run(run('clodik:style', 'sprite'))

  const sprite = await $.ui.mount(BAND)
  expect(await rowsOf(sprite)).toEqual(['clawd-row', 'buttons-row', 'theme-row'])
  await sprite.unmount()

  await $.command.run(run('statusline:panel', 'on'))
  const panel = await $.ui.mount(BAND)
  expect(await rowsOf(panel)).toEqual(['buttons-row', 'panel', 'theme-row'])
  await panel.unmount()
})
