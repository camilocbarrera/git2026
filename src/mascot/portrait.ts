import { bodyPaint, COLUMNS, EMOTE, emotePaint, FLAG, flagPaint, ROWS, type Emote, type Face, type Paint } from './sprite'

export type Portrait = { face: Face; emote?: Emote; flag?: boolean; sparks?: boolean }

export type Room = { left: number; right: number; top: number; floor: number }

const SPARKS = [
  [5, -6, -0.5, '#bfe0ff'],
  [8, -8, 0.4, '#f4f4f5'],
  [11, -5, -0.3, '#bfe0ff'],
  [14, -8, 0.5, '#f4f4f5'],
  [17, -6, 0.3, '#bfe0ff'],
] as const

const SPARKS_ABOVE = 8

const reach = (portrait: Portrait) => ({
  above: Math.max(
    portrait.flag ? -FLAG.top : 0,
    portrait.emote ? EMOTE.gap + emotePaint(portrait.emote).rows : 0,
    portrait.sparks ? SPARKS_ABOVE : 0,
  ),
  columns: portrait.flag ? FLAG.left + FLAG.columns : COLUMNS,
})

export const fitPortrait = (portrait: Portrait, room: Room, cell: number) => {
  for (const option of [portrait, { face: portrait.face }]) {
    const { above, columns } = reach(option)
    const left = Math.round((room.left + room.right - columns * cell) / 2)
    if (left >= room.left && left + columns * cell <= room.right && room.floor - (ROWS + above) * cell >= room.top) {
      return { portrait: option, left }
    }
  }
  return null
}

const fill = (ctx: CanvasRenderingContext2D, paint: Paint) => {
  for (const { fill: color, d } of paint) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d))
  }
}

export const paintPortrait = (ctx: CanvasRenderingContext2D, portrait: Portrait, left: number, floor: number, cell: number) => {
  ctx.save()
  ctx.translate(left, Math.round(floor - ROWS * cell))
  ctx.scale(cell, cell)
  if (portrait.flag) {
    ctx.save()
    ctx.translate(FLAG.left, FLAG.top)
    fill(ctx, flagPaint(1))
    ctx.restore()
  }
  fill(ctx, bodyPaint(portrait.face, 'stand'))
  if (portrait.sparks) {
    for (const [x, y, turn, color] of SPARKS) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(turn)
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 2)
      ctx.restore()
    }
  }
  if (portrait.emote) {
    const emote = emotePaint(portrait.emote)
    ctx.translate(EMOTE.left, -EMOTE.gap - emote.rows)
    fill(ctx, emote.paint)
  }
  ctx.restore()
}
