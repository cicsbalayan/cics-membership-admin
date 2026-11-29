"use client"

import { useEffect, useRef, type KeyboardEvent } from "react"

import { parseRuns, toMarkup, type Run } from "@/lib/letters/model"
import { cn } from "@/lib/utils"

/**
 * A highlighted, click-to-type piece of the letter. It stores **bold**
 * markup, never HTML: Ctrl+B makes bold text, pasting keeps plain text, Enter
 * and Backspace on an empty line are handed to the parent (add / remove).
 */
const escapeHtml = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

function toHtml(markup: string) {
  return parseRuns(markup)
    .map((r) => (r.bold ? `<b>${escapeHtml(r.text)}</b>` : escapeHtml(r.text)))
    .join("")
}

function isBoldEl(el: HTMLElement) {
  if (el.tagName === "B" || el.tagName === "STRONG") return true
  const w = el.style.fontWeight
  return w === "bold" || Number(w) >= 600
}

function readRuns(node: Node, bold: boolean, out: Run[]) {
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      out.push({ text: (child.textContent ?? "").replaceAll(" ", " "), bold })
    } else if (child instanceof HTMLElement) {
      if (child.tagName === "BR") out.push({ text: " ", bold })
      else readRuns(child, bold || isBoldEl(child), out)
    }
  })
}

export function readMarkup(el: HTMLElement) {
  const runs: Run[] = []
  readRuns(el, false, runs)
  return toMarkup(runs).replace(/\s+/g, (s) => (s.includes("\n") ? " " : s))
}

type Props = {
  value: string
  onChange: (markup: string) => void
  placeholder: string
  className?: string
  /** Lets the parent focus this field after adding it. */
  focusKey: string
  as?: "span" | "p"
  onEnter?: () => void
  onRemoveEmpty?: () => void
}

export function Editable({ value, onChange, placeholder, className, focusKey, as = "span", onEnter, onRemoveEmpty }: Props) {
  const ref = useRef<HTMLElement>(null)
  const emitted = useRef<string | null>(null)

  // Only rewrite the DOM when the value changed from outside (Gemini, import),
  // never while typing: that would move the caret.
  useEffect(() => {
    const el = ref.current
    if (!el || value === emitted.current) return
    el.innerHTML = toHtml(value)
    emitted.current = value
  }, [value])

  function onInput() {
    const el = ref.current
    if (!el) return
    const markup = readMarkup(el)
    if (!markup.trim() && el.innerHTML !== "") el.innerHTML = ""
    emitted.current = markup
    onChange(markup)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault()
      onEnter?.()
    } else if (e.key === "Backspace" && !ref.current?.textContent && onRemoveEmpty) {
      e.preventDefault()
      onRemoveEmpty()
    }
  }

  const Tag = as
  return (
    <Tag
      ref={ref as never}
      className={cn(className)}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={placeholder}
      data-ph={placeholder}
      data-focus={focusKey}
      spellCheck
      onInput={onInput}
      onKeyDown={onKeyDown}
      onPaste={(e) => {
        e.preventDefault()
        const text = e.clipboardData.getData("text/plain").replace(/\s*\n\s*/g, " ")
        document.execCommand("insertText", false, text)
      }}
      onDrop={(e) => e.preventDefault()}
    />
  )
}

/** Focuses a field by its focusKey once React has rendered it. */
export function focusField(root: HTMLElement | null, key: string, atEnd = true) {
  const el = root?.querySelector<HTMLElement>(`[data-focus="${CSS.escape(key)}"]`)
  if (!el) return
  el.focus()
  if (atEnd) {
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  }
}
