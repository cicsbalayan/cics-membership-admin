/** First value of a search param. */
export function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}
