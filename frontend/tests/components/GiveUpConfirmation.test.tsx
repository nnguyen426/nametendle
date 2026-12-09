import type { ComponentProps } from 'react'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import GiveUpConfirmation from '../../src/components/GiveUpConfirmation/GiveUpConfirmation'
import { installDialogMocks } from '../mocks/dialogMocks'

type Props = ComponentProps<
  typeof GiveUpConfirmation
>

let dialogMocks: ReturnType<typeof installDialogMocks>

beforeEach(() => {
  dialogMocks = installDialogMocks()
})

afterEach(() => {
  cleanup()
  dialogMocks.restore()
})

function renderConfirmation(
  overrides: Partial<Props> = {}
) {
  const props: Props = {
    isOpen: true,
    onCancel: vi.fn(),
    onConfirm: vi.fn(),
    onAfterClose: vi.fn(),
    ...overrides
  }

  return {
    ...render(
      <GiveUpConfirmation {...props} />
    ),
    props
  }
}

describe('GiveUpConfirmation', () => {
  it('displays the warning and both available actions', () => {
    renderConfirmation()

    expect(
      screen.getByRole('dialog', {
        name: 'Give up?'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        /Are you sure you want to give up/
      )
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Keep playing'
      })
    ).toBeEnabled()

    expect(
      screen.getByRole('button', {
        name: 'Give up'
      })
    ).toBeEnabled()
  })

  it.each([
    'Keep playing',
    'Close dialog'
  ])(
    'cancels without confirming when clicking "%s"',
    async buttonName => {
      const user = userEvent.setup()

      const { props } = renderConfirmation()

      await user.click(
        screen.getByRole('button', {
          name: buttonName
        })
      )

      expect(props.onCancel)
        .toHaveBeenCalledOnce()

      expect(props.onConfirm)
        .not.toHaveBeenCalled()
    }
  )

  it('confirms the give-up action when explicitly requested', async () => {
    const user = userEvent.setup()

    const { props } = renderConfirmation()

    await user.click(
      screen.getByRole('button', {
        name: 'Give up'
      })
    )

    expect(props.onConfirm)
      .toHaveBeenCalledOnce()

    expect(props.onCancel)
      .not.toHaveBeenCalled()
  })

  it('treats native dialog cancellation as keeping the game active', () => {
    const { props } = renderConfirmation()

    const dialog = screen.getByRole('dialog')

    fireEvent(
      dialog,
      new Event('cancel', {
        cancelable: true
      })
    )

    expect(props.onCancel)
      .toHaveBeenCalledOnce()

    expect(props.onConfirm)
      .not.toHaveBeenCalled()
  })

  it('forwards the after-close callback when the dialog finishes closing', async () => {
    const { props, rerender } = renderConfirmation()

    await act(async () => {
      rerender(
        <GiveUpConfirmation
          {...props}
          isOpen={false}
        />
      )
    })

    expect(props.onAfterClose)
      .toHaveBeenCalledOnce()

    expect(props.onConfirm)
      .not.toHaveBeenCalled()

    expect(props.onCancel)
      .not.toHaveBeenCalled()
  })
})