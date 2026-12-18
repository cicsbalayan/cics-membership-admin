/** What the ledger's form actions send back: an error and the typed values to keep. */
export type LedgerFormState = {
  error?: string
  fields?: Record<string, string>
}
