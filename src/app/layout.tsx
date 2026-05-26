import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'

const geist = Geist({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'PingPong Cup',
  description: 'Werk pingpong rankings & challenges',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" className="dark">
      <body className={`${geist.className} min-h-screen bg-background text-foreground`}>
        {children}
      </body>
    </html>
  )
}
