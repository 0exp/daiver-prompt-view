import { expect, mock, test } from 'claude-code/testing'
import { loadConfig } from '../hooks/shared/config'
import { drawnPadding, withPadding } from '../hooks/features/statusline'
import { conf, DIR, run, start, world } from './world'

const THEME_SH =
  "# daiver-prompt-view theme: default\nc_gray='38;2;128;128;128'\nc_white='38;2;255;255;255'\nc_orange='38;2;215;119;87'\n" +
  "c_session='38;2;255;250;250'\nc_ctx='38;2;255;0;255'\nc_ctxSize='38;2;156;121;206'\nc_lmt='38;2;135;206;235'\nc_fable='38;2;180;110;255'\nc_rst='38;2;144;238;144'\nc_weekAll='38;2;160;178;200'\n" +
  "c_pch='38;2;132;136;132'\nc_sha='38;2;212;201;106'\nc_branch='1;38;2;170;127;240'\nc_flags='1;38;2;239;100;124'\nc_added='38;2;144;238;144'\nc_removed='38;2;239;100;124'\nc_matrix='38;2;215;119;87'\nc_frame='38;2;215;119;87'\nc_effort='38;2;215;119;87'\nc_ostyle='38;2;230;200;110'\n"

test('the session start installs the script, its config and the default theme', async ($, on) => {
  const { files, config } = world(on)

  await $.session.start(start)

  expect(files.get(`${DIR}/statusline.sh`)).toBe('#!/bin/sh\n')
  expect(config()).toBe(conf(true, false, 'matrix'))
  // the palette the status line had before themes, byte for byte
  expect(files.get(`${DIR}/theme.sh`)).toBe(THEME_SH)
})

test("the session's own config and theme, which its status line reads, follow its options; the shared ones too", async ($, on) => {
  const { files, config } = world(on)

  await $.session.start(start)
  await $.command.run(run('chat:show-borders', 'off'))

  expect(files.get(`${DIR}/configs/s1`)).toBe(conf(true, false, 'matrix', 'default', false, false))
  expect(files.get(`${DIR}/configs/s1`)).toBe(config())
  expect(files.get(`${DIR}/themes/s1.sh`)).toBe(THEME_SH)
})

test('the options reach the config file', { options: { clodik: false, clodikAnimate: true, clodikAnimation: 'pixels' } }, async ($, on) => {
  const { config } = world(on)

  await $.session.start(start)

  expect(config()).toBe(conf(false, true, 'pixels'))
})


// the user's statusLine as settings.json holds it, beneath the plugin
const WIRED = { type: 'command', command: 'sh "$HOME/.claude/daiver-prompt-view/statusline.sh"', refreshInterval: 1 }

test('statuslinePadding reaches the config file, -1 by default', async ($, on) => {
  const { config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\npadding=-1\n')
})

test('a statuslinePadding value reaches the config file', { options: { statuslinePadding: 2 } }, async ($, on) => {
  const { config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\npadding=2\n')
})

test("the merged settings carry statusLine.padding from the option while statusLine runs the mod's script", async () => {
  loadConfig({})
  expect(withPadding({ statusLine: { ...WIRED, padding: 4 }, model: 'opus' })).toEqual({ statusLine: { ...WIRED, padding: -1 }, model: 'opus' })
  loadConfig({ statuslinePadding: 3 })
  expect(withPadding({ statusLine: WIRED })).toEqual({ statusLine: { ...WIRED, padding: 3 } })
  // out of range or not a whole number: the default
  loadConfig({ statuslinePadding: -5 })
  expect(withPadding({ statusLine: WIRED })).toEqual({ statusLine: { ...WIRED, padding: -1 } })
  loadConfig({ statuslinePadding: 1.5 })
  expect(withPadding({ statusLine: WIRED })).toEqual({ statusLine: { ...WIRED, padding: -1 } })
})

test('another status line, or none, is left as it is', async () => {
  loadConfig({ statuslinePadding: 3 })
  const other = { statusLine: { type: 'command', command: 'ccstatus', padding: 2 } }

  expect(withPadding(other)).toBe(other)
  expect(withPadding({ model: 'opus' })).toEqual({ model: 'opus' })
  loadConfig({})
})

test("show-usage toggles the session's tokens and cost, on and off set them", async ($, on) => {
  const { sets, config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\nusage=true\n')
  expect((await $.command.run(run('statusline:show-usage'))).text).toBe("The session's tokens and cost are now hidden.")
  expect(config()).toBe(conf(true, false, 'matrix', 'default', false, true, true, true, 'dashed', -1, false))
  expect((await $.command.run(run('statusline:show-usage'))).text).toBe("The session's tokens and cost are now shown.")
  expect((await $.command.run(run('statusline:show-usage', 'off'))).text).toBe("The session's tokens and cost are now hidden.")
  expect((await $.command.run(run('statusline:show-usage', 'on'))).text).toBe("The session's tokens and cost are now shown.")
  expect(sets).toEqual(['statuslineUsage=false', 'statuslineUsage=true', 'statuslineUsage=false', 'statuslineUsage=true'])
  expect((await $.command.run(run('statusline:show-usage', 'maybe'))).text).toBe('Usage: /daiver-prompt-view:statusline:show-usage [on|off]')
})

test('a statuslineUsage value reaches the config file', { options: { statuslineUsage: false } }, async ($, on) => {
  const { config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\nusage=false\n')
})

test("show-week-reset toggles the weekly limit's reset date and time, on and off set them", async ($, on) => {
  const { sets, config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\nweekReset=false\n')
  expect((await $.command.run(run('statusline:show-week-reset'))).text).toBe("The weekly limit's reset date and time are now shown.")
  expect(config()).toBe(conf(true, false, 'matrix', 'default', false, true, true, true, 'dashed', -1, true, true))
  expect((await $.command.run(run('statusline:show-week-reset'))).text).toBe("The weekly limit's reset date and time are now hidden.")
  expect((await $.command.run(run('statusline:show-week-reset', 'on'))).text).toBe("The weekly limit's reset date and time are now shown.")
  expect((await $.command.run(run('statusline:show-week-reset', 'off'))).text).toBe("The weekly limit's reset date and time are now hidden.")
  expect(sets).toEqual(['statuslineWeekReset=true', 'statuslineWeekReset=false', 'statuslineWeekReset=true', 'statuslineWeekReset=false'])
  expect((await $.command.run(run('statusline:show-week-reset', 'maybe'))).text).toBe('Usage: /daiver-prompt-view:statusline:show-week-reset [on|off]')
})

test('a statuslineWeekReset value reaches the config file', { options: { statuslineWeekReset: true } }, async ($, on) => {
  const { config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\nweekReset=true\n')
})

test("show-cache toggles the prompt cache's state, on and off set it", async ($, on) => {
  const { sets, config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\ncache=true\n')
  expect((await $.command.run(run('statusline:show-cache'))).text).toBe("The prompt cache's state is now hidden.")
  expect(config()).toContain('\ncache=false\n')
  expect((await $.command.run(run('statusline:show-cache', 'on'))).text).toBe("The prompt cache's state is now shown.")
  expect((await $.command.run(run('statusline:show-cache', 'off'))).text).toBe("The prompt cache's state is now hidden.")
  expect(sets).toEqual(['statuslineCache=false', 'statuslineCache=true', 'statuslineCache=false'])
  expect((await $.command.run(run('statusline:show-cache', 'maybe'))).text).toBe('Usage: /daiver-prompt-view:statusline:show-cache [on|off]')
})

test("the prompt cache's expiry is written for the session, and again as a request moves it", async ($, on) => {
  const { files, usage } = world(on)
  const file = () => files.get(`${DIR}/cache/s1`)
  const measured = () => $.session.measure({ ...usage, changed: ['promptCache'] })

  await $.session.start(start)
  expect(file()).toBe('-\n')
  usage.promptCache = { isWarm: true, expiresAt: 300_500, ttl: '5m' }
  await measured()
  expect(file()).toBe('300\n')
  usage.promptCache = { isWarm: false, ttl: '5m' }
  await measured()
  expect(file()).toBe('0\n')
})

test("view shows the usage bars' view, line-view and block-view set it", async ($, on) => {
  const { sets, config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\nview=line-view\n')
  expect((await $.command.run(run('statusline:view'))).text).toBe('Usage bars: line-view (one of line-view, block-view)')
  expect((await $.command.run(run('statusline:view', 'block-view'))).text).toBe('The usage bars are now drawn as block-view.')
  expect(config()).toBe(conf(true, false, 'matrix', 'default', false, true, true, true, 'dashed', -1, true, false, 'block-view'))
  expect((await $.command.run(run('statusline:view', 'line-view'))).text).toBe('The usage bars are now drawn as line-view.')
  expect(sets).toEqual(['statuslineView=block-view', 'statuslineView=line-view'])
  expect((await $.command.run(run('statusline:view', 'grid'))).text).toBe('Usage: /daiver-prompt-view:statusline:view [line-view|block-view]')
})

test('a statuslineView value reaches the config file', { options: { statuslineView: 'block-view' } }, async ($, on) => {
  const { config } = world(on)

  await $.session.start(start)

  expect(config()).toContain('\nview=block-view\n')
})

test('the padding Claude Code draws with: statusLine.padding while it runs the mod\'s script, 0 with none', () => {
  expect(drawnPadding({ ...WIRED, padding: 3 })).toBe(3)
  expect(drawnPadding(WIRED)).toBe(0)
  expect(drawnPadding({ ...WIRED, padding: 1.5 })).toBe(0)
  expect(drawnPadding({ type: 'command', command: 'ccstatus', padding: 2 })).toBe(undefined)
  expect(drawnPadding(undefined)).toBe(undefined)
})

test("the config's padding is the one drawn: the option's while the mod's settings.read hook answers", { options: { statuslinePadding: 2 } }, async ($, on) => {
  const { config, settings } = world(on)
  settings.value = { statusLine: { ...WIRED, padding: 4 } }

  await $.session.start(start)

  // the hook put the option in the merged settings, and the frame is built for it
  expect(config()).toContain('\npadding=2\n')
})

const MEMORY = `${DIR}/automemory/s1`
const USER_SETTINGS = '/home/me/.claude/settings.json'
const LOCAL_SETTINGS = '/home/me/proj/.claude/settings.local.json'

test('auto memory: on by default, off when the merged settings turn it off', async ($, on) => {
  const { files, settings } = world(on)

  await $.session.start(start)
  expect(files.get(MEMORY)).toBe('on\n')

  settings.value = { autoMemoryEnabled: false }
  await $.session.start(start)
  expect(files.get(MEMORY)).toBe('off\n')
})

test('auto memory with the settings read refused: from the settings files, the local one winning', async ($, on) => {
  const { files } = world(on, { settingsDenied: true })
  files.set(USER_SETTINGS, '{"autoMemoryEnabled":true}')
  files.set(LOCAL_SETTINGS, '{"autoMemoryEnabled":false}')

  await $.session.start(start)

  expect(files.get(MEMORY)).toBe('off\n')
})

test('auto memory with the settings read refused and no file to read: unknown, not on', async ($, on) => {
  const { files } = world(on, { settingsDenied: true })
  for (const path of [USER_SETTINGS, '/home/me/proj/.claude/settings.json', LOCAL_SETTINGS]) files.set(path, 'not json')

  await $.session.start(start)

  expect(files.get(MEMORY)).toBe('unknown\n')
})

test("an option another session saved reaches the shared config file, not this session's old value", async ($, on) => {
  const { saved, config } = world(on, { clock: false })
  const clock = mock.clock(on)

  await $.session.start(start)
  expect(config()).toBe(conf(true, false, 'matrix'))

  saved.borders = false
  saved.borderStyle = 'line'
  await clock.advance(5000)
  expect(config()).toBe(conf(true, false, 'matrix', 'default', false, false, true, true, 'line'))
})

test('the history pane stays the session own when another session saves it', async ($, on) => {
  const { saved, config, panes } = world(on, { clock: false })
  const clock = mock.clock(on)

  await $.session.start(start)
  saved.history = true
  await clock.advance(5000)
  expect(config()).toBe(conf(true, false, 'matrix'))
  expect(panes.open).toEqual([])
})
