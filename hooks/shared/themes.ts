// the color themes, the one place they are written: the status line script
// reads the active one from theme.sh (written by config.ts), the agents line
// is drawn with it here. Every color is an SGR parameter list (24-bit ANSI)
type State = 'pending' | 'running' | 'waiting' | 'idle'

export type Theme = {
  // shared by every line
  gray: string // punctuation, keys, the version
  white: string // model, directory, a subagent's task, the last prompt's time
  // the status line
  orange: string // Clawd, the rst reset time
  session: string // [session]
  ctx: string // ctx bar
  ctxSize: string // the context's size in tokens beside the ctx bar's percentage (lavender by default)
  lmt: string // lmt bar
  fable: string // the weekly Fable limit's brackets after lmt (purple by default)
  rst: string // rst bar
  weekAll: string // the weekly all-models limit's reset after rst (slate blue-gray by default)
  pch: string // pch bar
  sha: string // git sha
  branch: string // branch glyph and name
  flags: string // git flags
  added: string // +N lines added in the diff
  removed: string // -N lines removed in the diff
  matrix: string // the matrix rain Clawd dissolves into (Clawd orange by default)
  prompt: string // the frame around the person's prompts, in the transcript and in the history pane alike
  frame: string // the frame around the whole status line
  frameHover: string // the status line panel's frame while the pointer is over it (a lighter orange by default)
  reply: string // the frame around Claude's replies, in the transcript and in the history pane alike
  tool: string // the frame around the tool calls' rows, in the transcript and in the history pane alike
  spinner: string // the frame around the spinner line of a running turn (the output style's yellow by default)
  command: string // the frame around a slash command's output row
  history: string // the frame of the prompt history pane
  hover: string // the frame of the history pane's message under the pointer, on its own (the ctx bar's fuchsia by default)
  buttons: string // the buttons row above the prompt, on and off alike (gray, as a dim label, by default)
  buttonsFrame: string // the frame around the buttons row (a muted dark red by default)
  buttonsFrameHover: string // that frame while the pointer is over the row (a lighter red by default)
  paneBackground: string // what is painted under the history pane's body, darker than the terminal's
  effort: string // the effort level on the modes line
  ostyle: string // the output style on the modes line
  // the agents line
  elapsed: string // run times
  state: Record<State, string>
  kind: { agents: string; sub: string; sh: string; mon: string }
  main: { idle: string; waiting: string; thinking: string; tool: string }
  // the welcome logo at the top of a session, as Claude Code draws it by default
  welcome: {
    clawd: string // Clawd's body
    eyes: string // what shows through his eyes, painted under the body's glyphs
    title: string // `Claude Code`
    version: string // the version after it
    model: string // the model, its effort and the plan
    cwd: string // the agent's name and the working folder
  }
  // the notice line under the logo (`Using … · /model`)
  notice: {
    text: string // the notice's own words
    command: string // the slash command after them
  }
}

export const THEMES: Record<string, Theme> = {
  default: {
    gray: '38;2;128;128;128',
    white: '38;2;255;255;255',
    orange: '38;2;215;119;87',
    session: '38;2;255;250;250',
    ctx: '38;2;255;0;255',
    ctxSize: '38;2;156;121;206',
    lmt: '38;2;135;206;235',
    fable: '38;2;180;110;255',
    rst: '38;2;144;238;144',
    weekAll: '38;2;160;178;200',
    pch: '38;2;132;136;132',
    sha: '38;2;212;201;106',
    branch: '1;38;2;170;127;240',
    flags: '1;38;2;239;100;124',
    added: '38;2;144;238;144',
    removed: '38;2;239;100;124',
    matrix: '38;2;215;119;87',
    prompt: '38;2;215;119;87',
    frame: '38;2;215;119;87',
    frameHover: '38;2;245;165;135',
    reply: '38;2;0;200;255',
    tool: '38;2;106;52;163',
    spinner: '38;2;230;200;110',
    command: '38;2;128;128;128',
    history: '38;2;215;119;87',
    hover: '38;2;255;0;255',
    buttons: '38;2;128;128;128',
    buttonsFrame: '38;2;150;60;60',
    buttonsFrameHover: '38;2;245;140;140',
    paneBackground: '38;2;16;16;22',
    effort: '38;2;215;119;87',
    ostyle: '38;2;230;200;110',
    elapsed: '38;2;144;238;144',
    state: { pending: '38;2;212;201;106', running: '38;2;144;238;144', waiting: '38;2;135;206;235', idle: '38;2;170;170;170' },
    kind: { agents: '38;2;152;251;152', sub: '38;2;135;206;250', sh: '38;2;175;238;238', mon: '38;2;255;160;160' },
    main: { idle: '38;2;255;255;255', waiting: '38;2;135;206;235', thinking: '38;2;255;0;255', tool: '38;2;239;100;124' },
    // Claude Code's own, from its dark theme: Clawd's orange on black eyes, the
    // title in bold white text, every other line in its dim gray
    welcome: { clawd: '38;2;215;119;87', eyes: '38;2;0;0;0', title: '1;38;2;255;255;255', version: '38;2;153;153;153', model: '38;2;153;153;153', cwd: '38;2;153;153;153' },
    notice: { text: '38;2;153;153;153', command: '38;2;153;153;153' },
  },
  // the film's phosphor green on black: the roles differ by brightness and by
  // a shift of hue (mint, lime), red is kept for git's removed lines and flags
  matrix: {
    gray: '38;2;70;120;80',
    white: '38;2;215;255;220',
    orange: '38;2;0;255;65',
    session: '38;2;190;255;200',
    ctx: '38;2;0;255;65',
    ctxSize: '38;2;0;170;60',
    lmt: '38;2;120;255;180',
    fable: '38;2;200;255;0',
    rst: '38;2;0;200;90',
    weekAll: '38;2;110;160;125',
    pch: '38;2;0;143;17',
    sha: '38;2;170;220;90',
    branch: '1;38;2;0;255;65',
    flags: '1;38;2;255;70;70',
    added: '38;2;0;255;65',
    removed: '38;2;255;70;70',
    matrix: '38;2;0;255;65',
    prompt: '38;2;0;255;65',
    frame: '38;2;0;143;17',
    frameHover: '38;2;70;215;100',
    reply: '38;2;120;255;180',
    tool: '38;2;0;110;40',
    spinner: '38;2;0;200;90',
    command: '38;2;70;120;80',
    history: '38;2;0;143;17',
    hover: '38;2;215;255;220',
    buttons: '38;2;70;120;80',
    buttonsFrame: '38;2;0;70;25',
    buttonsFrameHover: '38;2;0;200;90',
    paneBackground: '38;2;0;12;4',
    effort: '38;2;0;255;65',
    ostyle: '38;2;200;255;0',
    elapsed: '38;2;0;200;90',
    state: { pending: '38;2;170;220;90', running: '38;2;0;255;65', waiting: '38;2;120;255;180', idle: '38;2;90;140;100' },
    kind: { agents: '38;2;0;255;65', sub: '38;2;120;255;180', sh: '38;2;0;200;140', mon: '38;2;200;255;0' },
    main: { idle: '38;2;215;255;220', waiting: '38;2;120;255;180', thinking: '38;2;0;255;65', tool: '38;2;200;255;0' },
    welcome: { clawd: '38;2;0;255;65', eyes: '38;2;0;12;4', title: '1;38;2;215;255;220', version: '38;2;70;120;80', model: '38;2;0;200;90', cwd: '38;2;70;120;80' },
    notice: { text: '38;2;70;120;80', command: '38;2;0;200;90' },
  },
  // Night City's HUD: neon red-pink text and frames on near black, cyan for
  // what is live or answers, the brand's yellow for warnings, git's flags and sha
  cyberpunk: {
    gray: '38;2;140;80;90',
    white: '38;2;230;210;215',
    orange: '38;2;205;20;65',
    session: '38;2;225;190;200',
    ctx: '38;2;210;50;135',
    ctxSize: '38;2;190;110;170',
    lmt: '38;2;40;190;205',
    fable: '38;2;160;80;215',
    rst: '38;2;215;105;100',
    weekAll: '38;2;150;120;140',
    pch: '38;2;130;60;75',
    sha: '38;2;215;200;60',
    branch: '1;38;2;205;20;65',
    flags: '1;38;2;215;200;60',
    added: '38;2;50;205;145',
    removed: '38;2;205;20;65',
    matrix: '38;2;205;20;65',
    prompt: '38;2;205;20;65',
    frame: '38;2;205;20;65',
    frameHover: '38;2;255;95;135',
    reply: '38;2;40;190;205',
    tool: '38;2;140;20;50',
    spinner: '38;2;215;200;60',
    command: '38;2;140;80;90',
    history: '38;2;205;20;65',
    hover: '38;2;210;50;135',
    buttons: '38;2;140;80;90',
    buttonsFrame: '38;2;110;20;35',
    buttonsFrameHover: '38;2;215;90;95',
    paneBackground: '38;2;14;6;10',
    effort: '38;2;205;20;65',
    ostyle: '38;2;215;200;60',
    elapsed: '38;2;215;105;100',
    state: { pending: '38;2;215;200;60', running: '38;2;50;205;145', waiting: '38;2;40;190;205', idle: '38;2;160;130;140' },
    kind: { agents: '38;2;215;90;95', sub: '38;2;40;190;205', sh: '38;2;100;200;190', mon: '38;2;210;50;135' },
    main: { idle: '38;2;230;210;215', waiting: '38;2;40;190;205', thinking: '38;2;210;50;135', tool: '38;2;205;20;65' },
    welcome: { clawd: '38;2;205;20;65', eyes: '38;2;10;0;4', title: '1;38;2;230;210;215', version: '38;2;140;80;90', model: '38;2;215;90;95', cwd: '38;2;140;80;90' },
    notice: { text: '38;2;140;80;90', command: '38;2;40;190;205' },
  },
  // bright, cool pinks on a dark ground, leaning to blue: every role a magenta,
  // orchid, lilac or lavender pink, told apart by brightness and a shift of
  // hue, nothing warm; a deep magenta marks removed lines and git flags
  pink: {
    gray: '38;2;160;125;170',
    white: '38;2;250;238;255',
    orange: '38;2;245;90;200',
    session: '38;2;240;210;245',
    ctx: '38;2;255;50;200',
    ctxSize: '38;2;200;160;240',
    lmt: '38;2;240;160;230',
    fable: '38;2;190;110;255',
    rst: '38;2;255;140;210',
    weekAll: '38;2;190;170;215',
    pch: '38;2;190;110;180',
    sha: '38;2;230;180;255',
    branch: '1;38;2;220;90;255',
    flags: '1;38;2;235;30;140',
    added: '38;2;255;150;235',
    removed: '38;2;235;30;140',
    matrix: '38;2;245;90;200',
    prompt: '38;2;245;90;200',
    frame: '38;2;245;90;200',
    frameHover: '38;2;255;165;235',
    reply: '38;2;210;140;255',
    tool: '38;2;160;60;170',
    spinner: '38;2;230;180;255',
    command: '38;2;160;125;170',
    history: '38;2;245;90;200',
    hover: '38;2;255;50;200',
    buttons: '38;2;160;125;170',
    buttonsFrame: '38;2;140;50;130',
    buttonsFrameHover: '38;2;240;130;230',
    paneBackground: '38;2;18;12;24',
    effort: '38;2;245;90;200',
    ostyle: '38;2;230;180;255',
    elapsed: '38;2;255;140;210',
    state: { pending: '38;2;230;180;255', running: '38;2;255;150;235', waiting: '38;2;210;140;255', idle: '38;2;185;160;200' },
    kind: { agents: '38;2;240;160;230', sub: '38;2;210;140;255', sh: '38;2;245;190;255', mon: '38;2;255;50;200' },
    main: { idle: '38;2;250;238;255', waiting: '38;2;210;140;255', thinking: '38;2;255;50;200', tool: '38;2;235;30;140' },
    welcome: { clawd: '38;2;245;90;200', eyes: '38;2;18;12;24', title: '1;38;2;250;238;255', version: '38;2;160;125;170', model: '38;2;240;130;220', cwd: '38;2;160;125;170' },
    notice: { text: '38;2;160;125;170', command: '38;2;210;140;255' },
  },
  // Cyberpunk 2077's yellow label: the brand's yellow (toned down a little to be
  // easy on the eyes) on near black, amber and ochre for the quieter roles, the
  // game's cyan for what is live or answers, its red for removed lines and git flags
  '2077': {
    gray: '38;2;140;130;80',
    white: '38;2;245;240;205',
    orange: '38;2;240;225;40',
    session: '38;2;240;230;170',
    ctx: '38;2;240;225;40',
    ctxSize: '38;2;200;180;90',
    lmt: '38;2;50;200;215',
    fable: '38;2;235;150;40',
    rst: '38;2;215;190;70',
    weekAll: '38;2;150;145;110',
    pch: '38;2;150;130;40',
    sha: '38;2;230;200;120',
    branch: '1;38;2;240;225;40',
    flags: '1;38;2;190;55;70',
    added: '38;2;50;200;215',
    removed: '38;2;190;55;70',
    matrix: '38;2;240;225;40',
    prompt: '38;2;240;225;40',
    frame: '38;2;240;225;40',
    frameHover: '38;2;255;245;150',
    reply: '38;2;50;200;215',
    tool: '38;2;150;120;20',
    spinner: '38;2;235;150;40',
    command: '38;2;140;130;80',
    history: '38;2;240;225;40',
    hover: '38;2;50;200;215',
    buttons: '38;2;140;130;80',
    buttonsFrame: '38;2;110;95;20',
    buttonsFrameHover: '38;2;240;225;90',
    paneBackground: '38;2;14;12;2',
    effort: '38;2;240;225;40',
    ostyle: '38;2;235;150;40',
    elapsed: '38;2;215;190;70',
    state: { pending: '38;2;230;200;120', running: '38;2;50;200;215', waiting: '38;2;235;150;40', idle: '38;2;160;150;110' },
    kind: { agents: '38;2;240;225;40', sub: '38;2;50;200;215', sh: '38;2;200;180;90', mon: '38;2;190;55;70' },
    main: { idle: '38;2;245;240;205', waiting: '38;2;50;200;215', thinking: '38;2;240;225;40', tool: '38;2;190;55;70' },
    welcome: { clawd: '38;2;240;225;40', eyes: '38;2;14;12;2', title: '1;38;2;245;240;205', version: '38;2;140;130;80', model: '38;2;215;190;70', cwd: '38;2;140;130;80' },
    notice: { text: '38;2;140;130;80', command: '38;2;50;200;215' },
  },
}

// the themes in the order they are written: an object lists names that are whole
// numbers (2077) before the others, so those are put back at the end
const isNumber = (name: string) => /^\d+$/.test(name)
export const THEME_NAMES = [...Object.keys(THEMES).filter(name => !isNumber(name)), ...Object.keys(THEMES).filter(isNumber)]

export const themeOf = (name: unknown) => (THEME_NAMES.includes(String(name)) ? String(name) : 'default')

// a 24-bit SGR color (`38;2;R;G;B`, a `1;` bold prefix allowed) as the #rrggbb
// a Box's borderColor takes; a color of another shape comes back as it is
export const hexOf = (params: string) => {
  const m = /(?:^|;)38;2;(\d+);(\d+);(\d+)$/.exec(params)
  return m === null ? params : `#${m.slice(1, 4).map(n => Number(n).toString(16).padStart(2, '0')).join('')}`
}

// a color as the props a Text takes: its #rrggbb, bold with a `1;` prefix
export const styleOf = (params: string) => ({ color: hexOf(params), ...(/(?:^|;)1;/.test(params) ? { bold: true } : {}) })

// the escape of one color
export const sgr = (params: string) => `\x1b[${params}m`

// the status line's colors as the script sources them: c_<name>='<params>'
const SHELL_KEYS = ['gray', 'white', 'orange', 'session', 'ctx', 'ctxSize', 'lmt', 'fable', 'rst', 'weekAll', 'pch', 'sha', 'branch', 'flags', 'added', 'removed', 'matrix', 'frame', 'effort', 'ostyle'] as const

export const themeShell = (name: string) =>
  `# daiver-prompt-view theme: ${name}\n` + SHELL_KEYS.map(key => `c_${key}='${THEMES[name][key]}'\n`).join('')
