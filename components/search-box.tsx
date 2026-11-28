import { buttonStyles, inputStyles } from "@/components/ui"
import { cn } from "@/lib/utils"

/** Plain GET form, so search works without client JavaScript. */
export function SearchBox({
  action,
  defaultValue,
  hidden,
  placeholder,
}: {
  action: string
  defaultValue?: string
  hidden?: Record<string, string>
  placeholder: string
}) {
  return (
    <form action={action} role="search" className="flex w-full gap-2 sm:w-auto">
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(inputStyles, "sm:w-72")}
      />
      <button type="submit" className={buttonStyles.outline}>
        Search
      </button>
    </form>
  )
}
