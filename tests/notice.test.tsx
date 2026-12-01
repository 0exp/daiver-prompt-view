import { expect, test } from 'claude-code/testing'
import { run, start, world } from './world'

const NOTICE = {
  plugin: 'daiver-prompt-view',
  component: 'InfoNotice',
  requestId: 'notice:Using Opus 5.5 (from settings)',
  surface: 'terminal',
  props: { text: 'Using Opus 5.5 (from settings)', command: '/model' },
} as const

// the engine's own line beneath the plugin, never drawn
function engine(on: Parameters<typeof world>[0]) {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text dimColor>engine</Text>
  })
}

test("the notice line is the mod's own: its words and its command in the theme's notice colors", async ($, on) => {
  world(on)
  engine(on)
  await $.session.start(start)

  const ui = await $.ui.mount(NOTICE)

  expect(await ui.find({ type: 'Text', text: /engine/ })).toBeUndefined()
  const line = await ui.find({ type: 'Text', text: /^Using Opus 5\.5 \(from settings\) · \/model$/ })
  expect(line?.props.color).toBe('#999999')
  expect((await ui.find({ type: 'Text', text: /^\/model$/ }))?.props.color).toBe('#999999')
  await ui.unmount()

  await $.command.run(run('view:theme', 'matrix'))
  const green = await $.ui.mount(NOTICE)

  expect((await green.find({ type: 'Text', text: /^Using Opus 5\.5 \(from settings\) · \/model$/ }))?.props.color).toBe('#467850')
  expect((await green.find({ type: 'Text', text: /^\/model$/ }))?.props.color).toBe('#00c85a')
  await green.unmount()
  await $.command.run(run('view:theme', 'default'))
})

test('a notice with no command is its words alone', async ($, on) => {
  world(on)
  engine(on)
  await $.session.start(start)

  const ui = await $.ui.mount({ ...NOTICE, props: { text: 'Enrolled in an experiment', command: null } })

  expect((await ui.find({ type: 'Text', text: /^Enrolled in an experiment$/ }))?.props.color).toBe('#999999')
  expect(await ui.find({ type: 'Text', text: /·/ })).toBeUndefined()
  await ui.unmount()
})
