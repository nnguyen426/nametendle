import { createRef, useState } from 'react'
import type { ComponentProps } from 'react'
import {
  fireEvent,
  render,
  screen
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import AnswerInput from '../../src/components/AnswerInput/AnswerInput'

type Props = ComponentProps<typeof AnswerInput>

function renderInput(overrides: Partial<Props> = {}) {
  const props: Props = {
    value: '',
    disabled: false,
    isBusy: false,
    inputRef: createRef<HTMLInputElement>(),
    onChange: vi.fn(),
    onClear: vi.fn(),
    onSubmit: vi.fn(),
    ...overrides
  }

  return {
    ...render(<AnswerInput {...props} />),
    ...props
  }
}

describe('AnswerInput', () => {
  it('renders an empty answer input with focus', () => {
    renderInput()

    const input = screen.getByRole('textbox', {
      name: 'Your answer'
    })

    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('maxlength', '200')
  })

  it('disables submission and clearing when empty', () => {
    renderInput()

    expect(
      screen.getByRole('button', { name: 'Submit' })
    ).toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Clear answer' })
    ).toBeDisabled()
  })

  it('disables submission for whitespace-only answers', () => {
    renderInput({ value: '   ' })

    expect(
      screen.getByRole('button', { name: 'Submit' })
    ).toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Clear answer' })
    ).toBeEnabled()
  })

  it('reports input changes', async () => {
    const user = userEvent.setup()
    const { onChange } = renderInput()

    await user.type(
      screen.getByRole('textbox'),
      'P'
    )

    expect(onChange).toHaveBeenCalledWith('P')
  })

  it('supports typing and clearing a controlled input', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    const inputRef = createRef<HTMLInputElement>()

    function ControlledInput() {
      const [value, setValue] = useState('')

      return (
        <AnswerInput
          value={value}
          disabled={false}
          isBusy={false}
          inputRef={inputRef}
          onChange={setValue}
          onClear={() => setValue('')}
          onSubmit={onSubmit}
        />
      )
    }

    render(<ControlledInput />)

    const input = screen.getByRole('textbox')

    await user.type(input, 'Piano')

    expect(input).toHaveValue('Piano')

    await user.click(
      screen.getByRole('button', {
        name: 'Clear answer'
      })
    )

    expect(input).toHaveValue('')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits when the Submit button is clicked', async () => {
    const user = userEvent.setup()

    const { onSubmit } = renderInput({
      value: 'Piano'
    })

    await user.click(
      screen.getByRole('button', { name: 'Submit' })
    )

    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('submits when Enter is pressed', async () => {
    const user = userEvent.setup()

    const { onSubmit } = renderInput({
      value: 'Piano'
    })

    await user.type(
      screen.getByRole('textbox'),
      '{Enter}'
    )

    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('calls the clear handler without submitting', async () => {
    const user = userEvent.setup()

    const { onClear, onSubmit } = renderInput({
      value: 'Piano'
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Clear answer'
      })
    )

    expect(onClear).toHaveBeenCalledOnce()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('disables all controls when gameplay is disabled', () => {
    renderInput({
      value: 'Piano',
      disabled: true
    })

    expect(screen.getByRole('textbox'))
      .toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Submit' })
    ).toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Clear answer' })
    ).toBeDisabled()
  })

  it('keeps the input available while submitting', async () => {
    const user = userEvent.setup()

    const { onSubmit } = renderInput({
      value: 'Piano',
      isBusy: true
    })

    const input = screen.getByRole('textbox')

    expect(input).toBeEnabled()
    expect(input).not.toHaveAttribute('readonly')

    expect(input.closest('form'))
      .toHaveAttribute('aria-busy', 'true')

    expect(
      screen.getByRole('button', { name: 'Submit' })
    ).toBeEnabled()

    expect(
      screen.getByRole('button', { name: 'Clear answer' })
    ).toBeEnabled()

    await user.type(input, '{Enter}')

    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('disables submission without disabling typing when the queue is full', () => {
    renderInput({
      value: 'Piano',
      isBusy: true,
      submitDisabled: true
    })

    const input = screen.getByRole('textbox')

    expect(input).toBeEnabled()
    expect(input).not.toHaveAttribute('readonly')

    expect(
      screen.getByRole('button', { name: 'Submit' })
    ).toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Clear answer' })
    ).toBeEnabled()
  })

  it.each([
    { value: '', disabled: false, isBusy: false },
    { value: '   ', disabled: false, isBusy: false },
    { value: 'Piano', disabled: true, isBusy: false },
    {
      value: 'Piano',
      disabled: false,
      isBusy: true,
      submitDisabled: true
    }
  ])(
    'guards against invalid form submissions (%j)',
    overrides => {
      const { onSubmit } = renderInput(overrides)

      const form = screen
        .getByRole('textbox')
        .closest('form')

      if (form === null) {
        throw new Error('Answer form was not rendered')
      }

      fireEvent.submit(form)

      expect(onSubmit).not.toHaveBeenCalled()
    }
  )
})