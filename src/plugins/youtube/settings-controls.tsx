import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import "./settings-controls.css";

export function FeatureCheckbox({
  checked,
  disabled,
  label,
  stateOn,
  stateOff,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  stateOn: string;
  stateOff: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "plugin-renderer__checkbox",
        disabled && "plugin-renderer__checkbox--disabled",
      )}
      title={`${label}: ${checked ? stateOn : stateOff}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <span className="plugin-renderer__checkbox-box" aria-hidden="true">
        <Check />
      </span>
    </label>
  );
}

