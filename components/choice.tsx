"use client"

import { cn } from "@/lib/utils"

/** Radio cards with a hint under each label, for short either/or settings. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; hint: string }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="readout mb-2 text-[11px] text-muted">{label}</legend>
      <div
        className={cn(
          "grid gap-2",
          options.length === 5
            ? "sm:grid-cols-2 xl:grid-cols-5"
            : options.length === 4
              ? "sm:grid-cols-2 xl:grid-cols-4"
              : "sm:grid-cols-3"
        )}
      >
        {options.map((o) => {
          const on = o.value === value
          return (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer flex-col gap-1 rounded-md border p-3 transition-colors",
                on ? "border-cyan/60 bg-cyan/10" : "border-line-strong hover:border-cyan/40"
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="radio"
                  name={label}
                  className="accent-[var(--cyan)]"
                  checked={on}
                  onChange={() => onChange(o.value)}
                />
                {o.label}
              </span>
              <span className="text-xs text-muted">{o.hint}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function FieldError({ message }: { message?: string }) {
  return message ? <span className="text-xs text-rose">{message}</span> : null
}
