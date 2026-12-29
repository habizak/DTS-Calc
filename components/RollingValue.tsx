import type { Field } from '../lib/pure/calculator'
import { splitParts } from '../lib/pure/swipeStep'

export interface Roll {
  field: Field
  part: number
  /** The text shown before and after the step, as displayed. */
  from: string
  to: string
  up: boolean
  /** Counts steps, so each one restarts the animation. */
  id: number
}

/**
 * A drawn copy of the number, laid over its input for the length of one step, so that only the slid part rolls.
 * The input keeps the real value; this copy is hidden from screen readers and takes no touches.
 */
export function RollingValue({ roll }: { roll: Roll }) {
  const { separator, parts } = splitParts(roll.field, roll.to)
  const before = splitParts(roll.field, roll.from).parts
  return (
    <div className="ctds-value ctds-roll" aria-hidden="true">
      {parts.map((part, i) => (
        <span key={i} className="ctds-roll-part">
          {i > 0 && <span>{separator}</span>}
          {i === roll.part ? (
            <span className="ctds-roll-window">
              <span className="ctds-roll-sizer">{part}</span>
              <span key={roll.id} className={`ctds-roll-strip ${roll.up ? 'is-up' : 'is-down'}`}>
                <span>{roll.up ? before[i] : part}</span>
                <span>{roll.up ? part : before[i]}</span>
              </span>
            </span>
          ) : (
            <span>{part}</span>
          )}
        </span>
      ))}
    </div>
  )
}
