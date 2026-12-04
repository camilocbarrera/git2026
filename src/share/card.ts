import { createRendererFromJSON } from 'shaders/core'
import { fitPortrait, paintPortrait, type Portrait } from '../mascot/portrait'
import { bottomOf, type Op } from '../render/layout'
import { paintFooter, paintOps, paintStillBackdrop } from '../render/paint'
import { CARD, type Palette } from '../render/theme'
import { Echo } from '../scene/echo'
import { scenePreset } from '../scene/preset'

const MOMENT = 6
const CLAWD = { cell: 5, floor: CARD.footer + 16, side: 28, clearance: 18 }

export type CardInput = { ops: Op[]; palette: Palette; handle: string; year: number; name: string; clawd?: Portrait }

const surface = () => {
  const canvas = document.createElement('canvas')
  canvas.width = CARD.width
  canvas.height = CARD.height
  return canvas
}

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the card'))), 'image/png'),
  )

const shaderFrame = async (palette: Palette): Promise<ImageBitmap | null> => {
  const canvas = surface()
  const renderer = createRendererFromJSON(scenePreset(palette), { components: [Echo] })
  try {
    await renderer.initialize(canvas)
    if (renderer.getFailureReason()) return null
    await renderer.renderFrame({ deltaSeconds: MOMENT, waitForGpu: false })
    return await createImageBitmap(await toBlob(canvas))
  } catch {
    return null
  } finally {
    renderer.dispose()
  }
}

export const renderCard = async ({ ops, palette, handle, year, clawd }: CardInput): Promise<Blob> => {
  const canvas = surface()
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const frame = await shaderFrame(palette)
  if (frame) ctx.drawImage(frame, 0, 0, CARD.width, CARD.height)
  else paintStillBackdrop(ctx, palette)
  frame?.close()
  paintOps(ctx, ops, palette)
  const footer = paintFooter(ctx, palette, handle, year)
  const room = { left: footer.left + CLAWD.side, right: footer.right - CLAWD.side, top: bottomOf(ops) + CLAWD.clearance, floor: CLAWD.floor }
  const fitted = clawd && fitPortrait(clawd, room, CLAWD.cell)
  if (fitted) paintPortrait(ctx, fitted.portrait, fitted.left, CLAWD.floor, CLAWD.cell)
  return toBlob(canvas)
}

export const shareCard = async (input: CardInput): Promise<'shared' | 'saved'> => {
  const blob = await renderCard(input)
  const file = new File([blob], `git2026-${input.name}.png`, { type: 'image/png' })
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'
    }
  }
  const url = URL.createObjectURL(file)
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'saved'
}
