import type { RefObject } from 'react'
import './AnswerInput.css'

const MAX_ANSWER_LENGTH = 200

interface AnswerInputProps {
  value: string
  disabled: boolean
  isBusy: boolean
  submitDisabled?: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
  onClear: () => void
  onSubmit: () => void
}

function AnswerInput({
  value,
  disabled,
  isBusy,
  submitDisabled = false,
  inputRef,
  onChange,
  onClear,
  onSubmit
}: AnswerInputProps) {
  return (
    <form
      className="answer-form"
      aria-busy={isBusy}
      onSubmit={(event) => {
        event.preventDefault()

        if (disabled || submitDisabled || !value.trim()) {
          return
        }

        onSubmit()
      }}
    >
      <div className="answer-input-container">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Enter an answer..."
          aria-label="Your answer"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={MAX_ANSWER_LENGTH}
          disabled={disabled}
          autoFocus
        />

        <button
          type="button"
          className="clear-button"
          onClick={onClear}
          disabled={!value || disabled}
          aria-label="Clear answer"
        >
          ×
        </button>
      </div>

      <button
        type="submit"
        className="button button--primary button--pressable submit-button"
        disabled={!value.trim() || disabled || submitDisabled}
      >
        Submit
      </button>
    </form>
  )
}

export default AnswerInput