import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '../lib/pure/calculator'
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
    const targets = screen.getByRole('radiogroup', { name: 'Solve for' })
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

  it('reset: a ghost button with its icon hidden; a click clears the values and the long press stays wired', async () => {
    await mount()
    fireEvent.change(document.getElementById('distanceInput')!, { target: { value: '10' } })
    fireEvent.blur(document.getElementById('distanceInput')!)
    expect(document.getElementById('distanceInput')).toHaveValue('10.00')
    const reset = screen.getByRole('button', { name: 'Reset' })
    expect(reset).toHaveClass('mf-button', 'mf-button--ghost')
    expect(reset.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    fireEvent.mouseDown(reset)
    fireEvent.mouseUp(reset)
    expect(document.getElementById('distanceInput')).toHaveValue('')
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

  it('a tap still asks for the on-screen keyboard', async () => {
    await mount()
    const modes = ['time', 'distance', 'speed', 'pace'].map((f) => document.getElementById(`${f}Input`)!.getAttribute('inputmode'))
    expect(modes).toEqual(['numeric', 'decimal', 'decimal', 'numeric'])
  })

  it('rolls only the slid part, hidden from screen readers, and typing ends the roll at once', async () => {
    await mount()
    fireEvent.click(screen.getByRole('radio', { name: 'Speed' }))
    const input = document.getElementById('distanceInput')!
    fireEvent.pointerDown(input, { button: 0, pointerId: 1, clientX: 0, clientY: 100 })
    fireEvent.pointerMove(input, { pointerId: 1, clientX: 0, clientY: 70 })
    const roll = document.querySelector('.ctds-roll')!
    expect(roll).toHaveAttribute('aria-hidden', 'true')
    expect(roll.querySelectorAll('.ctds-roll-strip')).toHaveLength(1)
    expect(input).toHaveClass('is-rolling')
    fireEvent.change(input, { target: { value: '7' } })
    expect(document.querySelector('.ctds-roll')).toBeNull()
    expect(input).not.toHaveClass('is-rolling')
  })
})
