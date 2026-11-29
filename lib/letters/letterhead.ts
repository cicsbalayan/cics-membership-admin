/**
 * The BatStateU letterhead from the CICS capstone deployment report, used on
 * every printed letter page and in Google Docs exports, set a little smaller
 * than the report. Measurements are in mm from the page's top-left corner.
 */
export type LetterheadLine = { text: string; bold?: boolean; size?: number; color?: string }

export const LETTERHEAD = {
  /** The first line starts this far from the top of the page. */
  top: 11,
  /** Times New Roman size of the letterhead text, in pt, unless a line says otherwise. */
  size: 9.5,
  /** Seal left of the centred lines, level with them. */
  seal: { src: "/letterhead/batstateu-seal.png", left: 20, top: 11, width: 26, height: 24.5 },
  /** Centred, one per line. */
  lines: [
    { text: "Republic of the Philippines", bold: true },
    { text: "BATANGAS STATE UNIVERSITY", bold: true, size: 13 },
    { text: "The National Engineering University", bold: true, color: "#d2363b" },
    { text: "Balayan Campus", bold: true },
    { text: "Caloocan, Balayan, Batangas, Philippines 4213", bold: true },
    { text: "Tel Nos.: (+63 43) 980-0385 local 6105" },
  ] satisfies LetterheadLine[],
  /** Centred under the lines, then a 1 pt rule. */
  contact: {
    text: "E-mail Address: cics.balayan@g.batstate-u.edu.ph | Website Address: http://www.batstate-u.edu.ph",
    size: 8.5,
  },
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
