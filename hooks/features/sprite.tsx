// sprite: Clawd as a sprite of pixels in the mod's row above the prompt, the
// clodikStyle option's `sprite`: a Raster of 11 x 4 cells, each cell four
// pixels (its quadrants) in up to two colors, so 22 x 8 pixels, Clawd 16 x 5 of
// them. While Claude Code is busy (or always, with clodikAnimate) a timer
// paints the next frame in place (`$.ui.blit`, no redraw) FPS times a second:
// the clodikAnimation option's animation, or a new random one every few
// seconds. The status line leaves its own Clawd out meanwhile (writeConfig)
import type { EngineInterface } from 'claude-code'
import { ANIMATIONS, clodikStyleNow, config } from '../shared/config'
import { THEMES } from '../shared/themes'
import { isAskingPerson, isMainBusy } from './agents'

export const SPRITE_COLUMNS = 11
export const SPRITE_ROWS = 4
export const SPRITE_KEY = 'clawd'
export const FPS = 10
const W = SPRITE_COLUMNS * 2
const H = SPRITE_ROWS * 2
// where a pose's top left pixel stands at rest: 3 pixels of room at each side,
// 2 above his head for a jump, his rows on the cells' own (crisp, as the status
// line draws him), the last pixel row free under his feet
const OX = 3
const OY = 2
// a random animation plays this many frames before the next one
const RANDOM_FRAMES = FPS * 8

// a pixel of a pose: B his body, E an eye, L and R his arms, l and r his feet,
// . none. Every pose is 16 wide; a taller one stands a row higher per extra row
type Pose = readonly string[]
const POSES = {
  rest: [
    '..BBBBBBBBBBBB..',
    '..BBEBBBBBBEBB..',
    'LLBBBBBBBBBBBBRR',
    '..BBBBBBBBBBBB..',
    '...l.l....r.r...',
  ],
  blink: [
    '..BBBBBBBBBBBB..',
    '..BBBBBBBBBBBB..',
    'LLBBBBBBBBBBBBRR',
    '..BBBBBBBBBBBB..',
    '...l.l....r.r...',
  ],
  squash: [
    '.BBBBBBBBBBBBBB.',
    'LBBBEBBBBBBEBBBR',
    '.BBBBBBBBBBBBBB.',
    '..l.l......r.r..',
  ],
  stretch: [
    '...BBBBBBBBBB...',
    '...BBEBBBBEBB...',
    '...BBBBBBBBBB...',
    '.LLBBBBBBBBBBRR.',
    '...BBBBBBBBBB...',
    '....l.l..r.r....',
  ],
  cheer: [
    'L..............R',
    '.LBBBBBBBBBBBBR.',
    '..BBEBBBBBBEBB..',
    '..BBBBBBBBBBBB..',
    '..BBBBBBBBBBBB..',
    '...l.l....r.r...',
  ],
  wave: [
    '...............R',
    '..BBBBBBBBBBBBR.',
    '..BBEBBBBBBEBB..',
    'LLBBBBBBBBBBBB..',
    '..BBBBBBBBBBBB..',
    '...l.l....r.r...',
  ],
  waveDown: [
    '..BBBBBBBBBBBB..',
    '..BBEBBBBBBEBBRR',
    'LLBBBBBBBBBBBB..',
    '..BBBBBBBBBBBB..',
    '...l.l....r.r...',
  ],
  tapLeft: [
    '..BBBBBBBBBBBB..',
    '..BBEBBBBBBEBB..',
    'LLBBBBBBBBBBBBRR',
    '..BBBBBBBBBBBB..',
    '..l.l.....r.r...',
  ],
  tapRight: [
    '..BBBBBBBBBBBB..',
    '..BBEBBBBBBEBB..',
    'LLBBBBBBBBBBBBRR',
    '..BBBBBBBBBBBB..',
    '...l.l.....r.r..',
  ],
} satisfies Record<string, Pose>
type PoseName = keyof typeof POSES

type Part = 'body' | 'eye'
// color: its own, over the part's (the matrix rain, a pixel melting into it)
type Pixel = { x: number; y: number; part: Part; color?: number }

// a pose's pixels where it stands, moved by dx, dy from rest
function pixelsOf(pose: Pose, dx = 0, dy = 0): Pixel[] {
  const top = OY - (pose.length - POSES.rest.length) + dy
  return pose.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ x: OX + x + dx, y: top + y, part: ch === 'E' ? 'eye' as const : 'body' as const }])))
}

// a frame: the pixels it draws, the later over the earlier
type Frame = { pixels: Pixel[] }
// the theme's colors a frame is drawn in
type Paint = { body: number; eye: number; rain: number }
type Step = [pose: PoseName, dx?: number, dy?: number]

// an animation made of poses, a step a frame
const stepped = (steps: Step[]) => (f: number): Frame => {
  const [pose, dx, dy] = steps[f % steps.length]!
  return { pixels: pixelsOf(POSES[pose], dx, dy) }
}

const repeat = <T,>(n: number, items: T[]) => Array.from({ length: n }, () => items).flat()

// a number from 0 to 1, the same for the same seed
function noise(seed: number) {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

// spin: his width scaled by the turn's cosine around his middle, the eyes
// shown while he faces the front
function spin(f: number): Frame {
  const angle = (2 * Math.PI * (f % 16)) / 16
  const scale = Math.cos(angle)
  const middle = OX + 8
  const pixels: Pixel[] = []

  for (const p of pixelsOf(POSES.rest)) {
    const a = middle + (p.x - middle) * scale
    const b = middle + (p.x + 1 - middle) * scale
    const from = Math.floor(Math.min(a, b))
    const to = Math.max(from + 1, Math.ceil(Math.max(a, b)))
    const part = p.part === 'eye' && scale < 0.3 ? 'body' : p.part
    for (let x = from; x < to; x++) pixels.push({ x, y: p.y, part })
  }

  return { pixels }
}

// pixels: he falls apart, each pixel flying its own way, and comes together
function scatter(f: number): Frame {
  const frames = 24
  const t = f % frames
  const phase = Math.sin((Math.PI * t) / frames) ** 2

  return {
    pixels: pixelsOf(POSES.rest).map((p, i) => ({
      ...p,
      x: Math.round(p.x + (noise(i * 2) - 0.5) * 14 * phase),
      y: Math.round(p.y + (noise(i * 2 + 1) - 0.7) * 10 * phase),
    })),
  }
}

// the matrix, a cycle of MATRIX.frames: he melts down column by column into
// the theme's rain; the rain falls, a fading trail behind each drop, and thins
// out as its columns stop dropping; his pixels then fall back from above and
// land in place, lower rows first, the rain's color fading into his own, and
// he stands still a moment before the next cycle
const MATRIX = { melt: 10, rainFrom: 6, rainTo: 28, assemble: 26, frames: 52 }
const TRAIL = [1, 0.6, 0.35, 0.18]

function matrix(f: number, paint: Paint): Frame {
  const t = f % MATRIX.frames
  const pixels: Pixel[] = []
  const fading = mix(paint.body, paint.rain)

  // the rain: each column drops at its own speed and gaps, no new drop after rainTo
  for (let x = 0; x < W; x++) {
    const speed = 0.8 + noise(x * 7) * 0.6
    const gap = (H + TRAIL.length) / speed
    for (let s = MATRIX.rainFrom + noise(x * 13) * gap, n = 0; s < MATRIX.rainTo && s <= t; s += gap * (0.7 + noise(x * 17 + n) * 0.6), n++) {
      const head = Math.floor((t - s) * speed)
      TRAIL.forEach((k, i) => pixels.push({ x, y: head - i, part: 'body', color: shade(paint.rain, k) }))
    }
  }

  // melting: each column drips down after its own delay, turning to rain
  if (t < MATRIX.melt) {
    const k = t / MATRIX.melt
    for (const p of pixelsOf(POSES.rest)) {
      const delay = noise(p.x * 31) * 0.5
      const drop = Math.max(0, k - delay) / (1 - delay)
      pixels.push(drop === 0 ? p : { ...p, y: Math.round(p.y + drop * drop * H), part: 'body', color: drop > 0.5 ? paint.rain : fading })
    }
    return { pixels }
  }

  // landing: each pixel falls from above to its place, a short trail behind it
  if (t >= MATRIX.assemble) {
    for (const p of pixelsOf(POSES.rest)) {
      const land = MATRIX.assemble + noise(p.x * 31) * 8 + (OY + 5 - p.y) * 0.8
      if (t < land) {
        const y = Math.round(p.y - (land - t) * 1.5)
        TRAIL.slice(0, 3).forEach((k, i) => pixels.push({ x: p.x, y: y - i, part: 'body', color: shade(paint.rain, k) }))
        continue
      }
      const age = t - land
      pixels.push(age < 1 ? { ...p, part: 'body', color: paint.rain } : age < 3 ? { ...p, part: 'body', color: fading } : p)
    }
  }

  return { pixels }
}

const ANIMATE: Record<string, (f: number, paint: Paint) => Frame> = {
  jump: stepped([['rest'], ['squash'], ['rest', 0, -1], ['rest', 0, -2], ['rest', 0, -2], ['rest', 0, -1], ['rest'], ['squash'], ['rest'], ['rest']]),
  spin,
  sway: stepped([['rest'], ['rest', 1], ['rest', 2], ['rest', 3], ['rest', 2], ['rest', 1], ['rest'], ['rest', -1], ['rest', -2], ['rest', -3], ['rest', -2], ['rest', -1]]),
  blink: stepped([...repeat(18, [['rest'] as Step]), ['blink'], ['blink'], ['rest'], ['rest'], ['blink'], ['blink']]),
  cheer: stepped([['rest'], ['squash'], ['cheer'], ['cheer', 0, -1], ['cheer', 0, -1], ['cheer'], ['squash'], ['rest']]),
  wave: stepped([...repeat(3, [['wave'], ['wave'], ['waveDown'], ['waveDown']] as Step[]), ['rest'], ['rest'], ['rest'], ['rest']]),
  stretch: stepped([['rest'], ['squash'], ['squash'], ['rest'], ['stretch'], ['stretch'], ['stretch'], ['rest']]),
  hop: stepped([['squash'], ['rest', 1, -1], ['rest', 2, -2], ['rest', 3, -1], ['squash', 3], ['rest', 3], ['squash', 3], ['rest', 2, -1], ['rest', 1, -2], ['rest', 0, -1], ['squash'], ['rest']]),
  tap: stepped([['tapLeft'], ['tapLeft'], ['rest'], ['rest'], ['tapRight'], ['tapRight'], ['rest'], ['rest']]),
  shiver: stepped([['rest', 1], ['rest', -1], ['rest', 1], ['rest', 0, 0], ['rest', -1], ['rest', 1], ['rest', -1], ['rest']]),
  pixels: scatter,
  matrix,
}

// an animation's name for frame f: the option's, or with random a new one
// every RANDOM_FRAMES, never the same twice in a row
export function animationAt(f: number) {
  if (config.animation !== 'random') return config.animation
  const names = ANIMATIONS.filter(name => name !== 'random')
  const pick = (n: number) => Math.floor(noise(n) * names.length)
  const n = Math.floor(f / RANDOM_FRAMES)
  const k = pick(n) === pick(n - 1) ? (pick(n) + 1) % names.length : pick(n)
  return names[k]!
}

const rgbOf = (params: string) => {
  const m = /(?:^|;)38;2;(\d+);(\d+);(\d+)$/.exec(params)
  return m === null ? 0xd77757 : (Number(m[1]) << 16) | (Number(m[2]) << 8) | Number(m[3])
}

// a color darkened to `k` of itself
function shade(rgb: number, k: number) {
  const c = (shift: number) => Math.round(((rgb >> shift) & 0xff) * k)
  return (c(16) << 16) | (c(8) << 8) | c(0)
}

// a color halfway to another
function mix(a: number, b: number) {
  const c = (shift: number) => Math.round((((a >> shift) & 0xff) + ((b >> shift) & 0xff)) / 2)
  return (c(16) << 16) | (c(8) << 8) | c(0)
}

const NONE = -1
// the terminal's own color, as a Raster's cells name it
const DEFAULT = 0x01000000
// a cell's quadrants, by which of them are lit: top left 1, top right 2, bottom left 4, bottom right 8
const QUADRANTS = [' ', '▘', '▝', '▀', '▖', '▌', '▞', '▛', '▗', '▚', '▐', '▜', '▄', '▙', '▟', '█']

function distance(a: number, b: number) {
  if (a === NONE || b === NONE) return a === b ? 0 : 1e9
  const d = (shift: number) => ((a >> shift) & 0xff) - ((b >> shift) & 0xff)
  return d(16) ** 2 + d(8) ** 2 + d(0) ** 2
}

// the canvas's pixels as a Raster's cells: each cell's four pixels in its two
// most frequent colors (none, the terminal's background, counts as one), a
// third one taking the nearer of them; packed as RasterProps says
export function cellsOf(canvas: Int32Array) {
  const words = new Uint32Array(SPRITE_COLUMNS * SPRITE_ROWS * 3)

  for (let row = 0; row < SPRITE_ROWS; row++) {
    for (let col = 0; col < SPRITE_COLUMNS; col++) {
      const at = (dx: number, dy: number) => canvas[(row * 2 + dy) * W + col * 2 + dx]!
      const quads = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)]
      const counts = new Map<number, number>()
      for (const q of quads) counts.set(q, (counts.get(q) ?? 0) + 1)
      const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([color]) => color)
      // the lit color is never none: with none among the two, it is the background
      let fg = ranked[0]!
      let bg = ranked[1] ?? NONE
      if (fg === NONE) [fg, bg] = [bg, fg]
      let mask = 0
      quads.forEach((q, i) => {
        if (fg !== NONE && distance(q, fg) <= distance(q, bg)) mask |= 1 << i
      })
      const i = (row * SPRITE_COLUMNS + col) * 3
      words[i] = QUADRANTS[mask]!.codePointAt(0)!
      words[i + 1] = fg === NONE ? DEFAULT : fg
      words[i + 2] = bg === NONE ? DEFAULT : bg
    }
  }

  return base64(new Uint8Array(words.buffer))
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

// standard padded base64 (the module has no btoa)
function base64(bytes: Uint8Array) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    out += ALPHABET[(n >> 18) & 63]! + ALPHABET[(n >> 12) & 63]!
    out += i + 1 < bytes.length ? ALPHABET[(n >> 6) & 63]! : '='
    out += i + 2 < bytes.length ? ALPHABET[n & 63]! : '='
  }
  return out
}

// frame f of the animation as a Raster's cells, in the theme's colors (its
// welcome logo's Clawd and eyes, its matrix rain); idle, Clawd at rest. With
// random, each animation counts its frames from its own start. While the session
// waits for the person he waves, whatever the option
export function frameCells(f: number | undefined) {
  const theme = THEMES[config.theme]!
  const paint = { body: rgbOf(theme.welcome.clawd), eye: rgbOf(theme.welcome.eyes), rain: rgbOf(theme.matrix) }
  const local = f === undefined ? 0 : config.animation === 'random' ? f % RANDOM_FRAMES : f
  const frame = f === undefined ? { pixels: pixelsOf(POSES.rest) } : ANIMATE[isAskingPerson() ? 'wave' : animationAt(f)]!(local, paint)
  const canvas = new Int32Array(W * H).fill(NONE)

  for (const p of frame.pixels) {
    if (p.x < 0 || p.x >= W || p.y < 0 || p.y >= H) continue
    canvas[p.y * W + p.x] = p.color ?? (p.part === 'eye' ? paint.eye : paint.body)
  }

  return cellsOf(canvas)
}

// whether the sprite is drawn (the clodikStyle option's `sprite`, or the panel
// on), and whether it moves now
export const isSprite = () => config.clodik && clodikStyleNow() === 'sprite'
const isMoving = () => isSprite() && (config.animate || isMainBusy() || isAskingPerson())

// the band's requestId the sprite was last drawn under (blit names it), what
// was last painted there (the frame's number, or rest), the timer and when it
// last ran
const sprite = {
  requestId: undefined as string | undefined,
  frame: 0,
  painted: undefined as string | undefined,
  timer: undefined as { cancel: () => void } | undefined,
  lastTick: 0,
}

// what the timer and the repaints came to since the mod loaded, for mod:doctor
export const spriteStats = { ticks: 0, sent: 0, taken: 0, refused: 0, failed: 0, pending: 0, restarts: 0, lastRefusal: '' }

// the row's Raster, by the band's render hook (buttons.tsx): the frame it
// stands at now, which the timer then repaints in place
export function noteSpriteSite(requestId: string) {
  sprite.requestId = requestId
  sprite.painted = isMoving() ? `f${sprite.frame}` : 'rest'
  return frameCells(isMoving() ? sprite.frame : undefined)
}

// on every session start (and so every reload): the timer that moves him
export async function startSprite($: EngineInterface) {
  sprite.frame = 0
  sprite.painted = undefined
  await runTimer($)
}

// a new timer in place of the old one
async function runTimer($: EngineInterface) {
  sprite.timer?.cancel()
  sprite.lastTick = await $.clock.now()
  sprite.timer = $.clock.every(1000 / FPS, () => void tick($).catch(() => undefined))
}

async function tick($: EngineInterface) {
  spriteStats.ticks += 1
  sprite.lastTick = await $.clock.now()
  await paint($)
}

// a turn starts, and every second (agents.ts): a timer that stopped (a period
// refused ends it for good) is started again
export async function wakeSprite($: EngineInterface) {
  if (!isSprite()) return
  if ((await $.clock.now()) - sprite.lastTick <= 2000) return
  spriteStats.restarts += 1
  await runTimer($)
}

// the doctor's line on the sprite
export async function spriteReport($: EngineInterface) {
  if (!isSprite()) return `sprite: off (clodikStyle ${config.clodikStyle})`

  const age = sprite.requestId === undefined ? 'never drawn in the band' : `last tick ${Math.round((await $.clock.now()) - sprite.lastTick)} ms ago`
  const s = spriteStats
  const refusal = s.lastRefusal === '' ? '' : ` (last: ${s.lastRefusal})`

  return `sprite: ${isMoving() ? 'moving' : 'at rest'}, ${age}, ${s.ticks} ticks, timer restarted ${s.restarts}; repaints sent ${s.sent}, taken ${s.taken}, refused ${s.refused}${refusal}, failed ${s.failed}, waiting ${s.pending}`
}

// the main loop's turn ended, by its answer or an interruption (agents.ts):
// Clawd back at rest at once, not at the frame he was in, and his next
// animation from its start
export async function settleSprite($: EngineInterface) {
  if (!isSprite() || config.animate) return
  sprite.frame = config.animation === 'random' ? Math.ceil(sprite.frame / RANDOM_FRAMES) * RANDOM_FRAMES : 0
  sprite.painted = undefined
  await paint($)
}

async function paint($: EngineInterface) {
  if (sprite.requestId === undefined || !isSprite()) return

  const moving = isMoving()

  if (moving) sprite.frame += 1

  const painted = moving ? `f${sprite.frame}` : 'rest'

  if (painted === sprite.painted) return

  // marked painted only once the blit is taken: a refused one (the row being
  // drawn again) is tried again at the next tick
  spriteStats.sent += 1
  spriteStats.pending += 1
  try {
    const result = await $.ui.blit({ requestId: sprite.requestId, key: SPRITE_KEY, cells: frameCells(moving ? sprite.frame : undefined) })
    if (result.deny === undefined) {
      spriteStats.taken += 1
      sprite.painted = painted
    } else {
      spriteStats.refused += 1
      spriteStats.lastRefusal = result.deny
    }
  } catch (error) {
    spriteStats.failed += 1
    spriteStats.lastRefusal = String(error)
  } finally {
    spriteStats.pending -= 1
  }
}
