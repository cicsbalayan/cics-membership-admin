import type { Metadata, Viewport } from "next"
import { Geist_Mono, Saira } from "next/font/google"

import "./globals.css"

const saira = Saira({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-saira",
})

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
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
  themeColor: "#060a18",
  colorScheme: "dark",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${saira.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}
