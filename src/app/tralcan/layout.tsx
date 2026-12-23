import type { Metadata, Viewport } from 'next'
import { TralcanProvider } from '@/components/Site'
import './tralcan.css'

export const metadata: Metadata = {
  title: 'Golf Tralcán',
  description: 'Tarjeta de golf de la cancha Golf Tralcán',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Golf Tralcán' },
}

export const viewport: Viewport = {
  themeColor: '#1E4632',
  width: 'device-width',
  initialScale: 1,
}

export default function TralcanLayout({ children }: { children: React.ReactNode }) {
  return <TralcanProvider>{children}</TralcanProvider>
}
