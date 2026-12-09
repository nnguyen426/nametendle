import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ToggleSwitch from '../../src/components/ToggleSwitch/ToggleSwitch'

describe('ToggleSwitch', () => {
  it.each([false, true])(
    'renders the correct checked state: %s',
    checked => {
      render(
        <ToggleSwitch
          label="Hard Mode"
          description="Name 20 answers instead of 10."
          checked={checked}
          onChange={vi.fn()}
        />
      )

      const toggle = screen.getByRole('switch', {
        name: 'Hard Mode'
      })

      if (checked) {
        expect(toggle).toBeChecked()
      } else {
        expect(toggle).not.toBeChecked()
      }

      expect(toggle).toHaveAccessibleDescription(
        'Name 20 answers instead of 10.'
      )
    }
  )

  it.each([false, true])(
    'reports the opposite checked state when clicked: %s',
    checked => {
      return testToggleClick(checked)
    }
  )

  it('does not allow interaction when disabled', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <ToggleSwitch
        label="Hard Mode"
        description="Name 20 answers instead of 10."
        checked={false}
        disabled={true}
        onChange={onChange}
      />
    )

    const toggle = screen.getByRole('switch')

    expect(toggle).toBeDisabled()

    await user.click(toggle)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('supports keyboard interaction', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <ToggleSwitch
        label="Dark Mode"
        description="Use a darker colour theme."
        checked={false}
        onChange={onChange}
      />
    )

    await user.tab()

    expect(screen.getByRole('switch'))
      .toHaveFocus()

    await user.keyboard(' ')

    expect(onChange).toHaveBeenCalledWith(true)
  })
})

async function testToggleClick(checked: boolean) {
  const user = userEvent.setup()
  const onChange = vi.fn()

  render(
    <ToggleSwitch
      label="Hard Mode"
      description="Name 20 answers instead of 10."
      checked={checked}
      onChange={onChange}
    />
  )

  await user.click(
    screen.getByRole('switch', {
      name: 'Hard Mode'
    })
  )

  expect(onChange).toHaveBeenCalledOnce()
  expect(onChange).toHaveBeenCalledWith(!checked)
}