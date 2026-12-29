import { type PointerEvent, useRef } from 'react'
import type { Field } from '../lib/pure/calculator'
import { dividerSuffixes, partAt } from '../lib/pure/swipeStep'

/** Finger travel for one step, and the faster rate for a quick flick. */
const PX_PER_STEP = 14
const FAST_PX_PER_MS = 0.8
const FAST_GAIN = 4
/** Movement below this is a tap, not a slide. */
const SLOP_PX = 6

interface Drag {
  pointerId: number
  field: Field
  part: number
  startY: number
  y: number
  at: number
  travel: number
  sliding: boolean
}

interface SwipeHandlers {
  onStart: (field: Field) => void
  onStep: (field: Field, part: number, steps: number) => void
  onEnd: (field: Field) => void
}

/** The part of the right-aligned number under the pointer, measured with the input's own font. */
function partUnder(field: Field, input: HTMLInputElement, clientX: number): number {
  const style = getComputedStyle(input)
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return 0
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const width = (text: string) => context.measureText(text).width
  const right = input.getBoundingClientRect().right - (parseFloat(style.paddingRight) || 0)
  const dividers = dividerSuffixes(field, input.value || input.placeholder).map(
    (d) => width(d.after) + width(d.separator) / 2,
  )
  return partAt(right - clientX, dividers)
}

/** Slide a number up to raise it, down to lower it. A tap still focuses the input, so a real keyboard works. */
export function useSwipeDigits({ onStart, onStep, onEnd }: SwipeHandlers) {
  const drag = useRef<Drag | null>(null)

  const finish = (event: PointerEvent<HTMLInputElement>) => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    drag.current = null
    if (current.sliding) onEnd(current.field)
  }

  return (field: Field) => ({
    onPointerDown: (event: PointerEvent<HTMLInputElement>) => {
      // Chromium still sends pointer events to a disabled input, and the result must not be slid.
      if (event.button !== 0 || drag.current || event.currentTarget.disabled) return
      event.currentTarget.setPointerCapture?.(event.pointerId)
      drag.current = {
        pointerId: event.pointerId,
        field,
        part: partUnder(field, event.currentTarget, event.clientX),
        startY: event.clientY,
        y: event.clientY,
        at: event.timeStamp,
        travel: 0,
        sliding: false,
      }
    },
    onPointerMove: (event: PointerEvent<HTMLInputElement>) => {
      const current = drag.current
      if (!current || current.pointerId !== event.pointerId) return
      if (!current.sliding) {
        if (Math.abs(event.clientY - current.startY) < SLOP_PX) return
        current.sliding = true
        onStart(current.field)
      }
      const moved = current.y - event.clientY
      const speed = Math.abs(moved) / Math.max(1, event.timeStamp - current.at)
      current.y = event.clientY
      current.at = event.timeStamp
      current.travel += moved * (speed > FAST_PX_PER_MS ? FAST_GAIN : 1)
      const steps = Math.trunc(current.travel / PX_PER_STEP)
      if (steps === 0) return
      current.travel -= steps * PX_PER_STEP
      onStep(current.field, current.part, steps)
    },
    onPointerUp: finish,
    onPointerCancel: finish,
  })
}
