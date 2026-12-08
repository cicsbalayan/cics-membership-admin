/**
 * The switches on the Feature flags page. Shared by the server (checks) and
 * the console (labels). Keys are stored in feature_flag.key and sent to the
 * app as-is, so don't rename them.
 */
export const FLAG_KEYS = ["app", "signUps", "applications", "services", "study", "tryon"] as const

export type FlagKey = (typeof FLAG_KEYS)[number]

export const flagInfo: Record<
  FlagKey,
  {
    label: string
    /** What turning it off does. */
    offEffect: string
    /** Shown to students while it's off, unless the admin writes their own. */
    defaultMessage: string
    /** State before anyone flips it. Most switches start on; new paid-for features start off. */
    defaultOn?: boolean
  }
> = {
  app: {
    label: "Mobile app",
    offEffect:
      "Puts the whole app in maintenance. Students see your message instead of the app, and the app's API stops answering, including on older builds.",
    defaultMessage:
      "The CICS Membership app is down for maintenance. Please check back soon.",
  },
  signUps: {
    label: "New accounts",
    offEffect: "Students can't create new accounts. Existing accounts can still sign in.",
    defaultMessage: "New accounts are closed for now. Please check back later.",
  },
  applications: {
    label: "Membership applications",
    offEffect:
      "Students can't submit or resubmit applications. Applications already sent stay in the review queue.",
    defaultMessage:
      "Membership applications are closed for now. Watch for an announcement when they reopen.",
  },
  services: {
    label: "Services",
    offEffect:
      "Hides every service in the app and blocks new requests. You can also pause services one by one on the Services page.",
    defaultMessage: "Services are paused for now. Please check back later.",
  },
  study: {
    label: "Study helper",
    offEffect:
      "Hides the study helper (Classroom assignments and the AI that answers them) and stops any chat in progress. It runs on students' phones with their own AI keys, so the app enforces this switch, not the server.",
    defaultMessage: "The study helper is paused by the council for now. Please check back later.",
  },
  tryon: {
    label: "Virtual try-on",
    offEffect:
      "Hides virtual try-on and stops new try-ons, on every app build. It's only for active members, each limited per day, and it runs on the council's free GPU credits. Starts off until you turn it on.",
    defaultMessage: "Virtual try-on is paused by the council for now. Please check back later.",
    defaultOn: false,
  },
}

/** A switch's state while it has no row in feature_flag yet. */
export function flagDefault(key: FlagKey) {
  return flagInfo[key].defaultOn ?? true
}

export const FLAG_MESSAGE_MAX = 240
