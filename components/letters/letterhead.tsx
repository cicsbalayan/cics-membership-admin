import { Montserrat } from "next/font/google"

import { LETTERHEAD, type LetterheadLine } from "@/lib/letters/letterhead"
import { MARGINS } from "@/lib/letters/model"

/** Stand-in for Century Gothic on computers without it (it comes with Microsoft Office). */
const taglineFallback = Montserrat({ subsets: ["latin"], weight: "700", style: "italic", variable: "--font-tagline" })

/** The tagline's font stack, also used by the print footer in @page (see letter-editor). */
export const TAGLINE_FONT = `"Century Gothic", CenturyGothic, "URW Gothic", "URW Gothic L", ${taglineFallback.style.fontFamily}, sans-serif`

/**
 * The BatStateU letterhead at the top of the page. Printing repeats it on
 * every page (see the print table in letter-editor). Not editable.
 */
export function Letterhead() {
  const { seal } = LETTERHEAD
  return (
    <header className="letter-head" style={{ paddingTop: `${LETTERHEAD.top}mm`, fontSize: `${LETTERHEAD.size}pt` }}>
      {/* A plain img: it must already be loaded when the print copy is made. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="letter-seal"
        src={seal.src}
        alt=""
        style={{
          left: `${seal.left - MARGINS.left}mm`,
          top: `${seal.top}mm`,
          width: `${seal.width}mm`,
          height: `${seal.height}mm`,
        }}
      />
      {(LETTERHEAD.lines as readonly LetterheadLine[]).map((line) => (
        <p
          key={line.text}
          className="letter-head-center"
          style={{
            fontWeight: line.bold ? "bold" : undefined,
            fontSize: line.size ? `${line.size}pt` : undefined,
            color: line.color,
          }}
        >
          {line.text}
        </p>
      ))}
      <p className="letter-head-contact" style={{ fontSize: `${LETTERHEAD.contact.size}pt` }}>
        {LETTERHEAD.contact.text}
      </p>
      <div className="letter-head-rule" />
      <p className="letter-head-college">&nbsp;{LETTERHEAD.college}</p>
      <div className="letter-head-gap" />
    </header>
  )
}

/** The red BatStateU tagline at the bottom of the page; printing repeats it on every page. */
export function LetterFooter() {
  const { footer } = LETTERHEAD
  return (
    <footer
      className={`letter-foot ${taglineFallback.variable}`}
      style={{ fontSize: `${footer.size}pt`, color: footer.color, paddingBottom: `${footer.bottom}mm` }}
    >
      {footer.text}
    </footer>
  )
}
