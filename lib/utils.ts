export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ")
}

const dateFormat = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "Asia/Manila",
})

const dateTimeFormat = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
})

export function formatDate(date: Date) {
  return dateFormat.format(date)
}

export function formatDateTime(date: Date) {
  return dateTimeFormat.format(date)
}

export function yearLevelLabel(n: number) {
  return ["1st", "2nd", "3rd", "4th"][n - 1] + " year"
}
