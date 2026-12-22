import { expect, test } from 'claude-code/testing'
import { start, typed, world } from './world'

test('the typeahead offers each command its values', async ($, on) => {
  world(on)

  await $.session.start(start)

  const rows = async (text: string) => (await $.prompt.autocomplete(typed(text))).suggestions

  expect(await rows('/daiver-prompt-view:view:t')).toEqual([
    { text: '/daiver-prompt-view:view:theme default', description: 'current' },
    { text: '/daiver-prompt-view:view:theme matrix', description: '' },
    { text: '/daiver-prompt-view:view:theme cyberpunk', description: '' },
    { text: '/daiver-prompt-view:view:theme pink', description: '' },
    { text: '/daiver-prompt-view:view:theme 2077', description: '' },
  ])
  expect(await rows('/daiver-prompt-view:view:theme d')).toEqual([{ text: 'default', description: 'current' }])
  expect(await rows('/daiver-prompt-view:view:theme m')).toEqual([{ text: 'matrix', description: '' }])
  expect(await rows('/daiver-prompt-view:view:theme c')).toEqual([{ text: 'cyberpunk', description: '' }])
  expect(await rows('/daiver-prompt-view:view:theme p')).toEqual([{ text: 'pink', description: '' }])
  expect(await rows('/daiver-prompt-view:view:theme 2')).toEqual([{ text: '2077', description: '' }])
  expect(await rows('/daiver-prompt-view:clodik:animate o')).toEqual([
    { text: 'on', description: '' },
    { text: 'off', description: 'current' },
  ])
  expect((await rows('/daiver-prompt-view:clodik:animation ')).length).toBe(0)
  expect((await rows('/daiver-prompt-view:clodik:animation s')).map(row => row.text)).toEqual(['spin', 'sway', 'stretch', 'shiver'])
  expect((await rows('/daiver-prompt-view:clodik:a')).length).toBe(2 + 13)
  expect(await rows('/daiver-prompt-view:clodik:animation spin')).toEqual([])
  expect(await rows('/daiver-prompt-view:clodik:s')).toEqual([
    { text: '/daiver-prompt-view:clodik:style text', description: 'current' },
    { text: '/daiver-prompt-view:clodik:style sprite', description: '' },
  ])
  expect(await rows('/daiver-prompt-view:clodik:style s')).toEqual([{ text: 'sprite', description: '' }])
  expect(await rows('/daiver-prompt-view:chat:s')).toEqual([
    { text: '/daiver-prompt-view:chat:show-borders on', description: 'current' },
    { text: '/daiver-prompt-view:chat:show-borders off', description: '' },
    { text: '/daiver-prompt-view:chat:show-chat-borders on', description: 'current' },
    { text: '/daiver-prompt-view:chat:show-chat-borders off', description: '' },
    { text: '/daiver-prompt-view:chat:show-statusline-borders on', description: 'current' },
    { text: '/daiver-prompt-view:chat:show-statusline-borders off', description: '' },
    { text: '/daiver-prompt-view:chat:show-buttons on', description: 'current' },
    { text: '/daiver-prompt-view:chat:show-buttons off', description: '' },
    { text: '/daiver-prompt-view:chat:show-theme-buttons on', description: '' },
    { text: '/daiver-prompt-view:chat:show-theme-buttons off', description: 'current' },
  ])
  expect(await rows('/daiver-prompt-view:chat:show-theme-buttons o')).toEqual([{ text: 'on', description: '' }, { text: 'off', description: 'current' }])
  expect(await rows('/daiver-prompt-view:chat:show-buttons of')).toEqual([{ text: 'off', description: '' }])
  expect(await rows('/daiver-prompt-view:chat:b')).toEqual([
    { text: '/daiver-prompt-view:chat:border-style dashed', description: 'current' },
    { text: '/daiver-prompt-view:chat:border-style line', description: '' },
  ])
  expect(await rows('/daiver-prompt-view:chat:border-style l')).toEqual([{ text: 'line', description: '' }])
  expect(await rows('/daiver-prompt-view:chat:show-chat-borders of')).toEqual([{ text: 'off', description: '' }])
  expect(await rows('/daiver-prompt-view:chat:show-statusline-borders of')).toEqual([{ text: 'off', description: '' }])
  expect(await rows('/daiver-prompt-view:history:s')).toEqual([
    { text: '/daiver-prompt-view:history:show on', description: '' },
    { text: '/daiver-prompt-view:history:show off', description: 'current' },
  ])
  expect(await rows('/daiver-prompt-view:history:m')).toEqual([
    { text: '/daiver-prompt-view:history:mode fullstory', description: 'current' },
    { text: '/daiver-prompt-view:history:mode questions', description: '' },
    { text: '/daiver-prompt-view:history:mode answers', description: '' },
  ])
  expect(await rows('/daiver-prompt-view:history:v')).toEqual([
    { text: '/daiver-prompt-view:history:view side', description: 'current' },
    { text: '/daiver-prompt-view:history:view full', description: '' },
  ])
  expect(await rows('/daiver-prompt-view:history:view f')).toEqual([{ text: 'full', description: '' }])
  expect(await rows('/daiver-prompt-view:history:mode a')).toEqual([{ text: 'answers', description: '' }])
  expect(await rows('/daiver-prompt-view:toasts:s')).toEqual([
    { text: '/daiver-prompt-view:toasts:show on', description: '' },
    { text: '/daiver-prompt-view:toasts:show off', description: 'current' },
  ])
  expect(await rows('/daiver-prompt-view:statusline:s')).toEqual([
    { text: '/daiver-prompt-view:statusline:show-usage on', description: 'current' },
    { text: '/daiver-prompt-view:statusline:show-usage off', description: '' },
    { text: '/daiver-prompt-view:statusline:show-week-reset on', description: '' },
    { text: '/daiver-prompt-view:statusline:show-week-reset off', description: 'current' },
    { text: '/daiver-prompt-view:statusline:show-cache on', description: 'current' },
    { text: '/daiver-prompt-view:statusline:show-cache off', description: '' },
  ])
  expect(await rows('/daiver-prompt-view:statusline:show-usage of')).toEqual([{ text: 'off', description: '' }])
  expect(await rows('/daiver-prompt-view:statusline:show-week-reset o')).toEqual([
    { text: 'on', description: '' },
    { text: 'off', description: 'current' },
  ])
  expect(await rows('/daiver-prompt-view:statusline:p')).toEqual([
    { text: '/daiver-prompt-view:statusline:panel on', description: '' },
    { text: '/daiver-prompt-view:statusline:panel off', description: 'current' },
  ])
  expect(await rows('/daiver-prompt-view:statusline:panel o')).toEqual([
    { text: 'on', description: '' },
    { text: 'off', description: 'current' },
  ])
  expect(await rows('/daiver-prompt-view:statusline:v')).toEqual([
    { text: '/daiver-prompt-view:statusline:view line-view', description: 'current' },
    { text: '/daiver-prompt-view:statusline:view block-view', description: '' },
  ])
  expect(await rows('/daiver-prompt-view:statusline:view b')).toEqual([{ text: 'block-view', description: '' }])
  expect(await rows('/daiver')).toEqual([])
  expect(await rows('hello /daiver-prompt-view:view:theme')).toEqual([])
})
