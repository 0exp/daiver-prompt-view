import { expect, mock, test } from 'claude-code/testing'
import { start, world } from './world'

// the line as agent-count's default colors drew it, byte for byte
const IDLE =
  '\x1b[38;2;128;128;128m⚙ \x1b[1mmain\x1b[22m:\x1b[38;2;255;255;255midle\x1b[38;2;128;128;128m │ \x1b[1magents\x1b[22m:0 ' +
  '(\x1b[38;2;135;206;250m\x1b[1msub\x1b[22m\x1b[38;2;128;128;128m:0 \x1b[38;2;175;238;238m\x1b[1msh\x1b[22m\x1b[38;2;128;128;128m:0 ' +
  '\x1b[38;2;255;160;160m\x1b[1mmon\x1b[22m\x1b[38;2;128;128;128m:0) -> ' +
  '\x1b[1mpending\x1b[22m:0 \x1b[1mrunning\x1b[22m:0 \x1b[1mwaiting\x1b[22m:0 \x1b[1midle\x1b[22m:0\x1b[0m\n'

test('the agents line is written for the session in the default colors', async ($, on) => {
  const { agents } = world(on)

  await $.session.start(start)

  expect(agents()).toBe(IDLE)
})

test('the idle line is kept for a session with no agents file yet', async ($, on) => {
  const { files } = world(on)

  await $.session.start(start)

  expect(files.get('/home/me/.claude/daiver-prompt-view/agents.idle')).toBe(IDLE)
})

test('a theme change draws the agents line again', async ($, on) => {
  const { agents, files } = world(on)

  await $.session.start(start)
  files.delete('/home/me/.claude/daiver-prompt-view/agents/s1')
  await $.command.run({ command: 'daiver-prompt-view:view:theme', args: 'default', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 120 } })

  expect(agents()).toBe(IDLE)
})

test('a session going on under a new id, with no new start, gets its agents line there', async ($, on) => {
  const { files, session } = world(on, { clock: false })
  const clock = mock.clock(on)

  await $.session.start(start)
  session.id = 's2'
  await clock.advance(1000)

  expect(files.get('/home/me/.claude/daiver-prompt-view/agents/s2')).toBe(IDLE)
})

test("a subagent's line shows its current work, its last tool call, after its task", async ($, on) => {
  const { agents, live } = world(on)
  on('tool.call', () => ({ deny: 'not run in a test' }))

  await $.session.start(start)
  live.push({ id: 'a1', type: 'Explore', description: 'Find the lock usages', status: 'running' })
  await $.tool.call({ tool: 'Bash', command: 'git status\ngit log', agentId: 'a1' })

  const plain = agents()!.replace(/\x1b\[[0-9;]*m/g, '')
  expect(plain.split('\n')[1]).toBe('-> (-:-:none) Explore (time:0s) [Find the lock usages] (Bash(git status))')
})

test("a subagent's current work is cut to the agentActivityLength option", { options: { agentActivityLength: 12 } }, async ($, on) => {
  const { agents, live } = world(on)
  on('tool.call', () => ({ deny: 'not run in a test' }))

  await $.session.start(start)
  live.push({ id: 'a1', type: 'Explore', description: 'Find the lock usages', status: 'running' })
  await $.tool.call({ tool: 'Bash', command: 'git status', agentId: 'a1' })

  const plain = agents()!.replace(/\x1b\[[0-9;]*m/g, '')
  expect(plain.split('\n')[1]).toBe('-> (-:-:none) Explore (time:0s) [Find the lock usages] (Bash(git st…)')
})

test("agentActivityLength 0 leaves a subagent's current work out", { options: { agentActivityLength: 0 } }, async ($, on) => {
  const { agents, live } = world(on)
  on('tool.call', () => ({ deny: 'not run in a test' }))

  await $.session.start(start)
  live.push({ id: 'a1', type: 'Explore', description: 'Find the lock usages', status: 'running' })
  await $.tool.call({ tool: 'Bash', command: 'git status', agentId: 'a1' })

  const plain = agents()!.replace(/\x1b\[[0-9;]*m/g, '')
  expect(plain.split('\n')[1]).toBe('-> (-:-:none) Explore (time:0s) [Find the lock usages]')
})

test("a subagent's line shows its model, effort and output style after the arrow", async ($, on) => {
  const { agents, live } = world(on)

  await $.session.start(start)
  live.push({ id: 'a1', type: 'Explore', description: 'Find the lock usages', status: 'running', model: 'claude-haiku-4-5-20251001', effort: 'low' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/x', agentId: 'a1' }).catch(() => undefined)

  const plain = agents()!.replace(/\x1b\[[0-9;]*m/g, '')
  expect(plain.split('\n')[1].startsWith('-> (haiku-4.5:low:none) Explore (time:')).toBe(true)
})

test("a subagent with no effort of its own shows the one its last request carried", async ($, on) => {
  const { agents, live } = world(on)

  await $.session.start(start)
  live.push({ id: 'a1', type: 'general-purpose', description: 'Look', status: 'running', model: 'claude-opus-5-5', lastRequest: { at: 0, model: 'claude-opus-5-5', effort: 'high' } } as never)
  await $.tool.call({ tool: 'Read', file_path: '/x', agentId: 'a1' }).catch(() => undefined)

  const plain = agents()!.replace(/\x1b\[[0-9;]*m/g, '')
  expect(plain.split('\n')[1].startsWith('-> (opus-5.5:high:none) general-purpose (time:')).toBe(true)
})

test('the line says when the session waits for the person and on what, a dialog of their own aside', async ($, on) => {
  const { agents } = world(on)
  const plain = () => agents()!.replace(/\x1b\[[0-9;]*m/g, '').split(' │ ')[0]

  await $.session.start(start)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(plain()).toBe('⚙ main:waiting for you:permission prompt')
  await $.session.state({ status: 'waiting', waitingFor: 'dialog open' })
  expect(plain()).toBe('⚙ main:idle')
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
  expect(plain()).toBe('⚙ main:waiting for you:input needed')
  await $.session.state({ status: 'idle' })
  expect(agents()).toBe(IDLE)
})
