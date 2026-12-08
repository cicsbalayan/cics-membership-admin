"use client"

import Link from "next/link"
import type { ReactNode } from "react"

import { Button, Field, Panel as Surface, inputStyles } from "@/components/ui"
import { BRIEF_MAX, PAPERS, SIGNERS_MAX, type LetterBody, type Paper } from "@/lib/letters/model"
import { cn } from "@/lib/utils"

/** Side panels of the letter editor. Screen only: printing shows just the page. */
function ToolPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Surface className="flex flex-col gap-3 p-4 sm:p-5">
      <h2 className="eyebrow text-[11px] text-navy">{title}</h2>
      {children}
    </Surface>
  )
}

export function DraftPanel(props: {
  ready: boolean
  brief: string
  setBrief: (v: string) => void
  placeholder: string
  drafting: boolean
  onDraft: () => void
  canUndo: boolean
  onUndo: () => void
}) {
  if (!props.ready) {
    return (
      <ToolPanel title="Write with Gemini">
        <p className="text-sm text-muted">
          Gemini can draft the whole letter from a few lines.{" "}
          <Link href="/dashboard/integrations" className="text-navy underline">
            Set up Gemini
          </Link>{" "}
          first; it takes a minute.
        </p>
      </ToolPanel>
    )
  }
  return (
    <ToolPanel title="Write with Gemini">
      <textarea
        value={props.brief}
        maxLength={BRIEF_MAX}
        rows={5}
        placeholder={props.placeholder}
        onChange={(e) => props.setBrief(e.target.value)}
        className={cn(inputStyles, "h-auto resize-y py-2 leading-relaxed")}
      />
      <p className="text-xs text-muted">
        Say what the letter asks or announces, with dates, places and amounts. Gemini rewrites the recipient and the
        body; signatures stay.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={props.drafting || !props.brief.trim()} onClick={props.onDraft}>
          {props.drafting ? "Drafting…" : "Draft letter"}
        </Button>
        {props.canUndo && (
          <Button type="button" variant="ghost" disabled={props.drafting} onClick={props.onUndo}>
            Undo draft
          </Button>
        )}
      </div>
    </ToolPanel>
  )
}

export function LayoutPanel({ body, setBody }: { body: LetterBody; setBody: (b: LetterBody) => void }) {
  return (
    <ToolPanel title="Page">
      <Field label="Paper">
        <select
          value={body.paper}
          onChange={(e) => setBody({ ...body, paper: e.target.value as Paper })}
          className={inputStyles}
        >
          {Object.entries(PAPERS).map(([key, p]) => (
            <option key={key} value={key}>
              {p.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Signature blocks">
        <select
          value={body.signerLayout}
          onChange={(e) => setBody({ ...body, signerLayout: e.target.value as LetterBody["signerLayout"] })}
          className={inputStyles}
        >
          <option value="stack">One under another</option>
          <option value="grid">Approvers side by side</option>
        </select>
      </Field>
      <Button
        type="button"
        variant="outline"
        disabled={body.signers.length >= SIGNERS_MAX}
        onClick={() =>
          setBody({ ...body, signers: [...body.signers, { label: "Noted by:", name: "", lines: ["Position"] }] })
        }
      >
        Add signature block
      </Button>
      <ul className="flex list-disc flex-col gap-1 pl-4 text-xs text-muted">
        <li>Click highlighted text to edit it. Ctrl+B makes text bold.</li>
        <li>Enter adds a paragraph or line; Backspace on an empty one removes it.</li>
        <li>Signatures are left blank for signing by hand.</li>
      </ul>
    </ToolPanel>
  )
}

export function ActionsPanel(props: {
  pages: number
  composio: boolean
  docUrl: string | null
  savingDoc: boolean
  onSaveDoc: () => void
  onDuplicate: () => void
  onDelete: () => void
  busy: boolean
}) {
  return (
    <ToolPanel title="Print and share">
      {props.pages > 1 && (
        <p className="rounded-md border border-amber/40 bg-amber-tint px-3 py-2 text-xs text-amber">
          This letter runs onto {props.pages} pages. Shorten it, put the signatures side by side, or pick longer paper.
        </p>
      )}
      <Button type="button" onClick={() => window.print()}>
        Print
      </Button>
      {props.composio ? (
        <Button type="button" variant="outline" disabled={props.savingDoc} onClick={props.onSaveDoc}>
          {props.savingDoc ? "Saving to Google Docs…" : props.docUrl ? "Update Google Doc" : "Save to Google Docs"}
        </Button>
      ) : (
        <p className="text-xs text-muted">
          <Link href="/dashboard/integrations" className="text-navy underline">
            Connect Google
          </Link>{" "}
          to save letters as Google Docs.
        </p>
      )}
      {props.docUrl && (
        <a href={props.docUrl} target="_blank" rel="noreferrer" className="text-sm text-navy underline">
          Open the Google Doc
        </a>
      )}
      <div className="mt-1 flex flex-wrap gap-2 border-t border-line pt-3">
        <Button type="button" variant="ghost" disabled={props.busy} onClick={props.onDuplicate}>
          Duplicate
        </Button>
        <Button type="button" variant="danger" disabled={props.busy} onClick={props.onDelete}>
          Delete
        </Button>
      </div>
    </ToolPanel>
  )
}
