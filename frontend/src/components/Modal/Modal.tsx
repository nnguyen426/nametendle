import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import './Modal.css'

interface ModalProps {
  isOpen: boolean
  title: string
  headingIcon?: ReactNode
  children: ReactNode
  onClose: () => void
  onAfterClose?: () => void
}

function Modal({
  isOpen,
  title,
  headingIcon,
  children,
  onClose,
  onAfterClose
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current

    return () => {
      dialog?.close()
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) {
      return
    }

    if (isOpen) {
      dialog.removeAttribute('data-closing')

      if (!dialog.open) {
        dialog.showModal()
      }

      return
    }

    if (!dialog.open) {
      return
    }

    dialog.setAttribute('data-closing', '')

    let cancelled = false

    const animations = dialog.getAnimations()

    void Promise.allSettled(
      animations.map((animation) => animation.finished)
    ).then(() => {
      if (cancelled) {
        return
      }

      dialog.close()
      dialog.removeAttribute('data-closing')
    })

    return () => {
      cancelled = true
    }
  }, [isOpen])

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (!isOpen && !dialogRef.current?.open) {
          onAfterClose?.()
        }
      }}
      onCancel={(event) => {
        event.preventDefault()

        if (isOpen) {
          onClose()
        }
      }}
      onClick={(event) => {
        if (
          isOpen &&
          event.target === event.currentTarget
        ) {
          onClose()
        }
      }}
    >
      <div className="modal-content">
        <button
          type="button"
          className="modal-close-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          ×
        </button>

        <header className="modal-header">
          {headingIcon}

          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
        </header>

        {children}
      </div>
    </dialog>
  )
}

export default Modal