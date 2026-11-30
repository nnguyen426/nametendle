import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import './Modal.css'

interface ModalProps {
  isOpen: boolean
  title: string
  headingIcon?: ReactNode
  children: ReactNode
  onClose: () => void
}

function Modal({
  isOpen,
  title,
  headingIcon,
  children,
  onClose
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog || !isOpen) {
      return
    }

    dialog.showModal()

    return () => {
      dialog.close()
    }
  }, [isOpen])

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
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