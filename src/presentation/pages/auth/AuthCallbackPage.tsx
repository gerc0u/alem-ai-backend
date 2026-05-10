import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { createAuthController } from '../../auth/createAuthController'

const fallbackRedirect = '/'

function toRouterRedirect(value: string | null): string {
  const redirect = (value || '').trim()
  if (!redirect || redirect.startsWith('//')) {
    return fallbackRedirect
  }

  try {
    const parsed = redirect.startsWith('http')
      ? new URL(redirect)
      : new URL(redirect, window.location.origin)

    if (parsed.origin !== window.location.origin) {
      return fallbackRedirect
    }

    const path = parsed.pathname === '/web' ? '/web/' : parsed.pathname
    if (path === '/' || path === '/web/') {
      return fallbackRedirect
    }
    if (path.startsWith('/web/')) {
      return path.slice('/web'.length) + parsed.search + parsed.hash
    }
    if (path.startsWith('/')) {
      return path + parsed.search + parsed.hash
    }
  } catch {
    return fallbackRedirect
  }

  return fallbackRedirect
}

export default function AuthCallbackPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { authController } = useMemo(() => createAuthController(), [])
  const [error, setError] = useState('')

  useEffect(() => {
    let isCancelled = false
    const redirectTo = toRouterRedirect(searchParams.get('redirect'))

    authController
      .refresh()
      .then(() => authController.bootstrap(true))
      .then((model) => {
        if (isCancelled) return
        if (model.isAuthenticated) {
          navigate(redirectTo, { replace: true })
          return
        }
        navigate('/login', { replace: true })
      })
      .catch(() => {
        if (isCancelled) return
        setError('Не удалось завершить вход. Попробуйте войти снова.')
        navigate('/login', { replace: true })
      })

    return () => {
      isCancelled = true
    }
  }, [authController, navigate, searchParams])

  return (
    <main className="min-h-screen w-full grid place-items-center px-4 py-6">
      <section className="w-full max-w-115 rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_8px_20px_rgba(17,24,39,0.06)]">
        <h1 className="m-0 text-[28px] font-bold text-[#1c1c1e]">{error || 'Завершаем вход...'}</h1>
      </section>
    </main>
  )
}
