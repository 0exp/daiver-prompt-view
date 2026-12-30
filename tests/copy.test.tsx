import { expect, mock, test } from 'claude-code/testing'
import { COPIED_GLYPH, COPIED_MS, COPY_GLYPH, COPY_RIGHT, commandsOf, isCornerApart, toolText } from '../hooks/features/copy'
import { csvOf, gitlabMessage, jiraMessage, jiraOf, tsvOf } from '../hooks/features/formats'
import { partsOf } from '../hooks/features/table'
import { start, world } from './world'

const FULLSCREEN = { columns: 100, rows: 40, isFullscreen: true }

const PROMPT = {
  plugin: 'daiver-prompt-view',
  component: 'UserMessage',
  requestId: 'm1',
  props: { text: 'hello **there**', origin: { kind: 'composer' }, isExpanded: false },
} as const

const REPLY = {
  plugin: 'daiver-prompt-view',
  component: 'AssistantMessage',
  requestId: 'a1',
  props: { text: 'Done.\n\n| a | b |\n| - | - |\n| 1 | 2 |', isFirstOfReply: true },
} as const

const TOOL = {
  plugin: 'daiver-prompt-view',
  component: 'ToolUse',
  requestId: 't1',
  props: {
    tool_use_id: 't1',
    tool: 'Bash',
    input: { command: 'ls -la' },
    isRunning: false,
    isErrored: false,
    isInterrupted: false,
    output: { stdout: 'a.ts\nb.ts\n', stderr: '' },
    onScreen: { from: 0, to: 5, of: 6 },
  },
} as const

const COMMAND = {
  plugin: 'daiver-prompt-view',
  component: 'CommandOutput',
  requestId: 'c1',
  props: { command: 'cost', args: '', text: 'Total cost: $0.42', isErrored: false },
} as const

test("a tool call's and a command's box copy too: the call with its result, the command's output", async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const copied: string[] = []
  on('ui.copy', ($, e) => {
    copied.push(e.text)
    return { value: { isCopied: true } }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  for (const [row, text] of [
    [TOOL, '$ ls -la\n\na.ts\nb.ts'],
    [COMMAND, 'Total cost: $0.42'],
  ] as const) {
    const ui = await $.ui.mount({ ...row, surface: 'terminal', viewport: FULLSCREEN })
    expect((await ui.find({ type: 'Button', key: 'copy' }))?.props.label).toBe(COPY_GLYPH)
    expect((await ui.find({ type: 'Box' }))?.children.at(-1)).toMatchObject({ props: { position: 'absolute', top: 0, right: COPY_RIGHT } })
    await ui.press({ key: 'copy' })
    expect(copied.at(-1)).toBe(text)
    await clock.advance(COPIED_MS)
    await ui.unmount()
  }
})

test("a tool call's text: the call, then its result once it ended", () => {
  expect(toolText('Bash', { command: 'git status\ngit log' }, undefined)).toBe('$ git status\ngit log')
  expect(toolText('Bash', { command: 'x' }, { stdout: 'out', stderr: 'err' })).toBe('$ x\n\nout\nerr')
  expect(toolText('Read', { file_path: '/a/b.ts' }, 'line 1\n')).toBe('Read(/a/b.ts)\n\nline 1')
  expect(toolText('TodoWrite', {}, { ok: true })).toBe('TodoWrite\n\n{\n  "ok": true\n}')
})

test("a framed message's corner copies its text, with a ✓ for a moment", async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const copied: string[] = []
  on('ui.copy', ($, e) => {
    copied.push(e.text)
    return { value: { isCopied: true } }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  for (const [row, label] of [[PROMPT, ''], [REPLY, ' plain']] as const) {
    const ui = await $.ui.mount({ ...row, surface: 'terminal', viewport: FULLSCREEN })
    const button = await ui.find({ type: 'Button', key: 'copy' })
    expect(button?.props).toMatchObject({ label: `${COPY_GLYPH}${label}`, plain: true, dimColor: true })
    // at the frame's top right, a column in from the border
    expect((await ui.find({ type: 'Box' }))?.children.at(-1)).toMatchObject({ props: { position: 'absolute', top: 0, right: COPY_RIGHT } })

    await ui.press({ key: 'copy' })
    expect(copied.at(-1)).toBe(row.props.text)
    // the state the test world holds draws nothing again by itself: draw it as the write would
    await ui.redraw()
    expect((await ui.find({ type: 'Button', key: 'copy' }))?.props.label).toBe(`${COPIED_GLYPH}${label}`)
    await clock.advance(COPIED_MS)
    await ui.redraw()
    expect((await ui.find({ type: 'Button', key: 'copy' }))?.props.label).toBe(`${COPY_GLYPH}${label}`)
    await ui.unmount()
  }
})

test('no copy button off the fullscreen terminal', async ($, on) => {
  world(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  const views = [
    { surface: 'terminal', viewport: { ...FULLSCREEN, isFullscreen: false } },
    { surface: 'terminal', viewport: undefined },
    ...(['desktop', 'vscode', 'mobile'] as const).map(surface => ({ surface, viewport: FULLSCREEN })),
  ] as const
  for (const view of views) {
    const ui = await $.ui.mount({ ...PROMPT, ...view })
    expect(await ui.find({ type: 'Button', key: 'copy' })).toBeUndefined()
    await ui.unmount()
  }
})

test('no copy button with the frames off', { options: { borders: false } }, async ($, on) => {
  world(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  for (const row of [PROMPT, REPLY, TOOL, COMMAND] as const) {
    const ui = await $.ui.mount({ ...row, surface: 'terminal', viewport: FULLSCREEN })
    expect(await ui.find({ type: 'Button', key: 'copy' })).toBeUndefined()
    await ui.unmount()
  }
})

const CODE = [
  'Run this:',
  '',
  '```sh',
  'npm install',
  'npm test',
  '```',
  '',
  'Then:',
  '',
  '~~~ts',
  'const a = 1',
  '~~~',
].join('\n')

test("a reply's code fence has a copy button of its own, copying its lines alone", async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const copied: string[] = []
  const engine: string[] = []
  on('ui.copy', ($, e) => {
    copied.push(e.text)
    return { value: { isCopied: true } }
  })
  on('ui.render', ($, e) => {
    engine.push(e.component)
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  const ui = await $.ui.mount({ ...REPLY, props: { text: CODE, isFirstOfReply: true }, surface: 'terminal', viewport: FULLSCREEN })
  // drawn by the mod: the fences as the engine's markdown, a button beside each, not over it
  expect(engine).toEqual([])
  for (const key of ['code0', 'code1']) {
    const button = await ui.find({ type: 'Button', key })
    expect(button?.props).toMatchObject({ label: COPY_GLYPH, plain: true, dimColor: true })
  }
  expect((await ui.find({ type: 'Markdown', text: '```sh\nnpm install\nnpm test\n```' }))).toBeDefined()
  // the button's column at the block's left, the code at its right
  const nodes = (n: unknown, found: { type: string; props: Record<string, unknown>; children?: unknown[] }[] = []) => {
    if (typeof n !== 'object' || n === null) return found
    const node = n as { type: string; props: Record<string, unknown>; children?: unknown[] }
    found.push(node)
    for (const child of node.children ?? []) nodes(child, found)
    return found
  }
  const row = nodes(await ui.drawn()).filter(n => n.type === 'Box' && n.props.flexDirection === 'row'
    && nodes(n).some(m => m.type === 'Button' && m.props.key === 'code0') && nodes(n).some(m => m.type === 'Markdown')).at(-1)!
  const [first, second] = row.children as unknown[]
  expect(nodes(first).some(m => m.type === 'Button' && m.props.key === 'code0')).toBe(true)
  expect((first as { props: Record<string, unknown> }).props.marginRight).toBe(1)
  expect(nodes(second).some(m => m.type === 'Markdown')).toBe(true)

  await ui.press({ key: 'code0' })
  expect(copied.at(-1)).toBe('npm install\nnpm test')
  await ui.redraw()
  expect((await ui.find({ type: 'Button', key: 'code0' }))?.props.label).toBe(COPIED_GLYPH)
  expect((await ui.find({ type: 'Button', key: 'code1' }))?.props.label).toBe(COPY_GLYPH)
  await clock.advance(COPIED_MS)

  await ui.press({ key: 'code1' })
  expect(copied.at(-1)).toBe('const a = 1')
  // the frame's corner still copies the whole block
  await ui.press({ key: 'copy' })
  expect(copied.at(-1)).toBe(CODE)
  await clock.advance(COPIED_MS)
  await ui.unmount()
})

test("off the fullscreen terminal a reply's code fences are left to the engine, with no buttons", async ($, on) => {
  world(on)
  const engine: string[] = []
  on('ui.render', ($, e) => {
    engine.push(e.surface)
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  for (const view of [
    { surface: 'terminal', viewport: { ...FULLSCREEN, isFullscreen: false } },
    { surface: 'desktop', viewport: FULLSCREEN },
  ] as const) {
    const ui = await $.ui.mount({ ...REPLY, props: { text: CODE, isFirstOfReply: true }, ...view })
    expect(await ui.find({ type: 'Button', key: 'code0' })).toBeUndefined()
    expect(engine.at(-1)).toBe(view.surface)
    await ui.unmount()
  }
})

test('an empty code fence gets no button', async ($, on) => {
  world(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  const ui = await $.ui.mount({ ...REPLY, props: { text: 'Look:\n\n```\n\n```', isFirstOfReply: true }, surface: 'terminal', viewport: FULLSCREEN })
  expect(await ui.find({ type: 'Button', key: 'code0' })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: 'engine' }))).toBeDefined()
  await ui.unmount()
})

test("a shell session's fence copies its commands alone: no prompts, no output", () => {
  const session = ['$ npm install', 'added 12 packages', '', '% git log \\', '  --oneline -3', 'abc123 fix', '$ npm test'].join('\n')
  expect(commandsOf('console', session)).toBe('npm install\ngit log \\\n  --oneline -3\nnpm test')
  for (const lang of ['sh', 'bash', 'zsh', 'shell', 'shell-session']) expect(commandsOf(lang, '$ ls\na.ts')).toBe('ls')
  // untagged: a session when its first line is a command
  expect(commandsOf('', '$ ls -la\ntotal 0')).toBe('ls -la')
  expect(commandsOf('', 'total 0\n$ ls')).toBe('total 0\n$ ls')
  // a shell's fence with no prompts is a script: as written
  expect(commandsOf('bash', 'npm install\nnpm test')).toBe('npm install\nnpm test')
  // another language keeps its $ lines
  expect(commandsOf('php', '$ a = 1;')).toBe('$ a = 1;')
  expect(commandsOf('sh', 'echo $ HOME')).toBe('echo $ HOME')
})

test("a shell session's button copies its commands", async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const copied: string[] = []
  on('ui.copy', ($, e) => {
    copied.push(e.text)
    return { value: { isCopied: true } }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  const text = 'Try:\n\n```console\n$ npm test\n109 pass\n```'
  const ui = await $.ui.mount({ ...REPLY, props: { text, isFirstOfReply: true }, surface: 'terminal', viewport: FULLSCREEN })
  await ui.press({ key: 'code0' })
  expect(copied.at(-1)).toBe('npm test')
  await clock.advance(COPIED_MS)
  await ui.unmount()
})

const TABLES = [
  'Two tables:',
  '',
  '| Key | Notes |',
  '| :-- | --: |',
  `| **a** \\| b | ${'a long note '.repeat(20).trim()} |`,
  '| `c` | |',
  '',
  '```sh',
  'ls',
  '```',
  '',
  '  | x | y |',
  '  | - | - |',
  '  | 1 | 2 |',
  '',
  'Outro.',
].join('\n')

test("a reply's table has a copy button per format, copying the whole table", async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const copied: string[] = []
  on('ui.copy', ($, e) => {
    copied.push(e.text)
    return { value: { isCopied: true } }
  })

  await $.session.start(start)

  const ui = await $.ui.mount({ ...REPLY, props: { text: TABLES, isFirstOfReply: true }, surface: 'terminal', viewport: FULLSCREEN })
  const long = 'a long note '.repeat(20).trim()
  const texts = {
    // as written: the escaped pipe, the inline markdown, the long cell
    md: TABLES.split('\n').slice(2, 6).join('\n'),
    tsv: `Key\tNotes\na | b\t${long}\nc\t`,
    csv: `Key,Notes\na | b,${long}\nc,`,
    jira: `||Key||Notes||\n|*a* \\| b|${long}|\n|{{c}}| |`,
  }
  for (const [name, text] of Object.entries(texts)) {
    const key = `table0-${name}`
    expect((await ui.find({ type: 'Button', key }))?.props).toMatchObject({ label: `${COPY_GLYPH} ${name}`, plain: true, dimColor: true })
    await ui.press({ key })
    expect(copied.at(-1)).toBe(text)
    await ui.redraw()
    expect((await ui.find({ type: 'Button', key }))?.props.label).toBe(`${COPIED_GLYPH} ${name}`)
    expect((await ui.find({ type: 'Button', key: `table1-${name}` }))?.props.label).toBe(`${COPY_GLYPH} ${name}`)
    await clock.advance(COPIED_MS)
  }

  // the second one's indent dropped; the fence between them keeps its own button
  await ui.press({ key: 'table1-md' })
  expect(copied.at(-1)).toBe('| x | y |\n| - | - |\n| 1 | 2 |')
  await ui.press({ key: 'code0' })
  expect(copied.at(-1)).toBe('ls')
  await clock.advance(COPIED_MS)
  await ui.unmount()
})

const tableOf = (...cells: string[]) => ({ header: ['h'], align: ['left' as const], rows: cells.map(cell => [cell]) })

test('TSV and CSV: the plain text of a cell, quoted where the format needs it', () => {
  const table = tableOf('say "hi", you', '"q" first', '[docs](https://x.io) <https://y.io>', '**b** *i* ~~s~~ `**kw** a_b`', '2*3*4 snake_case_x', 'one<br>two', '\\*literal\\*')
  expect(csvOf(table).split('\n')).toEqual(['h', '"say ""hi"", you"', '"""q"" first"', 'docs https://y.io', 'b i s **kw** a_b', '2*3*4 snake_case_x', 'one two', '*literal*'])
  expect(tsvOf(table).split('\n').slice(0, 3)).toEqual(['h', 'say "hi", you', '"""q"" first"'])
})

test("Jira: the inline markdown as Jira's own, its marks in a literal text escaped", () => {
  const table = tableOf('**b** *i* _j_ ~~s~~', '`GET /a/{id}`', '[docs](https://x.io/a|b)', '<https://y.io>', '{x} [y] a|b 2*3', 'snake_case', 'one<br>two', '**see `x`**', '**a** and **b**', '')
  expect(jiraOf(table).split('\n')).toEqual([
    '||h||',
    '|*b* _i_ _j_ -s-|',
    '|{{GET /a/\\{id\\}}}|',
    '|[docs|https://x.io/a%7Cb]|',
    '|[https://y.io]|',
    '|\\{x\\} \\[y\\] a\\|b 2\\*3|',
    '|snake_case|',
    '|one\\\\ two|',
    '|*see {{x}}*|',
    '|*a* and *b*|',
    '| |',
  ])
})

test("off the fullscreen terminal a table has no copy button", async ($, on) => {
  world(on)
  await $.session.start(start)

  const ui = await $.ui.mount({ ...REPLY, surface: 'terminal', viewport: { ...FULLSCREEN, isFullscreen: false } })
  expect(await ui.find({ type: 'Text', text: '┌' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'table0-md' })).toBeUndefined()
  await ui.unmount()
})

test("a reply's corner copies it as Jira's and GitLab's markup too, the prompt's does not", async ($, on) => {
  world(on, { clock: false })
  const clock = mock.clock(on)
  const copied: string[] = []
  on('ui.copy', ($, e) => {
    copied.push(e.text)
    return { value: { isCopied: true } }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  const ui = await $.ui.mount({ ...REPLY, surface: 'terminal', viewport: FULLSCREEN })
  expect((await ui.find({ type: 'Button', key: 'copy-jira' }))?.props).toMatchObject({ label: `${COPY_GLYPH} jira`, plain: true, dimColor: true })
  await ui.press({ key: 'copy-jira' })
  expect(copied).toEqual(['Done.\n\n||a||b||\n|1|2|'])
  await ui.redraw()
  expect((await ui.find({ type: 'Button', key: 'copy-jira' }))?.props.label).toBe(`${COPIED_GLYPH} jira`)
  expect((await ui.find({ type: 'Button', key: 'copy' }))?.props.label).toBe(`${COPY_GLYPH} plain`)
  expect((await ui.find({ type: 'Button', key: 'copy-gitlab' }))?.props).toMatchObject({ label: `${COPY_GLYPH} gitlab`, plain: true, dimColor: true })
  await ui.press({ key: 'copy-gitlab' })
  expect(copied.at(-1)).toBe(gitlabMessage(REPLY.props.text))
  await ui.redraw()
  expect((await ui.find({ type: 'Button', key: 'copy-gitlab' }))?.props.label).toBe(`${COPIED_GLYPH} gitlab`)
  await clock.advance(COPIED_MS)
  await ui.unmount()

  const prompt = await $.ui.mount({ ...PROMPT, surface: 'terminal', viewport: FULLSCREEN })
  expect(await prompt.find({ type: 'Button', key: 'copy-jira' })).toBeUndefined()
  expect(await prompt.find({ type: 'Button', key: 'copy-gitlab' })).toBeUndefined()
  await prompt.unmount()
})

test("a reply's corner stands on a row of its own where the first line reaches it", async ($, on) => {
  world(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start(start)

  for (const [text, isFullscreen, paddingTop] of [['short', true, 0], ['long '.repeat(30), true, 1], ['long '.repeat(30), false, 0]] as const) {
    const ui = await $.ui.mount({ ...REPLY, props: { text, isFirstOfReply: true }, surface: 'terminal', viewport: { ...FULLSCREEN, isFullscreen } })
    expect((await ui.find({ type: 'Box' }))?.props.paddingTop).toBe(paddingTop)
    await ui.unmount()
  }

  expect(isCornerApart(partsOf('x'.repeat(66)), 100)).toBe(false)
  expect(isCornerApart(partsOf('x'.repeat(67)), 100)).toBe(true)
  // the first line alone counts
  expect(isCornerApart(partsOf(`short\n${'x'.repeat(200)}`), 100)).toBe(false)
  expect(isCornerApart(partsOf(`\`\`\`\n${'x'.repeat(65)}\n\`\`\``), 100)).toBe(true)
  expect(isCornerApart(partsOf('| a |\n| - |\n| 1 |'), 40)).toBe(true)
})

test("a whole message as Jira's markup", () => {
  const cases: [string, string][] = [
    ['## A **b** ##\ntext {x}', 'h2. A *b*\ntext \\{x\\}'],
    // nested and loose lists, an item's own second paragraph
    ['Intro:\n\n- a\n  - b\n    1. c\n- d\n\n- e\n\n  more\n\nafter', 'Intro:\n\n* a\n** b\n**# c\n* d\n* e\nmore\n\nafter'],
    ['1. a\n   - b\n2. c', '# a\n#* b\n# c'],
    ['- a\n1. b', '* a\n# b'],
    ['- [ ] a\n- [x] b', '* ☐ a\n* ☑ b'],
    // a list a fence cuts keeps its numbers
    ['1. a\n   ```ts\n   x = 1\n   ```\n2. b\n   - c\n3. d', '# a\n\n{code:javascript}\nx = 1\n{code}\n\n2. b\n* c\n\n3. d'],
    ['```\nplain **x**\n```', '{noformat}\nplain **x**\n{noformat}'],
    ['```mermaid\na\n```', '{noformat}\na\n{noformat}'],
    ['```java\n"{code}"\n```', '{noformat}\n"{code}"\n{noformat}'],
    ['> a **b**\n> - c\n\n---\nend', '{quote}\na *b*\n* c\n{quote}\n\n----\nend'],
    ['See [d](https://x.io) and `a_b`', 'See [d|https://x.io] and {{a_b}}'],
  ]
  for (const [markdown, jira] of cases) expect(jiraMessage(markdown)).toBe(jira)
})

test("a whole message as GitLab's markdown", () => {
  const cases: [string, string][] = [
    // a line break stays one; a blank line, a heading, a list and a rule need none
    ['a\nb\n\nc', 'a\\\nb\n\nc'],
    ['## A\ntext\n- x\n- y\n  more\n\n---\nend', '## A\ntext\n- x\n- y\\\n  more\n\n---\nend'],
    ['a  \nb\\\nc<br>\nd', 'a  \nb\\\nc<br>\nd'],
    ['> a\n> b\n\nc', '> a\\\n> b\n\nc'],
    // code stays as written, a list's own fence too
    ['1. a\n    ```ts\n    x <b> @me\n    y\n    ```\n2. b', '1. a\n    ```ts\n    x <b> @me\n    y\n    ```\n2. b'],
    ['> ```\n> a\n> b\n> ```', '> ```\n> a\n> b\n> ```'],
    ['````\n```\na\nb\n````\nc\nd', '````\n```\na\nb\n````\nc\\\nd'],
    ['```\na\nb', '```\na\nb'],
    // tables
    ['t:\n| a | b |\n| - | - |\n| <id> | `<id>` |\nafter\nit', 't:\n| a | b |\n| - | - |\n| \\<id> | `<id>` |\n\nafter\\\nit'],
    // tags and mentions
    ['<id> `<id>` \\<id> <https://x.io> a < b <kbd>k</kbd>', '\\<id> `<id>` \\<id> <https://x.io> a < b <kbd>k</kbd>'],
    ['@all `@all` a@b.io [d](https://x.io/ @y) https://x.io/@z (@w)', '\\@all `@all` a@b.io [d](https://x.io/ @y) https://x.io/@z (\\@w)'],
    ['See #12 and !34, **b** ~~s~~\n- [ ] t', 'See #12 and !34, **b** ~~s~~\n- [ ] t'],
    ['[x]: https://x.io\n[y]: https://y.io', '[x]: https://x.io\n[y]: https://y.io'],
  ]
  for (const [markdown, gitlab] of cases) expect(gitlabMessage(markdown)).toBe(gitlab)
})
