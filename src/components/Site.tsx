'use client'
import { createContext, useContext } from 'react'

const SiteContext = createContext(false)

export function TralcanProvider({ children }: { children: React.ReactNode }) {
  return <SiteContext.Provider value={true}>{children}</SiteContext.Provider>
}

// true dentro de Golf Tralcán, false en GolfCard.
export const useTralcan = () => useContext(SiteContext)

// Logo: cerro Tralcán y río San Pedro, en dos trazos.
export function TralcanLogo({ size = 44, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size * 0.8} viewBox="6 6 100 80" fill="none" stroke={color} strokeWidth={4.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11.2 45.8C21 30.5 26.5 15.6 38.3 15.6C44.8 15.6 51 23.3 57.3 23.3C62.5 23.3 67.5 11.1 75.7 11.1C84 11.1 90.3 31.5 95.3 47.1" />
      <path d="M11.2 54.7C24 54.3 33 56.2 40.5 63.5C46.5 69.5 49.5 76.5 58 79.8C67.5 83.5 85 81.4 99.8 80.2" />
    </svg>
  )
}
