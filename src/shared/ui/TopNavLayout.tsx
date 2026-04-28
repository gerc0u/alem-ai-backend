import { Outlet } from 'react-router-dom'
import type { ReactNode } from 'react'

interface TopNavLayoutProps {
  topNav: ReactNode
  background?: string
  fontFamily?: string
  outletContext?: unknown
}

export default function TopNavLayout({
  topNav,
  background = '#EDF0F7',
  fontFamily = "'Inter', sans-serif",
  outletContext,
}: TopNavLayoutProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background, fontFamily, overflow: 'hidden' }}>
      {topNav}
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Outlet context={outletContext} />
      </div>
    </div>
  )
}
