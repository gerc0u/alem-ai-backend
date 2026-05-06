import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { createAuthController } from '../auth/createAuthController'

interface ProtectedRouteProps {
  children?: ReactNode
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const location = useLocation()
  const { authController } = useMemo(() => createAuthController(), [])
  const [isChecking, setIsChecking] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    let isCancelled = false

    // Check for token in URL (for mobile/embedded integration)
    const searchParams = new URLSearchParams(location.search)
    const tokenFromUrl = searchParams.get('token') || searchParams.get('accessToken')

    if (tokenFromUrl) {
      try {
        const tokens = {
          accessToken: tokenFromUrl,
          refreshToken: '', 
          tokenType: 'Bearer',
          expiresIn: 3600,
          expiresAt: new Date(Date.now() + 86400 * 1000).toISOString() // 24h fallback
        }
        
        localStorage.setItem('superapp.auth.tokens', JSON.stringify(tokens))
        localStorage.setItem('access_token', tokenFromUrl)

        // Clean up URL
        const params = new URLSearchParams(location.search)
        params.delete('token')
        params.delete('accessToken')
        const newSearch = params.toString()
        const newUrl = window.location.pathname + (newSearch ? '?' + newSearch : '')
        window.history.replaceState({}, '', newUrl)
      } catch (e) {
        console.error('Failed to inject token from URL', e)
      }
    }

    authController
      .bootstrap()
      .then((model) => {
        if (!isCancelled) {
          setIsAuthenticated(model.isAuthenticated)
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsChecking(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [authController])

  if (isChecking) {
    return (
      <main className="min-h-screen w-full grid place-items-center px-4 py-6">
        <section className="w-full max-w-115 rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_8px_20px_rgba(17,24,39,0.06)]">
          <h1 className="m-0 text-[28px] font-bold text-[#1c1c1e]">Загрузка...</h1>
        </section>
      </main>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children ?? <Outlet />
}
