/**
 * The BatStateU letterhead from the CICS capstone deployment report, used on
 * every printed letter page and in Google Docs exports. Measurements are in
 * mm from the page's top-left corner, taken from the report's Word header.
 */
export type LetterheadLine = { text: string; bold?: boolean; size?: number; color?: string }

export const LETTERHEAD = {
  /** Word's header distance: the first line starts 0.5 in from the top. */
  top: 12.7,
  /** Seal floats behind the text, left of the centred lines. */
  seal: { src: "/letterhead/batstateu-seal.png", left: 12.8, top: 3.6, width: 35.6, height: 33.5 },
  /** Centred, Times New Roman 11 pt unless `size` says otherwise. */
  lines: [
    { text: "Republic of the Philippines", bold: true },
    { text: "BATANGAS STATE UNIVERSITY", bold: true, size: 16 },
    { text: "The National Engineering University", bold: true, color: "#d2363b" },
    { text: "Balayan Campus", bold: true },
    { text: "Caloocan, Balayan, Batangas, Philippines 4213", bold: true },
    { text: "Tel Nos.: (+63 43) 980-0385 local 6105" },
  ] satisfies LetterheadLine[],
  /** Centred under the lines, then a 1 pt rule. */
  contact: "E-mail Address: cics.balayan@g.batstate-u.edu.ph | Website Address: http://www.batstate-u.edu.ph",
  college: "College of Informatics and Computing Sciences",
  /** The BatStateU tagline at the foot of every page, as in the council's Word letters. */
  footer: {
    text: "Leading Innovations, Transforming Lives, Building the Nation",
    font: "Century Gothic",
    size: 12,
    color: "#d2363b",
    /** From the page's bottom edge to the bottom of the line. */
    bottom: 8,
  },
} as const
