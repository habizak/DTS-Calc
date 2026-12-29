'use client'

import { Button, Icon, Segmented } from '@monoform/ui'
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useSwipeDigits } from '../hooks/useSwipeDigits'
import { useViewportLock } from '../hooks/useViewportLock'
import { type Roll, RollingValue } from './RollingValue'
import {
  type CalculatorAction,
  type CalculatorState,
  type Field,
  STORAGE_KEY,
  actionSaves,
  announcement,
  deriveView,
  initialState,
  loadState,
  reduce,
  serializeState,
} from '../lib/pure/calculator'
import { UNIT_LABELS, displayValue, stripDisplayPadding } from '../lib/pure/displayFormat'
import { stepValue } from '../lib/pure/swipeStep'

const PLACEHOLDERS: Record<Field, string> = { time: '00:00:00', distance: '00.00', speed: '00.00', pace: '00:00' }

const UNIT_OPTIONS = [
  { value: 'METRIC', label: 'Metric' },
  { value: 'IMPERIAL', label: 'Imperial' },
] as const

const TARGET_OPTIONS = [
  { value: 'TIME', label: 'Time' },
  { value: 'DISTANCE', label: 'Distance' },
  { value: 'SPEED', label: 'Speed' },
] as const

const DEBOUNCE_MS = 200
const LONG_PRESS_MS = 500
/** A little past the roll itself (--dur-s), then the real input shows again. */
const ROLL_HOLD_MS = 160

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Multi mode was removed (APP-242). Clear its two leftover keys once, on load. Never touches STORAGE_KEY. */
function clearRemovedModeKeys(): void {
  try {
    localStorage.removeItem('multi-pace-state')
    localStorage.removeItem('pace-mode')
  } catch {
    // Storage can be blocked; nothing to clean in that case.
  }
}

function writeSaved(state: CalculatorState): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeState(state))
  } catch {
    // Storage can be blocked. The calculator still works for this visit.
  }
}

/** Both unit names side by side, metric first. The unit not in use is dimmed and hidden from screen readers. */
function UnitLabel({ units, imperial }: { units: { metric: string; imperial: string }; imperial: boolean }) {
  return (
    <>
      <span className={imperial ? 'ctds-unit is-off' : 'ctds-unit'} aria-hidden={imperial || undefined}>
        {units.metric}
      </span>
      <span className={imperial ? 'ctds-unit' : 'ctds-unit is-off'} aria-hidden={!imperial || undefined}>
        {units.imperial}
      </span>
    </>
  )
}

/** The one screen. Markup and class names match the old index.html; the rules live in lib/pure. */
export default function PaceCalculator() {
  const [state, setState] = useState<CalculatorState>(initialState)
  const [ann, setAnn] = useState('')
  const stateRef = useRef(state)
  const lastAnn = useRef('')
  const computeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const appRef = useRef<HTMLDivElement>(null)
  const [roll, setRoll] = useState<Roll | null>(null)
  const rollTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rollCount = useRef(0)

  useViewportLock(appRef)

  /** Apply one user action: update state, save when the old screen saved, update the announcer. */
  const apply = useCallback((action: CalculatorAction) => {
    const next = reduce(stateRef.current, action)
    stateRef.current = next
    setState(next)
    if (actionSaves(action)) writeSaved(next)
    if (action.type === 'compute' || action.type === 'blur' || action.type === 'setUnit') {
      const message = announcement(next.values)
      if (message !== lastAnn.current) {
        lastAnn.current = message
        setAnn(message)
      }
    }
  }, [])

  const clearComputeTimer = useCallback(() => {
    if (computeTimer.current) clearTimeout(computeTimer.current)
    computeTimer.current = null
  }, [])

  // Saved values are read once on load, as before. Nothing is computed or written at that point.
  useEffect(() => {
    clearRemovedModeKeys()
    const loaded = loadState(readSaved())
    stateRef.current = loaded
    setState(loaded)
    return () => {
      clearComputeTimer()
      if (pressTimer.current) clearTimeout(pressTimer.current)
      if (rollTimer.current) clearTimeout(rollTimer.current)
    }
  }, [clearComputeTimer])

  const onEdit = (field: Field) => (event: ChangeEvent<HTMLInputElement>) => {
    setRoll(null) // A keystroke ends the roll at once (MOT-13).
    apply({ type: 'edit', field, value: stripDisplayPadding(field, event.target.value) })
    clearComputeTimer()
    computeTimer.current = setTimeout(() => apply({ type: 'compute' }), DEBOUNCE_MS)
  }

  const onBlur = (field: Field) => () => {
    clearComputeTimer()
    apply({ type: 'blur', field })
  }

  // Sliding goes through the same actions as typing: edit, then compute, then blur to tidy and save.
  const swipe = useSwipeDigits({
    onStart: (field) => {
      clearComputeTimer()
      // Tidy half-typed digits first, so the slide starts from the value they mean.
      apply({ type: 'blur', field })
    },
    onStep: (field, part, steps) => {
      const shown = () => displayValue(field, stateRef.current.values[field]) || PLACEHOLDERS[field]
      const from = shown()
      apply({ type: 'edit', field, value: stepValue(field, stateRef.current.values[field], part, steps) })
      apply({ type: 'compute' })
      const to = shown()
      if (from === to) return
      rollCount.current += 1
      setRoll({ field, part, from, to, up: steps > 0, id: rollCount.current })
      if (rollTimer.current) clearTimeout(rollTimer.current)
      rollTimer.current = setTimeout(() => setRoll(null), ROLL_HOLD_MS)
    },
    onEnd: (field) => apply({ type: 'blur', field }),
  })

  // Click clears the values; a long press (500 ms) does a factory reset. Same rules as before,
  // including that a release after the long press also clears (harmless: the values are empty).
  const startPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current)
    pressTimer.current = setTimeout(() => apply({ type: 'factoryReset' }), LONG_PRESS_MS)
  }
  const cancelPress = () => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current)
      pressTimer.current = null
    }
  }
  const releasePress = () => {
    if (pressTimer.current) {
      cancelPress()
      apply({ type: 'clear' })
    }
  }

  const view = deriveView(state)
  const fieldClass = (field: Field, name: string) =>
    `ctds-field ctds-field--${name} ${view.fields[field].isTarget ? 'is-target' : 'is-nontarget'}`
  /** The roll for this field, only while it still matches what the input holds. */
  const rollFor = (field: Field) =>
    roll?.field === field && roll.to === (displayValue(field, state.values[field]) || PLACEHOLDERS[field]) ? roll : null

  return (
    <div className="ctds-app" ref={appRef}>
      <header className="ctds-header">
        <span className="ctds-header-title">
          <span className="ctds-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 8 8" width="24" height="24" fill="currentColor" shapeRendering="crispEdges">
              <rect x="1" y="1" width="1" height="1" />
              <rect x="0" y="2" width="1" height="1" />
              <rect x="3" y="2" width="4" height="1" />
              <rect x="1" y="3" width="1" height="1" />
              <rect x="6" y="4" width="1" height="1" />
              <rect x="1" y="5" width="4" height="1" />
              <rect x="7" y="5" width="1" height="1" />
              <rect x="6" y="6" width="1" height="1" />
            </svg>
          </span>
          <span className="ctds-header-label">DTS-Calc</span>
        </span>
        <Segmented
          aria-label="Units"
          size="xs"
          options={UNIT_OPTIONS}
          value={view.imperialActive ? 'IMPERIAL' : 'METRIC'}
          onChange={(unit) => apply({ type: 'setUnit', unit })}
        />
      </header>

      <div className="ctds-scroll">
        <div className="ctds-single-shell" id="singlePaceApp">
          <main className="ctds-main">
            <div className={fieldClass('time', 'time')}>
              <label className="ctds-label" htmlFor="timeInput" id="timeLabel">
                HH:MM:SS
              </label>
              <div className="ctds-value-slot">
                <input
                  type="text"
                  className={rollFor('time') ? 'ctds-value is-rolling' : 'ctds-value'}
                  id="timeInput"
                  placeholder={PLACEHOLDERS.time}
                  aria-describedby="timeLabel"
                  inputMode="numeric"
                  pattern="\d{1,2}:\d{2}:\d{2}"
                  value={displayValue('time', state.values.time)}
                  disabled={view.fields.time.disabled}
                  aria-disabled={view.fields.time.disabled}
                  onChange={onEdit('time')}
                  onBlur={onBlur('time')}
                  {...swipe('time')}
                />
                {rollFor('time') && <RollingValue roll={rollFor('time')!} />}
              </div>
            </div>

            <div className={fieldClass('distance', 'distance')}>
              <label className="ctds-label" htmlFor="distanceInput" id="distanceLabel">
                <UnitLabel units={UNIT_LABELS.distance} imperial={view.imperialActive} />
              </label>
              <div className="ctds-value-slot">
                <input
                  type="text"
                  className={rollFor('distance') ? 'ctds-value is-rolling' : 'ctds-value'}
                  id="distanceInput"
                  placeholder={PLACEHOLDERS.distance}
                  aria-describedby="distanceLabel"
                  inputMode="decimal"
                  value={displayValue('distance', state.values.distance)}
                  disabled={view.fields.distance.disabled}
                  aria-disabled={view.fields.distance.disabled}
                  onChange={onEdit('distance')}
                  onBlur={onBlur('distance')}
                  {...swipe('distance')}
                />
                {rollFor('distance') && <RollingValue roll={rollFor('distance')!} />}
              </div>
            </div>

            <div className={fieldClass('speed', 'speed')}>
              <label className="ctds-label" htmlFor="speedInput" id="speedLabel">
                <UnitLabel units={UNIT_LABELS.speed} imperial={view.imperialActive} />
              </label>
              <div className="ctds-value-slot">
                <input
                  type="text"
                  className={rollFor('speed') ? 'ctds-value is-rolling' : 'ctds-value'}
                  id="speedInput"
                  placeholder={PLACEHOLDERS.speed}
                  aria-describedby="speedLabel"
                  inputMode="decimal"
                  value={displayValue('speed', state.values.speed)}
                  disabled={view.fields.speed.disabled}
                  aria-disabled={view.fields.speed.disabled}
                  onChange={onEdit('speed')}
                  onBlur={onBlur('speed')}
                  {...swipe('speed')}
                />
                {rollFor('speed') && <RollingValue roll={rollFor('speed')!} />}
              </div>
            </div>

            <div className={fieldClass('pace', 'pace')}>
              <label className="ctds-label" htmlFor="paceInput" id="paceLabel">
                <UnitLabel units={UNIT_LABELS.pace} imperial={view.imperialActive} />
              </label>
              <div className="ctds-value-slot">
                <input
                  type="text"
                  className={rollFor('pace') ? 'ctds-value is-rolling' : 'ctds-value'}
                  id="paceInput"
                  placeholder={PLACEHOLDERS.pace}
                  aria-describedby="paceLabel"
                  inputMode="numeric"
                  pattern="\d{1,2}:\d{2}"
                  value={displayValue('pace', state.values.pace)}
                  disabled={view.fields.pace.disabled}
                  aria-disabled={view.fields.pace.disabled}
                  onChange={onEdit('pace')}
                  onBlur={onBlur('pace')}
                  {...swipe('pace')}
                />
                {rollFor('pace') && <RollingValue roll={rollFor('pace')!} />}
              </div>
            </div>
          </main>

          <footer className="ctds-controls">
            <Segmented
              aria-label="Solve for"
              size="s"
              className="ctds-fill ctds-targets"
              options={TARGET_OPTIONS}
              value={view.activeTarget ?? null}
              onChange={(target) => apply({ type: 'setTarget', target })}
            />

            <div className="ctds-reset">
              <Button
                id="resetBtn"
                variant="ghost"
                size="m"
                icon={<Icon name="reset" />}
                onMouseDown={startPress}
                onTouchStart={startPress}
                onMouseUp={releasePress}
                onTouchEnd={releasePress}
                onMouseLeave={cancelPress}
              >
                Reset
              </Button>
            </div>
          </footer>
        </div>
      </div>

      <div id="ann" role="status" aria-live="polite" className="ctds-announcer">
        {ann}
      </div>
    </div>
  )
}
