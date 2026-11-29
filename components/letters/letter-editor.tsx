"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react"

import {
  deleteLetter,
  draftWithGemini,
  duplicateLetter,
  saveLetter,
  saveToDocs,
} from "@/app/dashboard/letters/actions"
import { LetterPage } from "@/components/letters/letter-page"
import { TAGLINE_FONT } from "@/components/letters/letterhead"
import { ActionsPanel, DraftPanel, LayoutPanel } from "@/components/letters/letter-tools"
import { Input } from "@/components/ui"
import { LETTERHEAD } from "@/lib/letters/letterhead"
import { LETTER_TITLE_MAX, MARGINS, PAPERS, type LetterBody } from "@/lib/letters/model"
import { cn } from "@/lib/utils"

export type EditorLetter = { id: string; title: string; body: LetterBody; brief: string; docUrl: string | null }

type SaveState = "saved" | "dirty" | "saving" | { error: string }

/**
 * Chrome and Edge (131+) print @page margin boxes, the reliable way to put the
 * tagline at the foot of every page. Other browsers get a fixed footer instead.
 */
const noSubscribe = () => () => {}
const hasMarginBoxes = () => /(Chrome|Chromium|Edg)\//.test(navigator.userAgent)

function pageStyle(paper: (typeof PAPERS)[keyof typeof PAPERS], marginBoxes: boolean) {
  const size = `size: ${paper.width}mm ${paper.height}mm;`
  // Side and top margins come from the print table, so the letterhead can reach into them.
  if (!marginBoxes) return `@page { ${size} margin: 0; }`
  const f = LETTERHEAD.footer
  return `@page { ${size} margin: 0 0 ${MARGINS.bottom}mm 0;
    @bottom-center { content: ${JSON.stringify(f.text)}; font-family: ${TAGLINE_FONT}; font-size: ${f.size}pt;
      font-weight: bold; font-style: italic; color: ${f.color}; vertical-align: bottom; padding-bottom: ${f.bottom}mm; } }`
}

export function LetterEditor({
  letter,
  gemini,
  composio,
  briefPlaceholder,
  defaultTitles,
}: {
  letter: EditorLetter
  gemini: boolean
  composio: boolean
  briefPlaceholder: string
  /** Titles a draft may replace because nobody typed them. */
  defaultTitles: string[]
}) {
  const [title, setTitle] = useState(letter.title)
  const [body, setBody] = useState(letter.body)
  const [brief, setBrief] = useState(letter.brief)
  const [save, setSave] = useState<SaveState>("saved")
  const [pages, setPages] = useState(1)
  const [docUrl, setDocUrl] = useState(letter.docUrl)
  const [notice, setNotice] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ body: LetterBody; title: string } | null>(null)
  const [drafting, startDraft] = useTransition()
  const [savingDoc, startDoc] = useTransition()
  const [busy, startBusy] = useTransition()
  const pageRef = useRef<HTMLElement>(null)
  const loaded = useRef(true)
  const onPages = useCallback((n: number) => setPages(n), [])
  const marginBoxes = useSyncExternalStore(noSubscribe, hasMarginBoxes, () => false)

  // Autosave shortly after the last change, like the certificate system.
  useEffect(() => {
    if (loaded.current) {
      loaded.current = false
      return
    }
    setSave("dirty")
    const timer = setTimeout(async () => {
      setSave("saving")
      const res = await saveLetter(letter.id, { title, body })
      setSave(res.ok ? "saved" : { error: res.error })
    }, 900)
    return () => clearTimeout(timer)
  }, [letter.id, title, body])

  useEffect(() => {
    if (save === "saved") return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [save])

  // Print only the letter: a clean copy of the page goes to the end of <body>,
  // laid out as a table so the letterhead and bottom margin repeat on each page.
  useEffect(() => {
    const after = () => document.getElementById("letter-print")?.remove()
    const before = () => {
      after()
      const page = pageRef.current
      if (!page) return
      const copy = page.cloneNode(true) as HTMLElement
      copy.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"))
      copy.querySelectorAll("button").forEach((el) => el.remove())
      const head = copy.querySelector(".letter-head")
      const foot = copy.querySelector(".letter-foot")
      head?.remove()
      foot?.remove()
      const cell = (parent: HTMLElement, tag: "thead" | "tbody" | "tfoot", children: Node[]) => {
        const section = parent.appendChild(document.createElement(tag))
        section.appendChild(document.createElement("tr")).appendChild(document.createElement("td")).append(...children)
      }
      const table = document.createElement("table")
      table.className = "letter-print-table"
      cell(table, "thead", head ? [head] : [])
      cell(table, "tbody", [...copy.childNodes])
      if (marginBoxes) {
        // The @page bottom margin and its tagline repeat on every page by themselves.
        copy.replaceChildren(table)
      } else {
        // An empty <tfoot> keeps the bottom margin; the tagline is fixed to the page
        // bottom (a repeated <tfoot> would sit right under the text on the last page).
        cell(table, "tfoot", [])
        copy.replaceChildren(table, ...(foot ? [foot] : []))
      }
      const holder = document.createElement("div")
      holder.id = "letter-print"
      holder.append(copy)
      document.body.append(holder)
    }
    window.addEventListener("beforeprint", before)
    window.addEventListener("afterprint", after)
    return () => {
      window.removeEventListener("beforeprint", before)
      window.removeEventListener("afterprint", after)
      after()
    }
  }, [marginBoxes])

  const paper = PAPERS[body.paper]
  const pageCss = pageStyle(paper, marginBoxes)

  function draft() {
    setNotice(null)
    startDraft(async () => {
      const res = await draftWithGemini(letter.id, { brief, body })
      if (!res.ok) return setNotice(res.error)
      setUndo({ body, title })
      setBody(res.body)
      if (res.title && defaultTitles.includes(title.trim())) setTitle(res.title)
    })
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <style>{pageCss}</style>
      <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:w-80 lg:shrink-0">
        <div className="flex flex-col gap-1.5">
          <Input
            value={title}
            maxLength={LETTER_TITLE_MAX}
            aria-label="Letter title"
            onChange={(e) => setTitle(e.target.value)}
            className="text-base font-semibold"
          />
          <SaveLabel state={save} />
        </div>
        {notice && (
          <p role="alert" className="rounded-md border border-rose/40 bg-rose/10 px-3 py-2 text-sm text-rose">
            {notice}
          </p>
        )}
        <DraftPanel
          ready={gemini}
          brief={brief}
          setBrief={setBrief}
          placeholder={briefPlaceholder}
          drafting={drafting}
          onDraft={draft}
          canUndo={!!undo}
          onUndo={() => {
            if (!undo) return
            setBody(undo.body)
            setTitle(undo.title)
            setUndo(null)
          }}
        />
        <LayoutPanel body={body} setBody={setBody} />
        <ActionsPanel
          pages={pages}
          composio={composio}
          docUrl={docUrl}
          savingDoc={savingDoc}
          busy={busy}
          onSaveDoc={() =>
            startDoc(async () => {
              setNotice(null)
              const res = await saveToDocs(letter.id, { title, body })
              if (!res.ok) return setNotice(res.error)
              setDocUrl(res.url)
              setSave("saved")
            })
          }
          onDuplicate={() => startBusy(() => duplicateLetter(letter.id))}
          onDelete={() => {
            if (confirm(`Delete "${title}"? This can't be undone. A Google Doc made from it stays in Drive.`)) {
              startBusy(() => deleteLetter(letter.id))
            }
          }}
        />
      </aside>
      <div className={cn("min-w-0 flex-1 transition-opacity", drafting && "pointer-events-none opacity-60")}>
        <LetterPage body={body} onChange={setBody} pageRef={pageRef} onPages={onPages} />
      </div>
    </div>
  )
}

function SaveLabel({ state }: { state: SaveState }) {
  if (typeof state === "object") {
    return <p className="text-xs text-rose">Not saved: {state.error}</p>
  }
  const text = { saved: "All changes saved", dirty: "Editing…", saving: "Saving…" }[state]
  return <p className={cn("readout text-[10px]", state === "saved" ? "text-muted" : "text-amber")}>{text}</p>
}
