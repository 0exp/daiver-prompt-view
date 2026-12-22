import { expect, mock, test } from 'claude-code/testing'
import { frameCells, SPRITE_COLUMNS, SPRITE_ROWS } from '../hooks/features/sprite'
import { conf, run, start, world } from './world'

const BAND = {
  plugin: 'daiver-prompt-view',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 115, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

// a Raster's cells as [glyph, foreground, background] triplets
function decode(cells: string) {
  const bytes: number[] = []
  for (let i = 0; i < cells.length; i += 4) {
    const n = [0, 1, 2, 3].reduce((acc, k) => (acc << 6) | Math.max(0, ALPHABET.indexOf(cells[i + k]!)), 0)
    bytes.push((n >> 16) & 255)
    if (cells[i + 2] !== '=') bytes.push((n >> 8) & 255)
    if (cells[i + 3] !== '=') bytes.push(n & 255)
  }
  const words: number[] = []
  for (let i = 0; i < bytes.length; i += 4) words.push((bytes[i]! | (bytes[i + 1]! << 8) | (bytes[i + 2]! << 16) | (bytes[i + 3]! << 24)) >>> 0)
  return words
}

// a Raster's glyphs, a line a row
function glyphs(cells: string) {
  const words = decode(cells)
  return Array.from({ length: SPRITE_ROWS }, (_, row) =>
    Array.from({ length: SPRITE_COLUMNS }, (_, col) => String.fromCodePoint(words[(row * SPRITE_COLUMNS + col) * 3]!)).join('').trimEnd())
}

test('style sets the option, shows it with no argument, and the status line leaves Clawd out for the sprite', async ($, on) => {
  const { sets, config } = world(on)

  await $.session.start(start)

  expect((await $.command.run(run('clodik:style'))).text).toBe("Clawd's style: text (one of text, sprite)")
  expect((await $.command.run(run('clodik:style', 'sprite'))).text).toBe('Clawd is now a sprite above the prompt.')
  expect(config()).toBe(conf(false, false, 'matrix'))
  expect((await $.command.run(run('clodik:style', 'text'))).text).toBe('Clawd is now drawn in the status line.')
  expect(config()).toBe(conf(true, false, 'matrix'))
  expect(sets).toEqual(['clodikStyle=sprite', 'clodikStyle=text'])
  expect((await $.command.run(run('clodik:style', 'gif'))).text).toBe('Usage: /daiver-prompt-view:clodik:style [text|sprite]')
})

test('at rest the sprite is Clawd as the status line draws him, in the theme colors', async () => {
  expect(glyphs(frameCells(undefined))).toEqual(['', '  ▐▛███▜▌', ' ▝▜█████▛▘', '   ▘▘ ▝▝'])

  const words = decode(frameCells(undefined))
  // his head's middle cell: Clawd orange on the terminal's own background
  expect(words.slice((SPRITE_COLUMNS + 4) * 3, (SPRITE_COLUMNS + 4) * 3 + 3)).toEqual(['█'.codePointAt(0), 0xd77757, 0x01000000])
})

test('the band draws no sprite with the text style', async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)

  expect(await ui.find({ type: 'Raster' })).toBeUndefined()
  expect((await ui.find({ key: 'borders' }))?.props.label).toBe('▣ borders: on')
  await ui.unmount()
})

test('with the sprite style Clawd stands at the band row right end, beside the buttons', { options: { clodikStyle: 'sprite' } }, async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)
  const raster = await ui.find({ type: 'Raster' })

  expect(raster?.props.key).toBe('clawd')
  expect(raster?.props.columns).toBe(SPRITE_COLUMNS)
  expect(raster?.props.rows).toBe(SPRITE_ROWS)
  expect(glyphs(String(raster?.props.cells))[1]).toBe('  ▐▛███▜▌')
  expect((await ui.find({ key: 'borders' }))?.props.label).toBe('▣ borders: on')
  await ui.unmount()
})

test('the sprite stays in the band with the buttons hidden', { options: { clodikStyle: 'sprite', buttons: false } }, async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount(BAND)

  expect((await ui.find({ type: 'Raster' }))?.props.key).toBe('clawd')
  expect(await ui.find({ key: 'borders' })).toBeUndefined()
  await ui.unmount()
})

test('animating, the timer repaints the sprite in place ten times a second', { options: { clodikStyle: 'sprite', clodikAnimate: true, clodikAnimation: 'jump' } }, async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const blits: string[] = []
  on('ui.blit', ($, e) => {
    if ('cells' in e) blits.push(`${e.requestId}:${e.key}:${glyphs(e.cells)[1]}`)
    return { value: {} }
  })

  await $.session.start(start)
  const ui = await $.ui.mount(BAND)
  await clock.advance(300)

  // jump: drawn at rest, then a squash, up a pixel, up two
  expect(blits).toEqual(['band:clawd:  ▄▄▄▄▄▄▄', 'band:clawd: ▗▟▙███▟▙▖', 'band:clawd: ▝▜█████▛▘'])
  await ui.unmount()
})

test('idle and not set to animate always, the sprite holds still', { options: { clodikStyle: 'sprite' } }, async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const blits: string[] = []
  on('ui.blit', ($, e) => {
    blits.push(e.key)
    return { value: {} }
  })

  await $.session.start(start)
  const ui = await $.ui.mount(BAND)
  await clock.advance(1000)

  expect(blits).toEqual([])
  await ui.unmount()
})

const turn = (fields: Record<string, unknown> = {}) =>
  ({ answer: 'Done.', durationMs: 1200, isAborted: false, turnId: 't1', reason: 'answer', ...fields }) as const

test('an interrupted turn puts Clawd back at rest at once, not at the frame he was in', { options: { clodikStyle: 'sprite', clodikAnimation: 'jump' } }, async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const blits: string[] = []
  on('ui.blit', ($, e) => {
    if ('cells' in e) blits.push(glyphs(e.cells)[1]!)
    return { value: {} }
  })
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start(start)
  const ui = await $.ui.mount(BAND)
  await $.turn.start({ text: 'go', turnId: 't1' })
  await clock.advance(200)
  // mid-jump: a squash, then up a pixel
  expect(blits).toEqual(['  ▄▄▄▄▄▄▄', ' ▗▟▙███▟▙▖'])

  await $.turn.complete(turn({ reason: 'aborted', isAborted: true }))
  expect(blits.at(-1)).toBe('  ▐▛███▜▌')
  await clock.advance(1000)
  expect(blits.length).toBe(3)

  // the next turn plays the jump from its start
  await $.turn.start({ text: 'again', turnId: 't2' })
  await clock.advance(100)
  expect(blits.at(-1)).toBe('  ▄▄▄▄▄▄▄')
  await ui.unmount()
})

test('a refused repaint at rest is tried again at the next tick, so he never stays mid-animation', { options: { clodikStyle: 'sprite', clodikAnimation: 'jump' } }, async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const blits: string[] = []
  let refuse = false
  on('ui.blit', ($, e) => {
    if (refuse) {
      refuse = false
      return { value: { deny: 'the row is being drawn again' } }
    }
    if ('cells' in e) blits.push(glyphs(e.cells)[1]!)
    return { value: {} }
  })
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start(start)
  const ui = await $.ui.mount(BAND)
  await $.turn.start({ text: 'go', turnId: 't1' })
  await clock.advance(200)
  refuse = true
  await $.turn.complete(turn({ reason: 'aborted', isAborted: true }))
  expect(blits.at(-1)).toBe(' ▗▟▙███▟▙▖')

  await clock.advance(100)
  expect(blits.at(-1)).toBe('  ▐▛███▜▌')
  await ui.unmount()
})

test("the doctor tells what the sprite's timer and repaints came to", { options: { clodikStyle: 'sprite', clodikAnimate: true, clodikAnimation: 'jump' } }, async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  let refuse = true
  on('ui.blit', () => {
    if (refuse) {
      refuse = false
      return { value: { deny: 'not mounted' } }
    }
    return { value: {} }
  })

  await $.session.start(start)
  const ui = await $.ui.mount(BAND)
  await clock.advance(300)

  const line = (await $.command.run(run('mod:doctor'))).text!.split('\n').find(row => row.startsWith('sprite:'))
  expect(line).toBe('sprite: moving, last tick 0 ms ago, 3 ticks, timer restarted 0; repaints sent 3, taken 2, refused 1 (last: not mounted), failed 0, waiting 0')
  await ui.unmount()
})

test('Clawd waves while the session waits for the person, and rests once it does not', { options: { clodikStyle: 'sprite', clodikAnimation: 'jump' } }, async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const blits: string[] = []
  on('ui.blit', ($, e) => {
    if ('cells' in e) blits.push(e.cells)
    return { value: {} }
  })

  await $.session.start(start)
  const ui = await $.ui.mount(BAND)
  const rest = frameCells(undefined)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await clock.advance(300)
  expect(blits.length).toBe(3)
  expect(blits).not.toContain(rest)
  const waved = blits.at(-1)

  await $.session.state({ status: 'idle' })
  await clock.advance(100)
  expect(blits.at(-1)).toBe(rest)
  expect(waved).not.toBe(rest)
  await clock.advance(500)
  expect(blits.length).toBe(4)
  await ui.unmount()
})
