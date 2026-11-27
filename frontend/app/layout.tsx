import type { Metadata, Viewport } from "next"
import { Figtree } from "next/font/google"

import "./globals.css"
import { Providers } from "@/components/providers"
import { Scene } from "@/components/scene/scene"
import { AppShell } from "@/components/app-shell"
import { themeBootScript } from "@/lib/themes"

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["300", "500", "600", "700"],
  variable: "--font-figtree",
})

export const metadata: Metadata = {
  title: "Petal",
  description: "A cosy home for your to-dos and boards.",
}

export const viewport: Viewport = { themeColor: "#FADDE2" }

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="blush"
      suppressHydrationWarning
      className={figtree.variable}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-svh">
        <Providers>
          <Scene />
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  )
}
