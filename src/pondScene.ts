// ASCII koi pond, ported from Koi New Tab by aliplfrh, used with the author's permission:
// https://github.com/aliplfrh/koi-newtab
// Changed here: only the koi carry colour, there is a light palette, sizes suit JetBrains Mono and phones, and a koi
// touched by a ripple turns round. The koi have a bending spine so they can turn the way fish do. The pond runs
// behind the whole scrolling page: scrolling is a current that carries the koi off, and they swim after you.
// Drawing only; src/hooks/usePond.ts owns the canvas element, the clock and the theme.

const { sin, cos, abs, hypot, atan2, PI, min, max, round } = Math

/** A scale colour along the middle of the body, and towards its edges */
type Tone = readonly [middle: string, edge: string]

export type Palette = {
  /** Water, lily pads and ripples; the theme's text colour */
  ink: string
  /** The theme's page colour, so the eye reads as a gap in the fish */
  eye: string
  /** The koi's plain scales, and the darker ones on the third fish */
  body: Tone
  shade: Tone
  fin: string
  goldFin: string
  /** Patch colour of each fish; the second one is this colour all over */
  patches: readonly [Tone, Tone, Tone]
  /** How far shading may fade a koi towards the page. Fading to black deepens a colour, but fading to white washes it out. */
  fade: number
  /** Font weight of the koi */
  weight: 400 | 700
  /** Opacity multiplier for everything drawn in `ink` */
  inkStrength: number
}

type Kind = 0 | 1 | 2

type Koi = {
  kind: Kind
  /** Body length in `unit`s */
  size: number
  /** Radius of its lap, as a fraction of the pond */
  orbit: number
  /** Cruising speed in radians of its lap per second */
  speed: number
  /** Which way round it swims */
  way: 1 | -1
  /** Where it is on its lap, in radians */
  lap: number
  /** Phase of its swimming stroke */
  beat: number
  /** Which way its head points, relative to the lap's own direction. Never wrapped, so a turn has a definite side. */
  heading: number
  turnRate: number
  /** The heading it is turning to, half a circle further on or back after each startle */
  facing: number
  /** Recent headings, oldest first. The body follows the head, so this is also the shape of the spine. */
  trail: { time: number; heading: number }[]
  /** Angle between nose and tail; the sign is the side it curls to */
  curl: number
  /** How far a turn has carried it off its lap, in `unit`s; positive is towards the middle */
  drift: number
  /** Speed on top of cruising, in body lengths per second. Builds up behind the effort and outlasts it in a glide. */
  dash: number
  /** How hard it is swimming, from 0 at a cruise to 1 flat out. Drives the tail, and through it the speed. */
  effort: number
  /** Seconds of hurrying a scroll has left it with; it eases off over the last of them */
  rush: number
  /** Bend of the body along the curve of its lap at speed, nose to tail in radians */
  lean: number
}

/** The parts of a koi worth keeping when moving to another page */
export type SavedKoi = Pick<Koi, 'way' | 'lap' | 'beat' | 'drift' | 'dash'>

/** A block of text, in page coordinates */
export type Area = { left: number; right: number; top: number; bottom: number }

/** `met` holds the koi this ripple has already reached, so each reacts to it once */
type Ripple = { x: number; y: number; start: number; met: Set<Koi> }

const koi = (kind: Kind, phase: number, way: 1 | -1, speed: number, size: number, orbit: number): Koi => ({
  kind, size, orbit, speed, way, lap: phase, beat: phase, turnRate: 0, trail: [], curl: 0, drift: 0, dash: 0, effort: 0,
  rush: 0, lean: 0,
  heading: way > 0 ? 0 : PI,
  facing: way > 0 ? 0 : PI,
})

export const POND_FONT = '"JetBrains Mono"'

const DARK = {
  body: ['#e2ddd1', '#e2ddd1'],
  shade: ['#787775', '#787775'],
  fin: '#d9d5c9',
  goldFin: '#eabe75',
  patches: [
    ['#f05a39', '#f05a39'],
    ['#eaae43', '#eaae43'],
    ['#d44127', '#d44127'],
  ],
  fade: 1,
  weight: 400,
  inkStrength: 0.75,
} as const

// The same koi for a white page. Shading comes from deeper, warmer edge colours rather than opacity, so the reds and
// golds stay saturated; the body is a quiet cream so the patches stand out; and bold makes up for the lighter colours.
const LIGHT = {
  body: ['#d4bb96', '#a88559'],
  shade: ['#44352b', '#2e231c'],
  fin: '#bfa482',
  goldFin: '#e39a22',
  patches: [
    ['#e8400e', '#b92b07'],
    ['#dd8304', '#ad5206'],
    ['#cf221d', '#9b1418'],
  ],
  fade: 0.2,
  weight: 700,
  inkStrength: 0.85,
} as const

export const pondPalette = (dark: boolean, fg: string, bg: string): Palette => ({
  ...(dark ? DARK : LIGHT),
  ink: fg,
  eye: bg,
})

const RIPPLE_SECONDS = 2
const MAX_RIPPLES = 4
/** Older ripples are too faint to look like the reason a koi turned */
const STARTLING_SECONDS = 1.2
/** Fastest turn of the head in radians per second */
const TURN_RATE = 3.6
/** Room a turn needs beside the lap, in `unit`s. Most use a third of this; one made while still dashing goes wider. */
const TURN_WIDTH = 0.22
/** How long a bend takes to travel from the head to the tail. Longer makes a tighter C. */
const BEND_SECONDS = 0.55
/** Speed and effort gained per radian of body straightening */
const KICK = 0.32
const KICK_EFFORT = 0.4
/** Kicks alone get a koi no faster than this, about one full turn's worth, so repeated clicks don't add up */
const TOP_KICK = 0.55
/** Speed added by swimming flat out, in body lengths per second. Cruising is about 0.2. */
const SPRINT = 1.7
/** How far off its lap a koi has to be to hurry, and to go flat out, in `unit`s */
const HURRY_FROM = 0.1
const FLAT_OUT_FROM = 0.8
/** Seconds of rushing per screenful scrolled, and the most that can build up */
const RUSH_PER_SCREEN = 2.2
const LONGEST_RUSH = 2.2
/** The last seconds of a rush, spent slowing down. It goes flat out until then. */
const EASE_OFF = 1.2
/** Sharpest bend of the body when speeding round the lap, in radians */
const MAX_LEAN = 1.1
/** How much faster the tail beats flat out. Fish swim faster mostly by beating faster. */
const BEAT_GAIN = 3.4

// Places along the body, as fractions of its length from the nose
/** The skull doesn't bend */
const SKULL = 0.15
/** The point that follows the lap and that the body turns about */
const PIVOT = 0.36
const SPINE_STEP = 0.06
const SPINE_FROM = -1
const SPINE_TO = 18
/** The fins and the swimming stroke stay within this distance of the spine */
const REACH = 0.32

/** How far the surface (pads, ripples, lines) moves per pixel scrolled. Less than the page, so it sits behind it. */
const SURFACE = 0.7
/** The same for each koi: deeper water moves less, and unequal shares spread them out */
const CURRENT = [0.42, 0.55, 0.36] as const
/** Koi swimming the same way keep about this far apart, in `unit`s */
const ELBOW_ROOM = 0.9
/** Where a tone's edge colour starts, from 0 at the spine to 1 at the outline */
const EDGE = 0.62
/** Opacity left to the pond behind text */
const BEHIND_TEXT = 0.16
/** Added to that for a koi swimming flat out, so a rush shows */
const RUSH_GLOW = 0.18

/** Pads framing the first screen; mirrored, they frame the last one. x and y are fractions of the screen. */
const PADS = [
  { x: 0.43, y: 0.13, size: 0.277, angle: -1.55, flower: true },
  { x: 0.105, y: 0.46, size: 0.208, angle: -0.98, flower: true },
  { x: 0.72, y: 0.854, size: 0.306, angle: -2.26, flower: false },
] as const

/** How far along the part of the body that bends a point is: 0 for the skull, 1 at the tail */
const flex = (t: number) => max(0, t - SKULL) / (1 - SKULL)

const clamp = (x: number) => max(0, min(1, x))
const noise = (x: number, y: number) => {
  const n = sin(x * 73.23 + y * 17.17) * 4327.22
  return n - Math.floor(n)
}

export function createPondScene(ctx: CanvasRenderingContext2D, initial: Palette) {
  let palette = initial
  let width = 0
  let height = 0
  // Character cell, and the length everything else is measured in
  let dx = 1
  let dy = 1
  let unit = 1
  let font = ''
  let time = 0
  // How far down the page the view is, and the furthest it can go
  let scrolled = 0
  let scrollEnd = 0
  // Text to stay faint behind, those of it on screen, and how wide the fade around it is
  let areas: readonly Area[] = []
  let visibleAreas: readonly Area[] = []
  let shore = 1
  const ripples: Ripple[] = []
  const school = [
    koi(0, 0.45, -1, 0.147, 1.06, 0.37),
    koi(1, 4.02, 1, 0.13, 0.85, 0.396),
    koi(2, 2.64, -1, 0.122, 0.82, 0.405),
  ]

  /** 1 in open water, falling to `least` where there is text to read */
  function openness(x: number, y: number, least: number) {
    let open = 1
    for (const { left, right, top, bottom } of visibleAreas) {
      const away = hypot(max(left - x, 0, x - right), max(top - scrolled - y, 0, y - bottom + scrolled)) / shore
      if (away < 1) open = min(open, least + (1 - least) * away * away * (3 - 2 * away))
    }
    return open
  }

  function glyph(x: number, y: number, char: string, color: string, opacity: number, least = BEHIND_TEXT) {
    ctx.globalAlpha = clamp(opacity) * openness(x, y, least)
    ctx.fillStyle = color
    ctx.fillText(char, x, y)
  }

  const ink = (x: number, y: number, char: string, opacity: number) =>
    glyph(x, y, char, palette.ink, opacity * palette.inkStrength)

  /** Visit every cell in a box. Cells sit on one fixed grid, so characters stay upright while a shape moves through them. */
  function grid(cx: number, cy: number, rx: number, ry: number, draw: (x: number, y: number, u: number, v: number) => void) {
    const right = min(width, cx + rx)
    const bottom = min(height, cy + ry)
    for (let y = max(0, round((cy - ry) / dy)) * dy; y <= bottom; y += dy) {
      for (let x = max(0, round((cx - rx) / dx)) * dx; x <= right; x += dx) {
        draw(x, y, x - cx, y - cy)
      }
    }
  }

  const ringRadius = (ring: Ripple) => (1 - Math.exp(-(time - ring.start) * 1.4)) * unit * 0.52

  function water() {
    for (let i = 0; i < 37; i++) {
      const x = width * noise(i, 5) + 19 * sin(i + time * 0.23)
      // Wraps round as the page scrolls, leaving by one edge and returning by the other
      const span = height + 4 * dy
      const y = ((((height * noise(7, i) - scrolled * SURFACE + 4 * dy) % span) + span) % span) - 4 * dy
      const size = 4 + round(12 * noise(4, i))
      for (let row = 0; row < 4; row++) {
        const wave = sin(time * 0.63 + row * 0.76 + i)
        ink(x + wave * 15, y + dy * row, '_'.repeat(size - row), 0.04 + wave * 0.025)
      }
    }
    for (const ring of ripples) {
      const t = time - ring.start
      const r = ringRadius(ring)
      grid(ring.x, ring.y, r + dx, r + dy, (x, y, u, v) => {
        const d = abs(hypot(u, v * 1.3) - r)
        if (d < dy * 0.58) {
          ink(x, y, abs(v) > abs(u) * 0.5 ? '-' : '.', 0.6 * (1 - t / RIPPLE_SECONDS) * (1 - d / dy))
        }
      })
    }
    while (ripples.length && time - ripples[0].start > RIPPLE_SECONDS) ripples.shift()
  }

  /** `angle` is where the pad's notch points */
  function lily(atX: number, atY: number, size: number, angle: number, flower: boolean) {
    const cx = atX + 5 * sin(time * 0.29 + angle)
    const cy = atY + 3 * cos(time * 0.35 + angle)
    const r = unit * size
    if (cy + r < 0 || cy - r > height) return
    // Fade whatever is under the pad, all but the notch, so a koi passing below doesn't tangle with its characters
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = 0.75
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.ellipse(cx, cy, r, r / 1.08, 0, angle + 0.2, angle - 0.2 + 2 * PI)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    grid(cx, cy, r * 1.1, r, (x, y, u, v) => {
      const a = atan2(v * 1.08, u)
      const d = hypot(u, v * 1.08) / r + 0.025 * cos(5 * a) + 0.012 * sin(13 * a)
      if (d > 1 || cos(a - angle) > 0.979 + d * 0.008) return
      const rim = d > 0.939
      const vein = abs(sin((a - angle) * 8 + 0.46 * d)) < 0.17
      const glint = 0.5 + 0.5 * cos(a + 2.5)
      const symbol = rim ? 'o' : vein ? '+' : '.,:-=+o%O'[round((0.5 + 0.5 * cos(6 * a + d)) * glint * 6 + 2 * noise(round(u / dx), round(v / dy)))]
      ink(x, y, symbol, (rim ? 0.27 : vein ? 0.21 : 0.13) + glint * 0.2)
    })
    if (!flower) return
    grid(cx + r * 0.28, cy + r * 0.26, r * 0.39, r * 0.36, (x, y, u, v) => {
      const a = atan2(v, u)
      const d = hypot(u, v * 1.16) / r
      if (d < 0.09) ink(x, y, '@', 0.95)
      else if (d < 0.25 + 0.096 * cos(8 * a)) ink(x, y, d < 0.2 ? 'O' : 'o', 1.19 - 2 * d)
      else if (d < 0.24 + 0.075 * sin(9 * a)) ink(x, y, '+', 0.5)
    })
  }

  /** Pads framing the first and last screens, and one every so often down the margins in between */
  function pads() {
    const offset = scrolled * SURFACE
    const end = scrollEnd * SURFACE
    for (const { x, y, size, angle, flower } of PADS) lily(x * width, y * height - offset, size, angle, flower)
    // Too short a page for a second set to clear the first
    if (end < height * 1.2) return
    for (const { x, y, size, angle, flower } of PADS) {
      lily((1 - x) * width, y * height + end - offset, size, PI - angle, flower)
    }
    for (let i = 0, y = 1.3 * height; y < end - 0.25 * height; i++, y += 0.7 * height) {
      const margin = 0.04 + 0.08 * noise(i, 3)
      lily((i % 2 ? margin : 1 - margin) * width, y - offset, 0.18 + 0.1 * noise(i, 8), 6 * noise(i, 11), noise(i, 5) > 0.4)
    }
  }

  /** Which way a point on the body faces, relative to the lap. It repeats what the head did a moment ago. */
  function headingAt({ heading, trail }: Koi, t: number) {
    const when = time - BEND_SECONDS * flex(t)
    let later = { time, heading }
    for (let i = trail.length - 1; i >= 0; i--) {
      const sample = trail[i]
      if (sample.time <= when) {
        const span = later.time - sample.time
        return span > 0 ? sample.heading + ((later.heading - sample.heading) * (when - sample.time)) / span : sample.heading
      }
      later = sample
    }
    return later.heading
  }

  /** Where a koi's pivot is and which way it faces there. Laps are ellipses around the middle of the pond. */
  function pose(fish: Koi) {
    const { lap, orbit, drift } = fish
    const rx = width * orbit
    const ry = height * (orbit - 0.032)
    const along = atan2(ry * cos(lap), -rx * sin(lap))
    const direction = along + headingAt(fish, PIVOT)
    const stride = hypot(rx * sin(lap), ry * cos(lap))
    return {
      cx: width / 2 + rx * cos(lap) - drift * unit * sin(along),
      cy: height / 2 + ry * sin(lap) + drift * unit * cos(along),
      c: cos(direction),
      s: sin(direction),
      /** Direction of the lap itself */
      along,
      /** Pixels per radian of lap, on the lap itself */
      stride,
      /** How much the lap turns per radian of it */
      curve: (rx * ry) / stride ** 2,
      /** `stride` where the koi is: more outside the lap, less inside it */
      strideHere: max(0.3 * stride, stride - (drift * unit * rx * ry) / stride ** 2),
    }
  }

  /** Carry a koi up or down without it swimming */
  function carry(fish: Koi, distance: number) {
    const from = pose(fish)
    // The current gives out near the edge of the screen, so the koi can be seen struggling there rather than vanishing
    const beyond = 0.15 * unit * fish.size
    const room = distance < 0 ? from.cy + beyond : height + beyond - from.cy
    const x = from.cx
    const y = max(-beyond, min(height + beyond, from.cy + distance * clamp(room / (0.5 * unit))))

    // Its lap position becomes the nearest one to where it is now, and the rest is drift
    const rx = width * fish.orbit
    const ry = height * (fish.orbit - 0.032)
    const gap = (lap: number) => hypot(width / 2 + rx * cos(lap) - x, height / 2 + ry * sin(lap) - y)
    let step = PI / 24
    let lap = fish.lap
    for (let i = 0; i < 48; i++) if (gap(i * step) < gap(lap)) lap = i * step
    while (step > 1e-5) {
      step /= 2
      if (gap(lap + step) < gap(lap)) lap += step
      else if (gap(lap - step) < gap(lap)) lap -= step
    }
    const along = atan2(ry * cos(lap), -rx * sin(lap))
    fish.lap = lap
    fish.drift = (cos(along) * (y - height / 2 - ry * sin(lap)) - sin(along) * (x - width / 2 - rx * cos(lap))) / unit

    // Headings are relative to the lap, so they shift by as much as its direction did
    const shift = atan2(sin(from.along - along), cos(from.along - along))
    fish.heading += shift
    for (const sample of fish.trail) sample.heading += shift
    // Carried far enough round, going the other way about is the shorter turn
    if (abs(fish.heading - fish.facing) > 0.75 * PI) {
      const halves = round(fish.heading / PI)
      fish.facing = halves * PI
      fish.way = halves % 2 ? -1 : 1
    }
  }

  /** Points down the middle of the body from just ahead of the nose to just past the tail, each with the facing of the stretch after it */
  function spine(fish: Koi) {
    const { cx, cy, along } = pose(fish)
    const step = SPINE_STEP * unit * fish.size
    const points: { x: number; y: number; c: number; s: number; t: number }[] = []
    let x = 0
    let y = 0
    for (let i = SPINE_FROM; i <= SPINE_TO; i++) {
      const t = i * SPINE_STEP
      const facing = along + headingAt(fish, t + SPINE_STEP / 2) + fish.lean * (flex(PIVOT) - flex(t + SPINE_STEP / 2))
      const c = cos(facing)
      const s = sin(facing)
      points.push({ x, y, c, s, t })
      x -= c * step
      y -= s * step
    }
    // Built from the nose back, then moved so the pivot is where the koi is
    const pivot = points[round(PIVOT / SPINE_STEP) - SPINE_FROM]
    const shiftX = cx - pivot.x
    const shiftY = cy - pivot.y
    for (const point of points) {
      point.x += shiftX
      point.y += shiftY
    }
    return points
  }

  /** 0 when straight, 1 when curled into a C */
  const bent = (fish: Koi) => min(1, abs(fish.curl) / 1.4)

  /** Cruising speed multiplier that spaces out koi swimming together: the one in front pulls ahead, the one behind hangs back */
  function spacing(fish: Koi) {
    const { cx, cy, c, s } = pose(fish)
    let factor = 1
    for (const other of school) {
      if (other === fish || other.way !== fish.way) continue
      const { cx: x, cy: y } = pose(other)
      const close = 1 - hypot(x - cx, y - cy) / (ELBOW_ROOM * unit)
      if (close > 0) factor += 0.6 * close * ((x - cx) * c + (y - cy) * s > 0 ? -1 : 1)
    }
    return max(0.3, factor)
  }

  function swim(fish: Koi, dt: number) {
    // The head leads: towards its facing, and back to the lap while off it. When settled this is plain cruising.
    const goal = fish.facing - fish.way * Math.atan(fish.drift / 0.8)
    const wanted = max(-TURN_RATE, min(TURN_RATE, (goal - fish.heading) * 4))
    fish.turnRate += (wanted - fish.turnRate) * (1 - Math.exp(-9 * dt))
    fish.heading += fish.turnRate * dt
    fish.trail.push({ time, heading: fish.heading })
    while (fish.trail.length > 2 && fish.trail[1].time < time - BEND_SECONDS) fish.trail.shift()

    const curl = headingAt(fish, 0) - headingAt(fish, 1)
    const straightened = max(0, abs(fish.curl) - abs(curl))
    fish.curl = curl

    // Off its lap it hurries back, easing off as it gets close, but only once it points homewards. A scroll also
    // leaves it rushing for a while, which carries on round the lap after it has caught up.
    const heading = headingAt(fish, PIVOT)
    const homewards = max(0, -Math.sign(fish.drift) * sin(heading))
    const away = abs(fish.drift)
    const hurry = max(
      clamp((away - HURRY_FROM) / (FLAT_OUT_FROM - HURRY_FROM)) * homewards,
      clamp(fish.rush / EASE_OFF) * (1 - clamp((away - TURN_WIDTH) / 0.3) * (1 - homewards)),
    )
    fish.rush = max(0, fish.rush - dt)
    // Quick to start trying, slower to stop
    fish.effort += (hurry - fish.effort) * (1 - Math.exp(-(hurry > fish.effort ? 7 : 2.5) * dt))

    // Effort builds speed up; without it, drag takes the speed off, hardest when fast, and the koi glides
    const sprint = SPRINT * fish.effort
    if (sprint > fish.dash) fish.dash += (sprint - fish.dash) * (1 - Math.exp(-3 * dt))
    else fish.dash = max(sprint, fish.dash * Math.exp(-(0.5 + 0.9 * fish.dash) * dt))

    // Curling up costs speed; straightening out again is a kick that drives it off
    fish.dash = max(fish.dash, min(TOP_KICK, fish.dash + KICK * straightened))
    fish.effort = min(1, fish.effort + KICK_EFFORT * straightened)

    // Each stroke of the tail, one to either side per beat, gives a push
    const surge = 1 + 0.2 * fish.effort * sin(2 * fish.beat)
    const { stride, strideHere, curve } = pose(fish)
    const cruise = fish.speed * spacing(fish) * stride
    const extra = fish.dash * surge * unit * fish.size
    const distance = (cruise + extra) * (1 - 0.7 * bent(fish)) * dt
    fish.drift += (distance * sin(heading)) / unit
    fish.lap += (distance * cos(heading)) / strideHere
    fish.beat += (2.55 + fish.kind * 0.22) * (1 + BEAT_GAIN * fish.effort) * dt

    // At speed the body follows the curve of the lap. Cruising is slow enough for it not to show.
    const lean = max(-MAX_LEAN, min(MAX_LEAN, ((extra * cos(heading)) / strideHere) * curve * BEND_SECONDS))
    fish.lean += (lean - fish.lean) * (1 - Math.exp(-6 * dt))
  }

  /** Whether a koi can turn towards the outside of the pond without leaving it */
  function roomOutside(fish: Koi) {
    const { cx, cy } = pose({ ...fish, drift: fish.drift - TURN_WIDTH })
    return cx > 0 && cx < width && cy > 0 && cy < height
  }

  /** Turn a koi round if a ripple has just reached it, away from the side it came from where there is room */
  function startle(fish: Koi) {
    const { cx, cy, c, s } = pose(fish)
    const length = unit * fish.size
    for (const ring of ripples) {
      if (ring.met.has(fish) || time - ring.start > STARTLING_SECONDS) continue
      const ahead = (ring.x - cx) * c + (ring.y - cy) * s
      const beside = (ring.y - cy) * c - (ring.x - cx) * s
      // Distance to the spine, less half the body's width
      const gap = hypot(ahead - max(-0.39 * length, min(0.36 * length, ahead)), beside) - 0.1 * length
      if (gap > ringRadius(ring)) continue
      ring.met.add(fish)
      // One already mid-turn keeps going rather than flipping back
      if (abs(fish.heading - fish.facing) > PI / 2) continue
      fish.way = fish.way > 0 ? -1 : 1
      // Positive drift is towards the middle. Repeated clicks must not push a koi off the pond or across it.
      let inwards = beside > 0 === fish.way > 0
      if (!roomOutside(fish)) inwards = true
      else if (fish.drift > TURN_WIDTH) inwards = false
      fish.facing += inwards === fish.way > 0 ? -PI : PI
    }
  }

  function drawKoi(fish: Koi) {
    const { kind, lap, beat, curl, effort } = fish
    const length = unit * fish.size
    const depth = 0.81 + 0.15 * cos(lap * 3 + kind)
    const curled = bent(fish)
    // The stroke widens with effort, and goes quiet while the body is curled and while it glides
    const glide = clamp(1.3 * (fish.dash / SPRINT - effort))
    const stroke = (1 + 0.5 * effort) * (1 - 0.75 * curled) * (1 - 0.7 * glide)
    const least = BEHIND_TEXT + RUSH_GLOW * effort
    const mark = (x: number, y: number, char: string, color: string, opacity: number) =>
      glyph(x, y, char, color, 1 - (1 - clamp(opacity)) * palette.fade, least)
    // Swimming hard, the whole body works and the head swings against the tail
    const sway = 0.012 + 0.02 * effort
    const points = spine(fish)
    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    const left = min(...xs)
    const right = max(...xs)
    const top = min(...ys)
    const bottom = max(...ys)
    const reach = (REACH + 0.09 * effort) * length
    grid((left + right) / 2, (top + bottom) / 2, (right - left) / 2 + reach, (bottom - top) / 2 + reach, (x, y) => {
      // Nearest point on the spine: the closest joint first, then the stretch on either side of it
      let nearest = 0
      let best = Infinity
      for (let i = 0; i < points.length; i++) {
        const d = (x - points[i].x) ** 2 + (y - points[i].y) ** 2
        if (d < best) {
          best = d
          nearest = i
        }
      }
      if (best > (reach * 1.1) ** 2) return
      best = Infinity
      // t runs from nose to tail; lateral is the signed distance from the spine. Both are fractions of the length.
      let t = 0
      let lateral = 0
      for (let i = max(0, nearest - 1); i <= min(nearest, points.length - 2); i++) {
        const point = points[i]
        const u = (x - point.x) / length
        const v = (y - point.y) / length
        const back = max(0, min(SPINE_STEP, -(u * point.c + v * point.s)))
        const d = hypot(u + back * point.c, v + back * point.s)
        if (d >= best) continue
        best = d
        t = point.t + back
        lateral = v * point.c - u * point.s > 0 ? d : -d
      }
      if (t < 0 || t > 1.03) return
      // The swimming stroke, a wave that grows towards the tail
      const side = lateral - stroke * 0.15 * t * t * sin(beat - 6.1 * t) - sway * cos(beat - 4 * t)
      const b = abs(side)
      const grain = noise(round(t * 60), round(side * 43))
      const alpha = depth * (0.72 + 0.28 * grain)
      const fin = side > 0 ? '/' : '\\'

      // Tail
      if (t >= 0.75) {
        const f = (t - 0.75) / 0.25
        const spread = 0.019 + 0.116 * f
        if (b < spread && f < 0.68 + (0.35 * b) / spread && b > (f - 0.59) * 0.17) {
          mark(x, y, grain < 0.2 ? '|' : fin, kind === 1 ? palette.goldFin : palette.fin, alpha * (0.63 - 0.27 * f))
        }
        return
      }

      // Side fins, outside the body outline
      const p = t / 0.75
      const half = 0.021 + 0.124 * Math.sqrt(4 * p * (1 - p)) * (1 - p) ** 0.86
      const edge = b / half
      if (edge > 1) {
        const wing = (t - 0.19) / 0.216
        // The fin inside a turn flares to brake and pivot on, the outer one folds, and both tuck in for the kick
        const flare = (1 + curled * (side > 0 === curl > 0 ? 0.45 : -0.3)) * (1 - 0.5 * effort)
        if (wing > 0 && wing < 1 && b < half + 0.104 * flare * sin(wing * PI) ** 0.65 && b > half + 0.125 * max(0, wing - 0.46)) {
          mark(x, y, grain < 0.22 ? '|' : fin, palette.fin, alpha * (0.53 - 0.2 * wing))
        } else if (t > 0.48 && t < 0.61 && b < half + 0.04 * sin((t - 0.48) * 24)) {
          mark(x, y, fin, palette.fin, alpha * 0.4)
        }
        return
      }

      // Eyes
      if (hypot(t - 0.076, b - 0.065) < 0.016) {
        mark(x, y, '@', palette.eye, 1)
        return
      }

      // Scales
      const spots =
        sin(t * 31 + kind * 7 + sin(side * 35) * 1.4) + 0.54 * cos(t * 60 - side * 29) + 0.26 * sin(side * 70 + t * 24)
      const patch = kind !== 1 && (spots > 0.08 + edge * 0.45 || hypot(t - 0.097, side) < 0.056)
      const shaded = kind === 2 && !patch && spots < -0.21
      const tone = kind === 1 || patch ? palette.patches[kind] : shaded ? palette.shade : palette.body
      const light = 1 - 0.36 * edge - 0.14 * t
      const char = 'o0O%#@'[round(clamp(0.7 * grain + light - 0.69) * 5)]
      mark(x, y, char, tone[edge > EDGE ? 1 : 0], alpha * light * (patch ? 1.19 : 1))
    })
  }

  return {
    /** Sizes are in CSS pixels; the canvas itself must already be `ratio` times larger. Resizing a canvas resets its state, so all of it is set here. */
    resize(nextWidth: number, nextHeight: number, ratio: number) {
      width = nextWidth
      height = nextHeight
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      unit = min(width * 0.42, height * 0.39, max(240, width * 0.222))
      dx = max(4.2, unit / 58)
      dy = dx * 1.55
      shore = max(48, min(110, width * 0.08))
      // JetBrains Mono advances 0.6em, so this fills the cell exactly
      font = `${dx / 0.6}px ${POND_FONT}, monospace`
      ctx.font = font
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
    },
    setPalette(next: Palette) {
      palette = next
    },
    /** The text on the page */
    setAreas(next: readonly Area[]) {
      areas = next
    },
    /** Follow the page to `y`, of at most `end`. `current` carries the koi with the water; without it they keep their place on screen. */
    scroll(y: number, end: number, current: boolean) {
      const distance = scrolled - y
      scrolled = y
      scrollEnd = end
      if (!distance || !current) return
      for (const fish of school) {
        carry(fish, distance * CURRENT[fish.kind])
        fish.rush = min(LONGEST_RUSH, fish.rush + (RUSH_PER_SCREEN * abs(distance)) / height)
      }
      for (const ring of ripples) ring.y += distance * SURFACE
    },
    save: (): SavedKoi[] => school.map(({ way, lap, beat, drift, dash }) => ({ way, lap, beat, drift, dash })),
    restore(saved: readonly SavedKoi[]) {
      school.forEach((fish, i) => {
        const facing = saved[i].way > 0 ? 0 : PI
        Object.assign(fish, saved[i], { heading: facing, facing, turnRate: 0, trail: [], curl: 0, effort: 0, rush: 0, lean: 0 })
      })
    },
    /** Whether a koi is moving fast enough to look choppy at the usual frame rate */
    rushing: () => school.some((fish) => fish.dash > 0.25),
    advance(seconds: number) {
      time += seconds
      for (const fish of school) {
        startle(fish)
        swim(fish, seconds)
      }
    },
    addRipple(x: number, y: number) {
      if (ripples.length >= MAX_RIPPLES) ripples.shift()
      ripples.push({ x, y, start: time, met: new Set() })
    },
    paint() {
      ctx.clearRect(0, 0, width, height)
      visibleAreas = areas.filter(({ top, bottom }) => bottom - scrolled > -shore && top - scrolled < height + shore)
      water()
      ctx.font = `${palette.weight} ${font}`
      school.forEach(drawKoi)
      ctx.font = font
      pads()
    },
  }
}
