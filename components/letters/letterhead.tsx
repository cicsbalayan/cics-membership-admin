import { LETTERHEAD, type LetterheadLine } from "@/lib/letters/letterhead"
import { MARGINS } from "@/lib/letters/model"

/**
 * The BatStateU letterhead at the top of the page. Printing repeats it on
 * every page (see the print table in letter-editor). Not editable.
 */
export function Letterhead() {
  const { seal } = LETTERHEAD
  return (
    <header className="letter-head" style={{ paddingTop: `${LETTERHEAD.top}mm` }}>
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
      <p>&nbsp;{LETTERHEAD.contact}</p>
      <div className="letter-head-rule" />
      <p className="letter-head-college">&nbsp;{LETTERHEAD.college}</p>
      <div className="letter-head-gap" />
    </header>
  )
}
