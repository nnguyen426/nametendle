import Modal from '../Modal/Modal'
import './GiveUpConfirmation.css'

interface GiveUpConfirmationProps {
  isOpen: boolean
  onCancel: () => void
  onConfirm: () => void
  onAfterClose: () => void
}

function GiveUpConfirmation({
  isOpen,
  onCancel,
  onConfirm,
  onAfterClose
}: GiveUpConfirmationProps) {
  return (
    <Modal
      isOpen={isOpen}
      title="Give up?"
      onClose={onCancel}
      onAfterClose={onAfterClose}
    >
      <div className="give-up-confirmation">
        <p className="give-up-confirmation-description">
          Are you sure you want to give up?
          You won't be able to continue today's challenge.
        </p>

        <div className="give-up-confirmation-actions">
          <button
            type="button"
            className="button button--primary button--full-width button--pressable"
            onClick={onCancel}
          >
            Keep playing
          </button>

          <button
            type="button"
            className="button button--danger button--full-width button--pressable"
            onClick={onConfirm}
          >
            Give up
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default GiveUpConfirmation