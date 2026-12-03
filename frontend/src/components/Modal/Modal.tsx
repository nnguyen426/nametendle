import {
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef
} from 'react'
import type { ReactNode } from 'react'
import './Modal.css'

interface ModalProps {
  isOpen: boolean
  title: string
  headingIcon?: ReactNode
  viewKey?: string
  className?: string
  children: ReactNode
  onClose: () => void
  onAfterClose?: () => void
}

const EXIT_ANIMATION_NAMES = new Set([
  'modal-exit',
  'backdrop-exit'
])

function Modal({
  isOpen,
  title,
  headingIcon,
  viewKey,
  className,
  children,
  onClose,
  onAfterClose
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const titleId = useId()

  const notifyAfterClose = useEffectEvent(() => {
    onAfterClose?.()
  })

  useLayoutEffect(() => {
    const dialog = dialogRef.current

    return () => {
      if (dialog?.open) {
        dialog.close()
      }
    }
  }, [])

  useLayoutEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) {
      return
    }

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }

      return
    }

    if (!dialog.open) {
      return
    }

    let cancelled = false

    const exitAnimations = dialog
      .getAnimations({ subtree: true })
      .filter(
        (animation) =>
          animation instanceof CSSAnimation &&
          EXIT_ANIMATION_NAMES.has(animation.animationName)
      )

    void Promise.allSettled(
      exitAnimations.map((animation) => animation.finished)
    ).then(() => {
      if (cancelled || !dialog.open) {
        return
      }

      dialog.close()
      notifyAfterClose()
    })

    return () => {
      cancelled = true
    }
  }, [isOpen])

  useLayoutEffect(() => {
    if (!isOpen || viewKey === undefined) {
      return
    }

    const dialog = dialogRef.current

    if (!dialog?.open) {
      return
    }

    titleRef.current?.focus({
      preventScroll: true
    })

    dialog.scrollTop = 0
  }, [isOpen, viewKey])

  function handleCloseRequest() {
    if (isOpen) {
      onClose()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={`modal-dialog${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
      data-closing={isOpen ? undefined : ''}
      onCancel={(event) => {
        event.preventDefault()
        handleCloseRequest()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleCloseRequest()
        }
      }}
    >
      <div
        className="modal-content"
        inert={!isOpen}
      >
        <button
          type="button"
          className="modal-close-button"
          aria-label="Close dialog"
          onClick={handleCloseRequest}
        >
          ×
        </button>

        <div className="modal-view" key={viewKey}>
          <header className="modal-header">
            {headingIcon}

            <h2
              ref={titleRef}
              id={titleId}
              className="modal-title"
              tabIndex={-1}
            >
              {title}
            </h2>
          </header>

          {children}
        </div>
      </div>
    </dialog>
  )
}

export default Modal