import { currentAcademicYear } from "@/lib/academic-year"
import { letterDate, type LetterBody, type LetterSigner } from "@/lib/letters/model"

/**
 * Starting points for new letters. They hold positions and offices only:
 * names carry over from the council's last letter (see withKnownNames), so
 * nobody has to edit source code when officers change.
 */
export const PRESET_IDS = ["approval", "request", "invitation", "excuse", "blank"] as const
export type PresetId = (typeof PRESET_IDS)[number]

type Preset = {
  label: string
  hint: string
  title: (ay: string) => string
  /** Tells Gemini what this kind of letter is for. */
  guide: string
  briefPlaceholder: string
  body: (ay: string) => Omit<LetterBody, "paper" | "signerLayout" | "date">
}

const SENDER: LetterSigner = {
  label: "Respectfully yours,",
  name: "",
  lines: ["President, CICS SC - Balayan"],
}
const ADVISER: LetterSigner = {
  label: "Recommending Approval:",
  name: "",
  lines: ["Adviser, CICS SC", "BatStateU The NEU – Balayan"],
}
const OSO_LINES = ["Head, Office of Student Organization", "BatStateU The NEU – Alangilan"]
const APPROVER: LetterSigner = { label: "Approved:", name: "", lines: OSO_LINES }

export const presets: Record<PresetId, Preset> = {
  approval: {
    label: "Request for approval",
    hint: "Ask the Office of Student Organization to approve fees or an activity. Starts as the membership fee letter.",
    title: (ay) => `Request for Approval to Membership Fees ${ay}`,
    guide:
      "A request for approval addressed to the Head of the Office of Student Organization, recommended by the council adviser. State exactly what is requested, the amount or schedule, how funds or resources will be used, and an assurance of proper accounting.",
    briefPlaceholder:
      "e.g. Approval to hold CICS Days on March 10–12 in the gym, ₱100 registration per team for the esports tournament.",
    body: (ay) => ({
      recipient: { name: "", lines: OSO_LINES },
      salutation: "Sir:",
      paragraphs: [
        "Greetings of peace and prosperity!",
        `We respectfully request approval to collect membership fees from the students of the **College of Informatics and Computing Sciences** for the **${ay} Academic Year**.`,
        "The proposed membership fee is **₱50.00** per member. The collected fees will be used to support the organization's activities, programs, and other legitimate organizational needs in accordance with the policies and guidelines of the institution.",
        "We respectfully request your approval to proceed with the collection of the stated membership fee. We assure you that all funds collected will be properly recorded, accounted for, and used only for authorized organizational purposes.",
        "Thank you for your time and consideration. We look forward to your favorable response.",
      ],
      signers: [SENDER, ADVISER, APPROVER],
    }),
  },
  request: {
    label: "Request letter",
    hint: "Borrow a venue or equipment, or ask an office for support.",
    title: () => "Request letter",
    guide:
      "A request to a university office or official for a venue, equipment, or support. Name the event, date, time, place and what is needed, and who is responsible.",
    briefPlaceholder: "e.g. Borrow the AVR and 2 projectors on Dec 5, 1–5 PM, for the TechQuest finals.",
    body: () => ({
      recipient: { name: "", lines: ["Position", "BatStateU The NEU – Balayan"] },
      salutation: "Sir/Madam:",
      paragraphs: ["Greetings of peace and prosperity!", "", "Thank you for your time and consideration. We look forward to your favorable response."],
      signers: [SENDER, ADVISER, { label: "Approved:", name: "", lines: ["Position", "BatStateU The NEU – Balayan"] }],
    }),
  },
  invitation: {
    label: "Invitation letter",
    hint: "Invite a speaker, judge or guest to a council event.",
    title: () => "Invitation letter",
    guide:
      "A warm but formal invitation to a guest, speaker or judge. Give the event name, purpose, date, time and venue, the role offered, and a contact person for confirmation.",
    briefPlaceholder: "e.g. Invite Engr. Cruz as judge for the TechQuest hackathon on Dec 5, 8 AM, CICS building.",
    body: () => ({
      recipient: { name: "", lines: ["Position", "Office or company"] },
      salutation: "Dear Sir/Madam:",
      paragraphs: ["Greetings of peace and prosperity!", "", "We are looking forward to your positive response."],
      signers: [SENDER, { ...ADVISER, label: "Noted by:" }],
    }),
  },
  excuse: {
    label: "Excuse letter",
    hint: "Ask faculty to excuse students from classes for a council activity.",
    title: () => "Excuse letter",
    guide:
      "A request to faculty to excuse named students or a whole program from classes because of an official council activity. Give the activity, the dates and times, and the students covered; ask that they be allowed to make up missed work.",
    briefPlaceholder: "e.g. Excuse all BSIT students on Oct 27, 1–5 PM, for the CICS General Assembly.",
    body: () => ({
      recipient: { name: "", lines: ["Faculty, College of Informatics and Computing Sciences", "BatStateU The NEU – Balayan"] },
      salutation: "Dear Ma'am/Sir:",
      paragraphs: ["Greetings of peace and prosperity!", "", "Thank you for your kind consideration."],
      signers: [SENDER, { ...ADVISER, label: "Noted by:" }],
    }),
  },
  blank: {
    label: "Blank letter",
    hint: "The same format with an empty body.",
    title: () => "Untitled letter",
    guide: "A formal letter from the CICS Student Council.",
    briefPlaceholder: "Describe the letter: who it is for, what you ask or announce, dates, amounts.",
    body: () => ({
      recipient: { name: "", lines: ["Position", "Office"] },
      salutation: "Sir/Madam:",
      paragraphs: ["Greetings of peace and prosperity!", ""],
      signers: [SENDER],
    }),
  },
}

export function isPresetId(value: string): value is PresetId {
  return (PRESET_IDS as readonly string[]).includes(value)
}

/** A fresh letter body for a preset, dated today. */
export function presetBody(id: PresetId, now = new Date()): LetterBody {
  const ay = currentAcademicYear(now)
  // With the letterhead on top, approval letters fit one page with the approvers side by side.
  const signerLayout = id === "approval" ? "grid" : "stack"
  return { paper: "letter", signerLayout, date: `**${letterDate(now)}**`, ...presets[id].body(ay) }
}

const key = (line: string | undefined) =>
  (line ?? "").replaceAll("**", "").replace(/\s+/g, " ").trim().toLowerCase()

/**
 * Fills empty names from people the council already wrote to or signed as,
 * matched by their first position line ("Adviser, CICS SC" and so on).
 */
export function withKnownNames(body: LetterBody, known: LetterSigner[]): LetterBody {
  const byRole = new Map<string, string>()
  for (const s of known) {
    const role = key(s.lines[0])
    if (role && s.name.trim() && !byRole.has(role)) byRole.set(role, s.name)
  }
  const fill = (name: string, lines: string[]) => name || byRole.get(key(lines[0])) || ""
  return {
    ...body,
    recipient: { ...body.recipient, name: fill(body.recipient.name, body.recipient.lines) },
    signers: body.signers.map((s) => ({ ...s, name: fill(s.name, s.lines) })),
  }
}
