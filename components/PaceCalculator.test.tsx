import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { EXAMPLE_VALUES, STORAGE_KEY, computeValues } from '../lib/pure/calculator'
import PaceCalculator from './PaceCalculator'

beforeEach(() => localStorage.clear())

async function mount() {
  const view = render(<PaceCalculator />)
  await act(async () => {})
  return view
}

describe('the shared controls on the calculator screen', () => {
  it('units: a native radio group, Metric first and selected, Imperial switches the labels and is saved', async () => {
    await mount()
    const units = screen.getByRole('radiogroup', { name: 'Units' })
    expect(within(units).getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['METRIC', 'IMPERIAL'])
    expect(screen.getByRole('radio', { name: 'Metric' })).toBeChecked()
    expect(document.getElementById('distanceLabel')).toHaveTextContent('KMMI')
    expect(document.querySelector('#distanceLabel .is-off')).toHaveTextContent('MI')
    fireEvent.click(screen.getByRole('radio', { name: 'Imperial' }))
    expect(screen.getByRole('radio', { name: 'Imperial' })).toBeChecked()
    expect(document.querySelector('#distanceLabel .is-off')).toHaveTextContent('KM')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').unitSystem).toBe('IMPERIAL')
  })

  it('units: the toggle sits in the header, not the footer', async () => {
    await mount()
    const units = screen.getByRole('radiogroup', { name: 'Units' })
    expect(units.closest('header')).not.toBeNull()
    expect(units.closest('footer')).toBeNull()
  })

  it('format: one-digit distance and speed show two digits, but the saved value is unchanged', async () => {
    await mount()
    const distance = document.getElementById('distanceInput')!
    fireEvent.change(distance, { target: { value: '5' } })
    fireEvent.blur(distance)
    expect(distance).toHaveValue('05.00')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').values.distance).toBe('5.00')
    // Typing on top of the padded value does not carry the zero into the state.
    fireEvent.change(distance, { target: { value: '05.001' } })
    expect(distance).toHaveValue('5.001')
  })

  it('targets: Time, Distance and Speed are one radio group; choosing one disables that field', async () => {
    await mount()
    const targets = screen.getByRole('radiogroup', { name: 'Calculate' })
    expect(within(targets).getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['TIME', 'DISTANCE', 'SPEED'])
    fireEvent.click(screen.getByRole('radio', { name: 'Time' }))
    expect(screen.getByRole('radio', { name: 'Time' })).toBeChecked()
    expect(document.getElementById('timeInput')).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Speed' }))
    expect(screen.getByRole('radio', { name: 'Speed' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Time' })).not.toBeChecked()
    expect(document.getElementById('speedInput')).toBeDisabled()
    expect(document.getElementById('timeInput')).not.toBeDisabled()
  })

  it('reset: a ghost button with its icon hidden; a click clears the values only', async () => {
    await mount()
    fireEvent.change(document.getElementById('distanceInput')!, { target: { value: '10' } })
    fireEvent.blur(document.getElementById('distanceInput')!)
    expect(document.getElementById('distanceInput')).toHaveValue('10.00')
    const reset = screen.getByRole('button', { name: 'Reset' })
    expect(reset).toHaveClass('mf-button', 'mf-button--ghost')
    expect(reset.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Imperial' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Distance' }))
    fireEvent.click(reset)
    expect(document.getElementById('distanceInput')).toHaveValue('')
    expect(screen.getByRole('radio', { name: 'Imperial' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Distance' })).toBeChecked()
  })
})

describe('sliding a number', () => {
  // jsdom has no PointerEvent, so without this the pointer position and button are dropped.
  beforeAll(() => {
    window.PointerEvent ??= class extends MouseEvent {
      pointerId: number
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init)
        this.pointerId = init.pointerId ?? 0
      }
    } as typeof PointerEvent
  })

  const slideUp = (input: HTMLElement) => {
    fireEvent.pointerDown(input, { button: 0, pointerId: 1, clientX: 0, clientY: 100 })
    fireEvent.pointerMove(input, { pointerId: 1, clientX: 0, clientY: 70 })
    fireEvent.pointerUp(input, { pointerId: 1 })
  }

  it('changes an input, never the disabled result', async () => {
    await mount()
    const time = document.getElementById('timeInput')! // Time is the target on a first visit.
    slideUp(time)
    expect(time).toHaveValue('00:30:00')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    slideUp(document.getElementById('distanceInput')!)
    expect(document.getElementById('distanceInput')).not.toHaveValue('05.00')
  })
})

describe('the example on first open', () => {
  const value = (id: string) => (document.getElementById(id) as HTMLInputElement).value

  it('shows 5 km at 10 km/h in 30 minutes, agreeing with the calculator, and saves nothing', async () => {
    await mount()
    expect(['timeInput', 'distanceInput', 'speedInput', 'paceInput'].map(value)).toEqual([
      '00:30:00',
      '05.00',
      '10.00',
      '06:00',
    ])
    expect(computeValues(EXAMPLE_VALUES, 'TIME', 'PACE')).toEqual(EXAMPLE_VALUES)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('stays gone after Reset, on this visit and the next', async () => {
    const first = await mount()
    const reset = screen.getByRole('button', { name: 'Reset' })
    fireEvent.click(reset)
    expect(value('timeInput')).toBe('')
    first.unmount()
    await mount()
    expect(value('timeInput')).toBe('')
    expect(value('distanceInput')).toBe('')
  })
})
