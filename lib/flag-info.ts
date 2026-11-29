/**
 * The switches on the Feature flags page. Shared by the server (checks) and
 * the console (labels). Keys are stored in feature_flag.key and sent to the
 * app as-is, so don't rename them.
 */
export const FLAG_KEYS = ["app", "signUps", "applications", "services"] as const

export type FlagKey = (typeof FLAG_KEYS)[number]

export const flagInfo: Record<
  FlagKey,
  {
    label: string
    /** What turning it off does. */
    offEffect: string
    /** Shown to students while it's off, unless the admin writes their own. */
    defaultMessage: string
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
}

export const FLAG_MESSAGE_MAX = 240
