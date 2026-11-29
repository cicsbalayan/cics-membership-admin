"use client"

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react"

import { Editable, focusField } from "@/components/letters/editable"
import { LetterFooter, Letterhead } from "@/components/letters/letterhead"
import "@/components/letters/letter.css"
import { MARGINS, PAPERS, type LetterBody, type LetterSigner } from "@/lib/letters/model"
import { cn } from "@/lib/utils"

const MM = 96 / 25.4
const MAX_LINES = 4

const replace = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j === i ? v : x))
const insert = <T,>(list: T[], i: number, v: T) => [...list.slice(0, i), v, ...list.slice(i)]
const remove = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i)

/**
 * Printed pages the letter needs, following print's rules: every page repeats
 * the letterhead, text breaks between lines (leaving the rest of a cut line
 * empty) and a signature block never splits, so it moves down whole.
 */
function countPages(page: HTMLElement, paperHeight: number) {
  const head = page.querySelector<HTMLElement>(".letter-head")?.offsetHeight ?? 0
  const perPage = paperHeight * MM - head - MARGINS.bottom * MM
  if (perPage <= 0) return 1
  const blocks = [...page.children].flatMap((el) => {
    if (el.classList.contains("letter-signers")) return [...el.children]
    return el.classList.contains("letter-head") || el.classList.contains("letter-foot") ? [] : [el]
  }) as HTMLElement[]
  let shift = 0
  let end = 0
  for (const block of blocks) {
    const top = block.offsetTop - head + shift
    const bottom = top + block.offsetHeight
    const edge = (Math.floor(top / perPage) + 1) * perPage
    if (bottom > edge && block.offsetHeight < perPage) {
      const line = parseFloat(getComputedStyle(block).lineHeight) || block.offsetHeight
      const unsplittable = block.classList.contains("letter-signer") || block.offsetHeight <= line + 1
      // The line that crosses the edge (or the whole block) starts the next page.
      const cut = unsplittable ? top : top + Math.floor((edge - top) / line) * line
      shift += edge - cut
    }
    end = Math.max(end, block.offsetTop - head + shift + block.offsetHeight)
  }
  return Math.max(1, Math.ceil((end - 1) / perPage))
}

type Props = {
  body: LetterBody
  onChange: (body: LetterBody) => void
  pageRef: RefObject<HTMLElement | null>
  /** How many printed pages the letter needs. */
  onPages: (pages: number) => void
}

/** The letter at its real paper size, scaled down to fit narrow screens. */
export function LetterPage({ body, onChange, pageRef, onPages }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [height, setHeight] = useState(0)
  const focusNext = useRef<string | null>(null)
  const paper = PAPERS[body.paper]

  // Fields added by Enter only exist after the next render; focus them then.
  useEffect(() => {
    if (!focusNext.current) return
    focusField(pageRef.current, focusNext.current)
    focusNext.current = null
  })
  /** After a change that adds or removes a field. */
  const focusAfter = (key: string) => (focusNext.current = key)
  /** Moving between fields that are already there. */
  const focusNow = (key: string) => focusField(pageRef.current, key)

  useLayoutEffect(() => {
    const sheet = sheetRef.current
    const page = pageRef.current
    if (!sheet || !page) return
    const measure = () => {
      setScale(Math.min(1, (sheet.clientWidth - 2) / (paper.width * MM)))
      setHeight(page.offsetHeight)
      onPages(countPages(page, paper.height))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(sheet)
    ro.observe(page)
    return () => ro.disconnect()
  }, [paper, pageRef, onPages])

  const set = (patch: Partial<LetterBody>) => onChange({ ...body, ...patch })
  const { recipient, paragraphs, signers } = body

  const setSigner = (i: number, s: LetterSigner) => set({ signers: replace(signers, i, s) })

  /** Editable lines under a name: Enter adds one below, Backspace on an empty one removes it. */
  const lines = (list: string[], key: string, placeholder: (i: number) => string, save: (l: string[]) => void, back: string) =>
    list.map((line, i) => (
      <Editable
        key={i}
        focusKey={`${key}-${i}`}
        className="letter-line"
        value={line}
        placeholder={placeholder(i)}
        onChange={(v) => save(replace(list, i, v))}
        onEnter={() => {
          if (list.length >= MAX_LINES) return
          save(insert(list, i + 1, ""))
          focusAfter(`${key}-${i + 1}`)
        }}
        onRemoveEmpty={() => {
          save(remove(list, i))
          focusAfter(i > 0 ? `${key}-${i - 1}` : back)
        }}
      />
    ))

  return (
    <div ref={sheetRef} className="letter-sheet">
      <div style={{ width: paper.width * MM * scale, height: height * scale, margin: "0 auto" }}>
        <div style={{ width: paper.width * MM, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          <article
            ref={pageRef as RefObject<HTMLElement>}
            className="letter-page"
            style={
              {
                width: `${paper.width}mm`,
                minHeight: `${paper.height}mm`,
                padding: `0 ${MARGINS.right}mm ${MARGINS.bottom}mm ${MARGINS.left}mm`,
                "--ml": `${MARGINS.left}mm`,
                "--mr": `${MARGINS.right}mm`,
                "--mb": `${MARGINS.bottom}mm`,
              } as CSSProperties
            }
          >
            <Letterhead />
            <Editable focusKey="date" className="letter-line" value={body.date} placeholder="Date" onChange={(date) => set({ date })} onEnter={() => focusNow("to")} />
            <div className="letter-gap" />
            <Editable
              focusKey="to"
              className="letter-line letter-name"
              value={recipient.name}
              placeholder="RECIPIENT'S FULL NAME"
              onChange={(name) => set({ recipient: { ...recipient, name } })}
              onEnter={() => {
                if (recipient.lines.length > 0) return focusNow("to-line-0")
                set({ recipient: { ...recipient, lines: [""] } })
                focusAfter("to-line-0")
              }}
            />
            {lines(recipient.lines, "to-line", (i) => (i === 0 ? "Position" : "Office or campus"), (l) => set({ recipient: { ...recipient, lines: l } }), "to")}
            <div className="letter-gap" />
            <Editable focusKey="salutation" className="letter-line" value={body.salutation} placeholder="Sir:" onChange={(salutation) => set({ salutation })} onEnter={() => focusNow("p-0")} />
            <div className="letter-gap" />
            {paragraphs.map((p, i) => (
              <Editable
                key={i}
                as="p"
                focusKey={`p-${i}`}
                className="letter-line letter-para"
                value={p}
                placeholder="Type a paragraph, or write a brief and let Gemini draft the letter."
                onChange={(v) => set({ paragraphs: replace(paragraphs, i, v) })}
                onEnter={() => {
                  set({ paragraphs: insert(paragraphs, i + 1, "") })
                  focusAfter(`p-${i + 1}`)
                }}
                onRemoveEmpty={
                  paragraphs.length > 1
                    ? () => {
                        set({ paragraphs: remove(paragraphs, i) })
                        focusAfter(`p-${Math.max(0, i - 1)}`)
                      }
                    : undefined
                }
              />
            ))}
            <div className={cn("letter-signers", body.signerLayout === "grid" ? "letter-grid" : "letter-stack")}>
              {signers.map((s, i) => (
                <div key={i} className="letter-signer">
                  <Editable focusKey={`s${i}-label`} className="letter-line" value={s.label} placeholder="Approved:" onChange={(label) => setSigner(i, { ...s, label })} onEnter={() => focusNow(`s${i}-name`)} />
                  <div className="letter-sigspace" />
                  <Editable
                    focusKey={`s${i}-name`}
                    className="letter-line letter-name"
                    value={s.name}
                    placeholder="FULL NAME"
                    onChange={(name) => setSigner(i, { ...s, name })}
                    onEnter={() => {
                      if (s.lines.length > 0) return focusNow(`s${i}-line-0`)
                      setSigner(i, { ...s, lines: [""] })
                      focusAfter(`s${i}-line-0`)
                    }}
                  />
                  {lines(s.lines, `s${i}-line`, (j) => (j === 0 ? "Position" : "Office"), (l) => setSigner(i, { ...s, lines: l }), `s${i}-name`)}
                  <button type="button" className="letter-remove" title="Remove this signature block" aria-label={`Remove signature block ${i + 1}`} onClick={() => set({ signers: remove(signers, i) })}>
                    ×
                  </button>
                </div>
              ))}
            </div>
            <LetterFooter />
          </article>
        </div>
      </div>
    </div>
  )
}
