import type { RefObject } from 'react'
import './AnswerInput.css'

interface AnswerInputProps {
  value: string
  disabled: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
  onClear: () => void
  onSubmit: () => void
}

function AnswerInput({
  value,
  disabled,
  inputRef,
  onChange,
  onClear,
  onSubmit
}: AnswerInputProps) {
  return (
    <form
      className="answer-form"
      onSubmit={(event) => {
        event.preventDefault()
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
        disabled={!value.trim() || disabled}
      >
        Submit
      </button>
    </form>
  )
}

export default AnswerInput