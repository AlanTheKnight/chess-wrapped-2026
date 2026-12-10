// Background "field art": a soft intensity field (0 = ground, 1 = hottest core) mapped through the theme's
// eight-stop ramp, drawn at low resolution and blurred up. Field formulas follow the ones measured in
// "Wrapped '26 Study" (github.com/Dhaiwat10/spotify-wrapped-design-language), adapted to TypeScript.
// Coordinates are points on the 402 x 874 frame; t is seconds.

export type FieldKind = 'arcs' | 'rings' | 'blobs' | 'fan'
type Field = (x: number, y: number, t: number) => number

const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
function smooth(a: number, b: number, v: number) {
  v = clamp((v - a) / (b - a), 0, 1)
  return v * v * (3 - 2 * v)
}

function arcs(): Field {
  const period = 0.078, curve = 0.67, cycle = 5.4, birth = 0.18, hot = 0.32
  return (X, Y, t) => {
    const x = X / 402 - 0.5
    const y = Y / 874 - 0.5
    const d = Math.abs(y)
    const v = d + curve * x * x
    if (v < birth) return 0
    const half = 1.2 * v - 0.13
    const lobe = 1 - smooth(half * 0.55, half * 1.1, Math.abs(x))
    const heat = smooth(birth, birth + hot, v)
    const wave = 0.5 + 0.5 * Math.cos(TAU * (v / period - t / cycle))
    const haze = smooth(0.43, 0.52, d) * 0.3
    return clamp(Math.max(lobe * heat * (0.1 + 0.9 * wave * (0.3 + 0.62 * heat)), haze * (0.6 + 0.4 * wave)), 0, 1)
  }
}

interface Ring { x: number; y: number; r: number; w: number; fill?: boolean; ripple: number; amp: number }
function rings(): Field {
  const shapes: Ring[] = [
    { x: 40, y: -650, r: 850, w: 105, ripple: 0.1, amp: 1 },
    { x: 480, y: 990, r: 400, w: 70, fill: true, ripple: 0.16, amp: 1 },
    { x: -40, y: 900, r: 120, w: 90, fill: true, ripple: 0, amp: 0.2 },
    { x: 200, y: -120, r: 110, w: 90, fill: true, ripple: 0, amp: 0.2 },
  ]
  return (X, Y, t) => {
    let v = 0
    for (const s of shapes) {
      const d = Math.hypot(X - s.x, Y - s.y)
      const u = (d - s.r) / s.w
      let a: number
      if (s.fill) a = 0.86 * (1 - smooth(-1, 0, u)) + 0.14 * (1 - smooth(-2.2, -1, u))
      else {
        if (Math.abs(u) > 1) continue
        a = 0.86 * (1 - smooth(0.5, 1, Math.abs(u))) + 0.14 * Math.exp(-u * u * 14)
      }
      if (s.ripple) a *= 1 - s.ripple + s.ripple * (0.5 + 0.5 * Math.cos(TAU * ((d - 24 * t) / 72)))
      a *= s.amp
      if (a > v) v = a
    }
    return v
  }
}

function blobs(): Field {
  const shapes = [
    { x: 20, y: 185, rx: 300, ry: 135, rot: -0.44, amp: 1.05 }, { x: 205, y: 70, rx: 300, ry: 115, rot: -0.38, amp: 0.9 },
    { x: 385, y: -10, rx: 260, ry: 110, rot: -0.3, amp: 0.8 }, { x: 10, y: 665, rx: 300, ry: 120, rot: 0.42, amp: 0.85 },
    { x: 185, y: 775, rx: 340, ry: 135, rot: 0.46, amp: 1.1 }, { x: 360, y: 868, rx: 300, ry: 130, rot: 0.3, amp: 1 },
    { x: -10, y: 890, rx: 220, ry: 160, rot: 0, amp: 0.4 },
  ].map((s, i) => ({ ...s, c: Math.cos(s.rot), n: Math.sin(s.rot), ph: i * 1.9 }))
  return (X, Y, t) => {
    let v = 0
    const w = (TAU * t) / 9.2
    X += 20 * Math.sin(Y / 64 + w * 0.5)
    Y += 16 * Math.sin(X / 52 - w * 0.4)
    for (const p of shapes) {
      const ox = 7 * Math.sin(w + p.ph), oy = 5 * Math.cos(w * 0.8 + p.ph)
      const dx = X - p.x - ox * p.c + oy * p.n, dy = Y - p.y - ox * p.n - oy * p.c
      const u = (dx * p.c + dy * p.n) / p.rx, q = (-dx * p.n + dy * p.c) / p.ry, e = u * u + q * q
      if (e < 1) v += (p.amp * (1 - Math.sqrt(e))) ** 3
    }
    v = Math.min(1, Math.cbrt(v))
    return v * v * (3 - 2 * v)
  }
}

function fan(): Field {
  const pitch = 112, lean = 0.5, cycle = 5.4, top = 690, depth = 175
  return (X, Y, t) => {
    let h = (Y - (top - 0.17 * X)) / depth
    if (h <= 0) return 0
    if (h > 1) h = 1
    const stripe = 0.5 + 0.5 * Math.cos(TAU * ((X + lean * (874 - Y)) / pitch - t / cycle))
    const v = Math.pow(h, 0.8) * (0.16 + 0.84 * stripe) - (1 - stripe) * 0.25 * (1 - h)
    return clamp(v, 0, 1)
  }
}

export const FIELDS: Record<FieldKind, () => Field> = { arcs, rings, blobs, fan }

const STOPS = [0, 0.1, 0.24, 0.38, 0.48, 0.58, 0.72, 0.88, 1]

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.trim().replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** 256-entry colour lookup from --ground and --ramp-1..8 as computed on `el`. */
export function buildLut(el: Element): Uint8ClampedArray {
  const cs = getComputedStyle(el)
  const cols = ['--ground', ...Array.from({ length: 8 }, (_, i) => `--ramp-${i + 1}`)].map((v) =>
    rgb(cs.getPropertyValue(v) || '#1c1c1c'),
  )
  const lut = new Uint8ClampedArray(256 * 3)
  for (let i = 0; i < 256; i++) {
    const p = i / 255
    let k = 0
    while (k < STOPS.length - 2 && p > STOPS[k + 1]) k++
    const f = clamp((p - STOPS[k]) / (STOPS[k + 1] - STOPS[k]), 0, 1)
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = cols[k][c] + (cols[k + 1][c] - cols[k][c]) * f
  }
  return lut
}
