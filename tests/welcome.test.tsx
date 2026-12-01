import { expect, test } from 'claude-code/testing'
import { run, start, world } from './world'

const LOGO = {
  plugin: 'daiver-prompt-view',
  component: 'Welcome',
  requestId: 'site:welcome',
  surface: 'terminal',
  viewport: { columns: 120, rows: 40 },
  props: { version: '2.1.333', model: 'Fable 5.2 with high effort', plan: 'Claude Max', cwd: '~/Projects/demo', agent: null, isLive: true },
} as const

// the engine's own logo beneath the plugin, never drawn
function engine(on: Parameters<typeof world>[0]) {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
}

test("the welcome logo is the mod's own, Claude Code's lines in the default theme's colors", async ($, on) => {
  world(on)
  engine(on)
  await $.session.start(start)

  const ui = await $.ui.mount(LOGO)

  expect(await ui.find({ type: 'Text', text: /engine/ })).toBeUndefined()
  // Clawd: orange, his eyes and body on black
  const head = await ui.find({ type: 'Text', text: /^▛███▛█$/ })
  expect(head?.props.color).toBe('#d77757')
  expect(head?.props.backgroundColor).toBe('#000000')
  // his feet: the row and its one span, orange on the terminal's own
  const feet = (await ui.findAll({ type: 'Text', text: /^ ▝▝   ▝▝ $/ })).at(-1)
  expect(feet?.props.color).toBe('#d77757')
  expect(feet?.props.backgroundColor).toBeUndefined()
  // the title bold white, every other line the dim gray
  const title = await ui.find({ type: 'Text', text: /^Claude Code$/ })
  expect(title?.props.color).toBe('#ffffff')
  expect(title?.props.bold).toBe(true)
  const version = await ui.find({ type: 'Text', text: /^ v2\.1\.333$/ })
  expect(version?.props.color).toBe('#999999')
  expect(version?.props.bold).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^Fable 5\.2 with high effort · Claude Max$/ }))?.props.color).toBe('#999999')
  expect((await ui.find({ type: 'Text', text: /^~\/Projects\/demo$/ }))?.props.color).toBe('#999999')
  await ui.unmount()
})

test('the logo follows the theme, and names the agent before the folder', async ($, on) => {
  world(on)
  engine(on)
  await $.session.start(start)
  await $.command.run(run('view:theme', 'matrix'))

  const ui = await $.ui.mount({ ...LOGO, props: { ...LOGO.props, agent: 'reviewer' } })

  expect((await ui.find({ type: 'Text', text: /^▛███▛█$/ }))?.props.color).toBe('#00ff41')
  expect((await ui.find({ type: 'Text', text: /^▛███▛█$/ }))?.props.backgroundColor).toBe('#000c04')
  expect((await ui.find({ type: 'Text', text: /^Claude Code$/ }))?.props.color).toBe('#d7ffdc')
  expect((await ui.find({ type: 'Text', text: /^ v2\.1\.333$/ }))?.props.color).toBe('#467850')
  expect((await ui.find({ type: 'Text', text: /^Fable 5\.2 with high effort · Claude Max$/ }))?.props.color).toBe('#00c85a')
  expect((await ui.find({ type: 'Text', text: /^@reviewer · ~\/Projects\/demo$/ }))?.props.color).toBe('#467850')
  await ui.unmount()
  await $.command.run(run('view:theme', 'default'))
})

test('a narrow terminal gets the model and the plan on a line each, a hidden folder no line', async ($, on) => {
  world(on)
  engine(on)
  await $.session.start(start)

  const ui = await $.ui.mount({ ...LOGO, viewport: { columns: 40, rows: 40 }, props: { ...LOGO.props, cwd: '' } })

  expect((await ui.find({ type: 'Text', text: /^Fable 5\.2 with high effort$/ }))?.props.color).toBe('#999999')
  expect((await ui.find({ type: 'Text', text: /^Claude Max$/ }))?.props.color).toBe('#999999')
  expect(await ui.find({ type: 'Text', text: /Projects/ })).toBeUndefined()
  await ui.unmount()
})
