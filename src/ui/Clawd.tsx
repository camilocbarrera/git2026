import { useCallback, useEffect, useRef, useState } from 'react'
import { Companion, type Cue } from '../mascot/companion'
import { bodyPaint, COLUMNS, FLAG, ROWS } from '../mascot/sprite'

const KEY = 'git2026:clawd'

export const clawdShown = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

const remember = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    return
  }
}

export const useClawd = () => {
  const [on, setOn] = useState(clawdShown)
  const toggle = useCallback(() => {
    setOn((current) => {
      remember(!current)
      return !current
    })
  }, [])
  return { on, toggle }
}

export type ClawdCue = { id: string | number; act: Cue }

const SPARKS = [
  [8, -30, -1, 0],
  [22, 25, 1, 0.35],
  [36, -15, -0.5, 0.7],
  [50, 35, 0.5, 0.15],
  [64, -35, -1, 0.5],
  [78, 20, 1, 0.85],
  [30, 40, 0.5, 1.05],
  [58, -20, -0.5, 1.25],
] as const

export function Clawd({ cue, home, place }: { cue: ClawdCue; home: number; place: 'gate' | 'story' }) {
  const root = useRef<HTMLDivElement>(null)
  const companion = useRef<Companion | null>(null)

  useEffect(() => {
    const made = new Companion(root.current as HTMLDivElement, home)
    companion.current = made
    return () => {
      made.dispose()
      companion.current = null
    }
  }, [home])

  useEffect(() => {
    companion.current?.cue(cue.act)
  }, [cue.id, home])

  return (
    <div ref={root} className="clawd" data-place={place} aria-hidden>
      <span className="clawd-shadow" />
      <span className="clawd-sparks">
        {SPARKS.map(([at, turn, drift, delay]) => (
          <i
            key={at}
            style={{ '--at': `${at}%`, '--turn': `${turn}deg`, '--drift': drift, '--delay': `${delay}s` } as React.CSSProperties}
          />
        ))}
      </span>
      <span className="clawd-emote" />
      <div className="clawd-body">
        <svg className="clawd-flag" viewBox={`0 0 ${FLAG.columns} ${FLAG.rows}`} shapeRendering="crispEdges" />
        <svg className="clawd-sprite" viewBox={`0 0 ${COLUMNS} ${ROWS}`} shapeRendering="crispEdges" />
      </div>
    </div>
  )
}

const ICON = bodyPaint('neutral', 'stand')

export function ClawdToggle({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="mascot" aria-label={label} aria-pressed={on} title={label} onClick={onToggle}>
      <svg viewBox={`0 0 ${COLUMNS} ${ROWS}`} shapeRendering="crispEdges" aria-hidden>
        {ICON.map(({ fill, d }) => (
          <path key={d} fill={fill} d={d} />
        ))}
      </svg>
    </button>
  )
}
