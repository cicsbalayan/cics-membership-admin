import type { Metadata, Viewport } from "next"
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google"

import "./globals.css"

// The mobile app's typeface, so the console and the app read as one product.
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
})

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
})

export const metadata: Metadata = {
  title: {
    default: "CICS Membership Admin",
    template: "%s | CICS Membership Admin",
  },
  description:
    "Review CICS membership applications and manage members of the College of Informatics and Computing Sciences, BatStateU TNEU Balayan.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#f2f2ef",
  colorScheme: "light",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}
