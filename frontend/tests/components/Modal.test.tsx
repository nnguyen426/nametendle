import type { ComponentProps } from 'react'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import Modal from '../../src/components/Modal/Modal'
import {
  installDialogMocks,
  MockCSSAnimation
} from '../mocks/dialogMocks'

type Props = ComponentProps<typeof Modal>

let dialogMocks: ReturnType<typeof installDialogMocks>

beforeEach(() => {
  dialogMocks = installDialogMocks()
})

afterEach(() => {
  cleanup()
  dialogMocks.restore()
})

function renderModal(overrides: Partial<Props> = {}) {
  const props: Props = {
    isOpen: true,
    title: 'Test dialog',
    children: (
      <button type="button">
        Inside dialog
      </button>
    ),
    onClose: vi.fn(),
    onAfterClose: vi.fn(),
    ...overrides
  }

  return {
    ...render(<Modal {...props} />),
    props
  }
}

function createAnimation(animationName: string) {
  let finish!: () => void

  const finished = new Promise<void>(resolve => {
    finish = resolve
  })

  return {
    animation: new MockCSSAnimation(
      animationName,
      finished
    ),
    finish
  }
}

describe('Modal', () => {
  it('does not open the native dialog when initially closed', () => {
    const { container, props } = renderModal({
      isOpen: false
    })

    const dialog = container.querySelector('dialog')

    expect(dialog).not.toHaveAttribute('open')

    expect(dialogMocks.showModal)
      .not.toHaveBeenCalled()

    expect(props.onAfterClose)
      .not.toHaveBeenCalled()
  })

  it('opens an accessible dialog with its title and content', () => {
    renderModal()

    const dialog = screen.getByRole('dialog', {
      name: 'Test dialog'
    })

    expect(dialog).toHaveAttribute('open')

    expect(dialogMocks.showModal)
      .toHaveBeenCalledOnce()

    expect(
      screen.getByRole('heading', {
        name: 'Test dialog'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Inside dialog'
      })
    ).toBeInTheDocument()
  })

  it('requests closure when clicking the close button', () => {
    const { props } = renderModal()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Close dialog'
      })
    )

    expect(props.onClose).toHaveBeenCalledOnce()

    // The parent must change isOpen before
    // the native dialog closes.
    expect(
      screen.getByRole('dialog')
    ).toHaveAttribute('open')

    expect(dialogMocks.close)
      .not.toHaveBeenCalled()

    expect(props.onAfterClose)
      .not.toHaveBeenCalled()
  })

  it('intercepts native cancellation and requests closure', () => {
    const { props } = renderModal()

    const dialog = screen.getByRole('dialog')

    const event = new Event('cancel', {
      cancelable: true
    })

    fireEvent(dialog, event)

    expect(event.defaultPrevented).toBe(true)
    expect(props.onClose).toHaveBeenCalledOnce()
    expect(dialog).toHaveAttribute('open')
  })

  it('requests closure for backdrop clicks but not content clicks', () => {
    const { props } = renderModal()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Inside dialog'
      })
    )

    expect(props.onClose)
      .not.toHaveBeenCalled()

    fireEvent.click(
      screen.getByRole('dialog')
    )

    expect(props.onClose)
      .toHaveBeenCalledOnce()
  })

  it('closes when isOpen becomes false without exit animations', async () => {
    const { props, rerender } = renderModal()

    const dialog = screen.getByRole('dialog')

    await act(async () => {
      rerender(
        <Modal {...props} isOpen={false} />
      )
    })

    expect(dialog).not.toHaveAttribute('open')

    expect(dialogMocks.close)
      .toHaveBeenCalledOnce()

    expect(props.onAfterClose)
      .toHaveBeenCalledOnce()

    expect(props.onClose)
      .not.toHaveBeenCalled()
  })

  it('waits for all exit animations before closing', async () => {
    const modalExit = createAnimation('modal-exit')

    const backdropExit = createAnimation(
      'backdrop-exit'
    )

    const unrelated = createAnimation(
      'modal-enter'
    )

    dialogMocks.getAnimations.mockReturnValue([
      modalExit.animation,
      backdropExit.animation,
      unrelated.animation
    ])

    const { props, rerender } = renderModal()

    const dialog = screen.getByRole('dialog')

    rerender(
      <Modal {...props} isOpen={false} />
    )

    expect(dialog).toHaveAttribute('open')
    expect(dialog).toHaveAttribute('data-closing')

    expect(
      dialog.querySelector('.modal-content')
    ).toHaveAttribute('inert')

    expect(dialogMocks.getAnimations)
      .toHaveBeenCalledWith({
        subtree: true
      })

    expect(props.onAfterClose)
      .not.toHaveBeenCalled()

    await act(async () => {
      modalExit.finish()
    })

    expect(dialog).toHaveAttribute('open')

    expect(props.onAfterClose)
      .not.toHaveBeenCalled()

    await act(async () => {
      backdropExit.finish()
    })

    // The unrelated animation is still pending,
    // but it should not prevent closure.
    expect(dialog).not.toHaveAttribute('open')

    expect(dialogMocks.close)
      .toHaveBeenCalledOnce()

    expect(props.onAfterClose)
      .toHaveBeenCalledOnce()
  })

  it('cancels pending closure when the modal reopens', async () => {
    const exit = createAnimation('modal-exit')

    dialogMocks.getAnimations.mockReturnValue([
      exit.animation
    ])

    const { props, rerender } = renderModal()

    const dialog = screen.getByRole('dialog')

    rerender(
      <Modal {...props} isOpen={false} />
    )

    expect(dialog).toHaveAttribute('data-closing')

    rerender(
      <Modal {...props} isOpen={true} />
    )

    await act(async () => {
      exit.finish()
    })

    expect(dialog).toHaveAttribute('open')

    expect(dialog)
      .not.toHaveAttribute('data-closing')

    expect(
      dialog.querySelector('.modal-content')
    ).not.toHaveAttribute('inert')

    expect(dialogMocks.close)
      .not.toHaveBeenCalled()

    expect(props.onAfterClose)
      .not.toHaveBeenCalled()
  })

  it('focuses the heading and resets scrolling when switching views', () => {
    const { props, rerender } = renderModal({
      title: 'Results',
      viewKey: 'results'
    })

    const dialog = screen.getByRole('dialog')

    expect(
      screen.getByRole('heading', {
        name: 'Results'
      })
    ).toHaveFocus()

    dialog.scrollTop = 100

    rerender(
      <Modal
        {...props}
        title="Daily statistics"
        viewKey="statistics"
      />
    )

    expect(
      screen.getByRole('heading', {
        name: 'Daily statistics'
      })
    ).toHaveFocus()

    expect(dialog.scrollTop).toBe(0)

    expect(dialogMocks.showModal)
      .toHaveBeenCalledOnce()
  })

  it('closes the native dialog when the component unmounts', () => {
    const { props, unmount } = renderModal()

    const dialog = screen.getByRole('dialog')

    unmount()

    expect(dialog).not.toHaveAttribute('open')

    expect(dialogMocks.close)
      .toHaveBeenCalledOnce()

    expect(props.onAfterClose)
      .not.toHaveBeenCalled()
  })
})