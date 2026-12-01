import { useId } from 'react'
import './ToggleSwitch.css'

interface ToggleSwitchProps {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}

function ToggleSwitch({
  label,
  description,
  checked,
  onChange
}: ToggleSwitchProps) {
  const labelId = useId()
  const descriptionId = useId()

  return (
    <label className="toggle-switch">
      <span className="toggle-switch-text">
        <span
          id={labelId}
          className="toggle-switch-label"
        >
          {label}
        </span>

        <span
          id={descriptionId}
          className="toggle-switch-description"
        >
          {description}
        </span>
      </span>

      <span className="toggle-switch-control">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
        />

        <span
          className="toggle-switch-track"
          aria-hidden="true"
        />
      </span>
    </label>
  )
}

export default ToggleSwitch