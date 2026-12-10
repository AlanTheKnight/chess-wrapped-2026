// Draws the player card as a 1080 x 1920 PNG (Instagram story size) straight onto a canvas, so there is no
// screenshot library and fonts, colours and layout match the on-screen card. Content stays inside the
// safe area (roughly y 250 to 1670) that story apps leave free of their own buttons.
import { BRAND, siteHost } from './brand'
import { backdropPieces, cardStats, LOGO_KNIGHT, personaPiece } from '../story/card'
import type { Piece } from './pieces'
import { buildLut, FIELDS } from '../w26/field'
import type { WrappedStats } from './stats'

const W = 1080
const H = 1920
const K = 2.4 // card scale: the 325 x 455 card becomes 780 x 1092
const CW = 325
const CH = 455
const CARD_X = (W - CW * K) / 2
const CARD_Y = 410

const KNIGHT =
  'M9 27h14v-2.6c0-2.9-1.2-5-2.6-7.3 2 .5 3.5.1 4.3-1.3l-5.5-8.5C18.3 5.9 16 4.8 14 4.8l-.7 2.6-2.5 1.9-2.2 5.6 2 1.2 3.4-2.7 1.6.3c-2.2 2.6-3.7 5.4-4.9 8.4z'
const PIECE_FONT = '"Noto Sans Symbols 2", "Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", serif'
const SPINE = 'M265.3 0 H325 V455 H285.6 V205 C285.6 187 265.3 188 265.3 170 Z'

const root = () => getComputedStyle(document.documentElement)
const css = (name: string, fallback = '#fff') => root().getPropertyValue(name).trim() || fallback

/** Shorthand with a width keyword: Archivo is a variable font, so "extra-condensed" is its 62% width. */
const font = (weight: number, stretch: string, px: number, family = 'Archivo') =>
  `${weight} ${stretch} ${px}px ${family}, sans-serif`

const STRETCH = /\b((?:ultra-|extra-|semi-)?(?:condensed|expanded))\s/
type Stretch = CanvasRenderingContext2D['fontStretch']

/** Safari ignores width keywords inside `ctx.font`, so pass the width through `ctx.fontStretch` instead. */
function setFont(ctx: CanvasRenderingContext2D, spec: string) {
  const m = spec.match(STRETCH)
  ctx.font = m ? spec.replace(STRETCH, '') : spec
  if ('fontStretch' in ctx) ctx.fontStretch = (m ? m[1] : 'normal') as Stretch
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous' // without CORS the canvas would be tainted and could not be exported
    const timer = setTimeout(() => resolve(null), 6000)
    img.onload = () => { clearTimeout(timer); resolve(img) }
    img.onerror = () => { clearTimeout(timer); resolve(null) }
    img.src = url
  })
}

function roundedPath(ctx: CanvasRenderingContext2D, w: number, h: number, [tl, tr, br, bl]: number[]) {
  ctx.beginPath()
  ctx.moveTo(tl, 0)
  ctx.arcTo(w, 0, w, tr, tr)
  ctx.arcTo(w, h, w - br, h, br)
  ctx.arcTo(0, h, 0, h - bl, bl)
  ctx.arcTo(0, 0, tl, 0, tl)
  ctx.closePath()
}

/** An elliptical radial gradient fading to transparent, like CSS `radial-gradient(rx ry at x y, color, transparent)`. */
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(rx, ry)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  const [r, gr, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
  g.addColorStop(0, color)
  g.addColorStop(1, `rgba(${r},${gr},${b},0)`)
  ctx.fillStyle = g
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

/** Separable box blur on RGBA bytes (alpha left alone). Three passes approximate a Gaussian. */
function blur(d: Uint8ClampedArray, w: number, h: number, r: number, passes = 3) {
  const clampi = (v: number, max: number) => (v < 0 ? 0 : v > max ? max : v)
  const run = (src: Uint8ClampedArray, dst: Uint8ClampedArray, len: number, lines: number, stride: number, lineStride: number) => {
    const div = 2 * r + 1
    for (let l = 0; l < lines; l++) {
      const base = l * lineStride
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let i = -r; i <= r; i++) sum += src[base + clampi(i, len - 1) * stride + c]
        for (let i = 0; i < len; i++) {
          dst[base + i * stride + c] = sum / div
          sum += src[base + clampi(i + r + 1, len - 1) * stride + c] - src[base + clampi(i - r, len - 1) * stride + c]
        }
      }
    }
  }
  const tmp = new Uint8ClampedArray(d.length)
  for (let p = 0; p < passes; p++) {
    run(d, tmp, w, h, 4, w * 4)
    run(tmp, d, h, w, w * 4, 4)
  }
  for (let i = 3; i < d.length; i += 4) d[i] = 255
}

function drawBackground(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = css('--ground', '#1c1c1c')
  ctx.fillRect(0, 0, W, H)

  // The same blurred, ramp-coloured field as the story pages, drawn small and scaled up (which blurs it).
  const rw = 360
  const rh = Math.round((rw * H) / W)
  const small = document.createElement('canvas')
  small.width = rw
  small.height = rh
  const sctx = small.getContext('2d')!
  const img = sctx.createImageData(rw, rh)
  const lut = buildLut(document.documentElement)
  const field = FIELDS.arcs()
  for (let y = 0; y < rh; y++)
    for (let x = 0; x < rw; x++) {
      const s = field(((x + 0.5) / rw) * 402, ((y + 0.5) / rh) * 874, 2.2)
      const k = (s <= 0 ? 0 : s >= 1 ? 255 : (s * 255) | 0) * 3
      const i = (y * rw + x) * 4
      img.data[i] = lut[k]
      img.data[i + 1] = lut[k + 1]
      img.data[i + 2] = lut[k + 2]
      img.data[i + 3] = 255
    }
  blur(img.data, rw, rh, 5) // about 15 px at full size, like the 6 px blur on the pages
  sctx.putImageData(img, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, 0, 0, W, H)

  // Film grain, as on the pages.
  const n = document.createElement('canvas')
  n.width = n.height = 256
  const nctx = n.getContext('2d')!
  const noise = nctx.createImageData(256, 256)
  for (let i = 0; i < noise.data.length; i += 4) {
    const v = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 26
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = v
    noise.data[i + 3] = 255
  }
  nctx.putImageData(noise, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  ctx.globalAlpha = 0.9
  ctx.fillStyle = ctx.createPattern(n, 'repeat')!
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

/** Faint white chess glyphs, each centred on its spot and turned. */
function drawPieces(ctx: CanvasRenderingContext2D, pieces: Piece[]) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  for (const p of pieces) {
    ctx.save()
    ctx.globalAlpha = p.opacity
    ctx.translate(p.x, p.y)
    ctx.rotate((p.rotate * Math.PI) / 180)
    ctx.font = `${p.size}px ${PIECE_FONT}`
    ctx.fillText(p.glyph, 0, 0)
    ctx.restore()
  }
  ctx.restore()
}

async function drawCard(ctx: CanvasRenderingContext2D, s: WrappedStats) {
  const c = (n: string) => css(n)
  const radii = [120, 12, 12, 12]

  // Soft drop shadow (shadow sizes ignore the transform, so they are pre-scaled).
  ctx.save()
  ctx.translate(CARD_X, CARD_Y)
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 28
  ctx.shadowOffsetX = 10
  ctx.shadowOffsetY = 12
  ctx.scale(K, K)
  roundedPath(ctx, CW, CH, radii)
  ctx.fillStyle = c('--card-indigo')
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(CARD_X, CARD_Y)
  ctx.scale(K, K)
  roundedPath(ctx, CW, CH, radii)
  ctx.clip()

  // Card face: a vertical wash with four glows over it, as in the CSS.
  const wash = ctx.createLinearGradient(0, 0, 0, CH)
  wash.addColorStop(0, c('--card-sky'))
  wash.addColorStop(0.26, c('--card-sky'))
  wash.addColorStop(0.44, c('--card-periwinkle'))
  wash.addColorStop(0.6, c('--card-indigo'))
  wash.addColorStop(0.78, c('--card-indigo'))
  wash.addColorStop(1, c('--card-violet'))
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, CW, CH)
  glow(ctx, CW * 0.92, CH * 0.04, 200, 150, c('--card-mint'))
  glow(ctx, CW * 0.22, 0, 230, 190, c('--card-gold'))
  glow(ctx, CW * 0.4, CH * 0.88, 260, 150, c('--card-violet'))
  glow(ctx, CW, CH, 150, 120, c('--card-teal'))

  // A faint board behind the avatar, 8 squares across, fading out by 56% of the height (as the CSS mask does).
  const sq = CW / 8
  const fade = ctx.createLinearGradient(0, 0, 0, CH * 0.56)
  fade.addColorStop(0, 'rgba(255,255,255,0.16)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = fade
  for (let r = 0; r * sq < CH * 0.56; r++)
    for (let f = 0; f < 8; f++) if ((f + r) % 2) ctx.fillRect(f * sq, r * sq, sq, sq)


  // Right-hand spine with the vertical lockup.
  const ink = c('--card-ink')
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fill(new Path2D(SPINE))

  ctx.save()
  ctx.translate(291, 46)
  ctx.rotate(Math.PI / 2)
  ctx.textBaseline = 'alphabetic'
  setFont(ctx, `italic ${font(800, 'extra-condensed', 33)}`)
  ctx.fillStyle = ink
  const wrapped = 'WRAPPED '
  ctx.fillText(wrapped, 0, 0)
  const wx = ctx.measureText(wrapped).width
  ctx.strokeStyle = ink
  ctx.lineWidth = 1.4
  ctx.strokeText('26', wx, 0)
  // Rotated 90°, the text's ascent points right: its ink spans x 291 - descent … 291 + ascent.
  const box = ctx.measureText(wrapped + '26')
  const lockupMid = 291 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2
  ctx.restore()

  // Site logo, centred on the lettering below it (measured, since canvas ignores the CSS font-size-adjust).
  ctx.save()
  ctx.translate(lockupMid - 12.5, 15.5)
  ctx.scale(25 / 32, 25 / 32)
  ctx.fillStyle = c('--lilac')
  ctx.beginPath()
  ctx.arc(16, 16, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = ink
  ctx.fill(new Path2D(LOGO_KNIGHT))
  ctx.restore()

  ctx.save()
  ctx.translate(306, 250)
  ctx.rotate(Math.PI / 2)
  setFont(ctx, font(900, 'expanded', 9.5))
  ctx.fillStyle = ink
  ctx.fillText(s.persona.name.toUpperCase(), 0, 0)
  ctx.restore()

  // Avatar ring + picture (or the knight when there is no picture, or it can't be exported).
  const px = 21.6, py = 21.4, size = 225, ring = 3.5
  const cx = px + size / 2, cy = py + size / 2
  ctx.save()
  const conic = typeof ctx.createConicGradient === 'function' ? ctx.createConicGradient(-Math.PI / 2, cx, cy) : null
  const stroke: CanvasGradient = conic ?? ctx.createLinearGradient(px, py, px + size, py + size)
  ;[[0, '#f9f8f6'], [0.25, '#3b3c3d'], [0.5, '#f9f8f6'], [0.75, '#7e726c'], [1, '#f9f8f6']].forEach(([o, col]) =>
    stroke.addColorStop(o as number, col as string),
  )
  ctx.fillStyle = stroke
  ctx.beginPath()
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, size / 2 - ring, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = ink
  ctx.fillRect(px, py, size, size)
  const avatar = s.avatar ? await loadImage(s.avatar) : null
  if (avatar) {
    const side = Math.min(avatar.width, avatar.height)
    ctx.drawImage(avatar, (avatar.width - side) / 2, (avatar.height - side) / 2, side, side, px, py, size, size)
  } else {
    ctx.translate(cx - 60, cy - 60)
    ctx.scale(120 / 32, 120 / 32)
    ctx.fillStyle = c('--card-name-from')
    ctx.fill(new Path2D(KNIGHT))
  }
  ctx.restore()

  // The persona's piece, a badge on the avatar ring.
  const bx = 213.6, by = 213.4
  ctx.beginPath()
  ctx.arc(bx, by, 21, 0, Math.PI * 2)
  ctx.fillStyle = c('--card-gold')
  ctx.fill()
  ctx.beginPath()
  ctx.arc(bx, by, 18.5, 0, Math.PI * 2)
  ctx.fillStyle = ink
  ctx.fill()
  ctx.save()
  ctx.font = `30px ${PIECE_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = c('--card-name-from')
  ctx.fillText(personaPiece(s.persona.name).glyph, bx, by - 1.5)
  ctx.restore()

  // Name, persona, rule and the six numbers.
  ctx.textBaseline = 'alphabetic'
  // Long usernames shrink to fit (down to 34 px) before they are cut off.
  const maxName = CW - 17.9 - 62
  let namePx = 52
  setFont(ctx, font(700, 'extra-condensed', namePx))
  while (namePx > 34 && ctx.measureText(s.username).width > maxName) setFont(ctx, font(700, 'extra-condensed', --namePx))
  let name = s.username
  while (name.length > 1 && ctx.measureText(name).width > maxName) name = name.slice(0, -1)
  if (name !== s.username) name = name.slice(0, -1) + '…'
  const grad = ctx.createLinearGradient(17.9, 0, 17.9 + maxName, 0)
  grad.addColorStop(0, c('--card-name-from'))
  grad.addColorStop(1, c('--card-name-to'))
  ctx.fillStyle = grad
  ctx.fillText(name, 17.9, 298)

  setFont(ctx, font(900, 'expanded', 11))
  ctx.fillStyle = c('--card-text')
  ctx.fillText(s.persona.name.toUpperCase(), 18, 325)

  // Checkered rule: two rows of 3 px squares.
  ctx.save()
  ctx.globalAlpha = 0.85
  ctx.fillStyle = c('--card-rule')
  for (let x = 0; x < 252.7; x += 3)
    for (let r = 0; r < 2; r++)
      if ((x / 3 + r) % 2) ctx.fillRect(16.6 + x, 333 + r * 3, Math.min(3, 252.7 - x), 3)
  ctx.restore()

  const cols = [16.9, 104.9, 192.9]
  cardStats(s).forEach((st, i) => {
    const x = cols[i % 3]
    const top = 350 + Math.floor(i / 3) * 52
    setFont(ctx, font(900, 'expanded', 9))
    ctx.fillStyle = c('--card-text')
    ctx.fillText(st.label.toUpperCase(), x, top + 8)
    setFont(ctx, font(700, 'extra-condensed', 28))
    ctx.fillText(st.value, x, top + 36)
  })

  // A little glitter.
  ;[[78, 9], [70, 17], [62, 26], [55, 33], [46, 41], [88, 30]].forEach(([gx, gy], i) => {
    ctx.fillStyle = i % 2 ? c('--card-gold') : '#fff'
    ctx.beginPath()
    ctx.arc((gx / 100) * CW, (gy / 100) * CH, 1.3, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.restore()
}

/** A dark fade so text stays readable over the art: 0 at `from`, full by `full`, held, then fading out at `end`. */
function scrim(ctx: CanvasRenderingContext2D, from: number, full: number, hold: number, alpha: number, end = hold) {
  const g = ctx.createLinearGradient(0, from, 0, end || full + 160)
  const top = end || full + 160
  const stop = (y: number) => Math.min(1, Math.max(0, (y - from) / (top - from)))
  const ground = css('--ground', '#1c1c1c')
  const [r, gr, b] = [1, 3, 5].map((i) => parseInt(ground.slice(i, i + 2), 16))
  const c = (a: number) => `rgba(${r},${gr},${b},${a})`
  g.addColorStop(0, c(0))
  g.addColorStop(stop(full), c(alpha))
  if (hold && end !== hold) g.addColorStop(stop(hold), c(alpha))
  g.addColorStop(1, hold && end !== hold ? c(0) : c(alpha))
  ctx.fillStyle = g
  ctx.fillRect(0, from, W, top - from)
}

function centered(ctx: CanvasRenderingContext2D, text: string, y: number, f: string, color: string, maxWidth = W - 160) {
  setFont(ctx, f)
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.fillText(text, W / 2, y, maxWidth)
  ctx.textAlign = 'left'
}

export async function renderCardImage(s: WrappedStats): Promise<Blob> {
  await Promise.all([
    document.fonts.load('700 40px Archivo'),
    document.fonts.load('900 40px Archivo'),
    document.fonts.load('450 40px Archivo'),
    document.fonts.load('400 30px Figtree'),
    document.fonts.ready,
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const key = css('--key')

  drawBackground(ctx)
  scrim(ctx, 215, 395, 0, 0.82) // behind the heading
  scrim(ctx, 1490, 1560, 1830, 0.86, 1950) // behind the text under the card
  drawPieces(ctx, backdropPieces(s.username, { x: CARD_X, y: CARD_Y, w: CW * K, h: CH * K }))
  await drawCard(ctx, s)

  centered(ctx, `Chess Wrapped ${s.year}`, 320, font(450, 'expanded', 44), key)
  const cardBottom = CARD_Y + CH * K
  centered(ctx, s.persona.name, cardBottom + 110, font(900, 'expanded', 60), key)
  centered(ctx, s.persona.line, cardBottom + 170, `400 36px Figtree, sans-serif`, key, W - 200)
  centered(ctx, siteHost, cardBottom + 250, font(450, 'expanded', 28), 'rgba(255,255,255,0.62)')
  centered(ctx, `made by ${new URL(BRAND.links[0]?.href ?? BRAND.repo).host}/${BRAND.author}`, cardBottom + 296, '400 26px Figtree, sans-serif', 'rgba(255,255,255,0.5)')

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not export the image'))), 'image/png'),
  )
}
