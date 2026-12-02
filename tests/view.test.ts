import { expect, test } from 'claude-code/testing'
import { THEME_NAMES } from '../hooks/shared/themes'
import { conf, DIR, run, start, world } from './world'

test('theme sets the option for the whole status line, shows it with no argument', async ($, on) => {
  const { sets, config } = world(on)

  await $.session.start(start)

  expect((await $.command.run(run('view:theme'))).text).toBe('Status line theme: default (one of default, matrix, cyberpunk, pink, 2077)')
  expect((await $.command.run(run('view:theme', 'default'))).text).toBe('The status line now uses the default theme.')
  expect(sets).toEqual(['theme=default'])
  expect(config()).toBe(conf(true, false, 'matrix'))
  expect((await $.command.run(run('view:theme', 'matrix'))).text).toBe('The status line now uses the matrix theme.')
  expect(sets).toEqual(['theme=default', 'theme=matrix'])
  expect(config()).toBe(conf(true, false, 'matrix', 'matrix'))
  expect((await $.command.run(run('view:theme', 'neon'))).text).toBe('Usage: /daiver-prompt-view:view:theme [default|matrix|cyberpunk|pink|2077]')
})

test('the 2077 theme comes last among the themes and is written to the status line as the others', async ($, on) => {
  const { files } = world(on)
  await $.session.start(start)

  expect(THEME_NAMES.at(-1)).toBe('2077')
  expect((await $.command.run(run('view:theme', '2077'))).text).toBe('The status line now uses the 2077 theme.')
  expect(files.get(`${DIR}/theme.sh`)).toContain("# daiver-prompt-view theme: 2077\nc_gray='38;2;140;130;80'")
})
