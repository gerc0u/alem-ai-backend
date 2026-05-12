import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { createAuthController } from '../../auth/createAuthController'
import type { AuthSessionStore } from '../../../domain/services/AuthSessionStore'
import { HttpAuthRepository } from '../../../infrastructure/repositories/HttpAuthRepository'
import { IndexedDbKeyStore } from '../../../infrastructure/storage/IndexedDbKeyStore'
import { WebDeviceSessionStore } from '../../../infrastructure/storage/WebDeviceSessionStore'
import {
  deriveX25519PublicKeyBase64,
  generateX25519DeviceKeyMaterial,
  getDefaultWebDeviceName,
} from '../../../shared/utils/e2eeDeviceCrypto'

const fallbackRedirect = '/'

interface AuthResponseDto {
  access_token: string
  refresh_token?: string
  token_type?: string
  expires_in?: number
  expires_at?: string
}

/**
 * Hydrates sessionStore by calling /api/v1/auth/refresh with HttpOnly cookie credentials.
 * This is needed after Keycloak sets cookies: localStorage is empty, but the browser
 * has the HttpOnly refresh_token cookie that the backend can use to issue new tokens.
 */
async function hydrateSessionFromCookies(
  sessionStore: AuthSessionStore,
): Promise<void> {
  // If localStorage already has tokens, nothing to do
  if (sessionStore.getTokens()) return

  const response = await fetch('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { Accept: 'application/json' },
    credentials: 'include', // send HttpOnly cookie
  })

  if (!response.ok) return

  const data = (await response.json()) as AuthResponseDto
  if (!data.access_token) return

  const expiresIn = data.expires_in && data.expires_in > 0 ? data.expires_in : 86400
  sessionStore.setTokens({
    accessToken: data.access_token,
    refreshToken: data.refresh_token || '',
    tokenType: data.token_type || 'Bearer',
    expiresIn,
    expiresAt: data.expires_at || new Date(Date.now() + expiresIn * 1000).toISOString(),
  })
}

async function ensureKeycloakWebE2eeSession(sessionStore: AuthSessionStore): Promise<void> {
  const tokens = sessionStore.getTokens()
  if (!tokens?.accessToken) {
    console.warn('[AuthCallback DEBUG] No tokens found, skipping E2EE session setup')
    return
  }

  const authRepository = new HttpAuthRepository()
  const keyStore = new IndexedDbKeyStore()
  const webDeviceSessionStore = new WebDeviceSessionStore()

  try {
    const currentUser = await authRepository.me(tokens.accessToken)
    console.log('[AuthCallback DEBUG] Current User ID:', currentUser.id)
    const deviceId = webDeviceSessionStore.getOrCreateCurrentDeviceId()
    console.log('[AuthCallback DEBUG] Current Device ID:', deviceId)
    const scopedDeviceStorageKey = IndexedDbKeyStore.buildScopedStorageKey(currentUser.id, deviceId)
    console.log('[AuthCallback DEBUG] Scoped Storage Key:', scopedDeviceStorageKey)
    let keyMaterial = await keyStore.getDeviceKeyMaterial(scopedDeviceStorageKey)
    console.log('[AuthCallback DEBUG] Scoped Key Material exists:', !!keyMaterial?.privateKey)

    if (!keyMaterial?.privateKey) {
      const legacyKeyMaterial = await keyStore.getDeviceKeyMaterial(deviceId)

      if (legacyKeyMaterial?.privateKey) {
        console.log('[AuthCallback DEBUG] Found legacy key material, migrating...')
        keyMaterial = legacyKeyMaterial
        await keyStore.saveDeviceKeyMaterial(
          scopedDeviceStorageKey,
          legacyKeyMaterial.privateKey,
          legacyKeyMaterial.publicKey ?? undefined,
        )
      }
    }

    if (!keyMaterial?.privateKey) {
      console.log('[AuthCallback DEBUG] No key material found, generating fresh keys...')
      const generated = await generateX25519DeviceKeyMaterial(deviceId)
      keyMaterial = {
        privateKey: generated.privateKey,
        publicKey: generated.publicKey,
      }
      await keyStore.saveDeviceKeyMaterial(scopedDeviceStorageKey, keyMaterial.privateKey, keyMaterial.publicKey ?? undefined)
      console.log('[AuthCallback DEBUG] Saved new key material to:', scopedDeviceStorageKey)
    }

    const publicKey = keyMaterial.publicKey ?? (await deriveX25519PublicKeyBase64(keyMaterial.privateKey))
    if (!keyMaterial.publicKey) {
      await keyStore.saveDeviceKeyMaterial(scopedDeviceStorageKey, keyMaterial.privateKey, publicKey)
    }

    console.log('[AuthCallback DEBUG] Registering web device...')
    const registration = await authRepository.registerWebDevice(
      {
        deviceId,
        publicKey,
        deviceName: getDefaultWebDeviceName(),
        platform: 'web',
        replaceOtherWebSessions: false,
        includeBackup: false,
      },
      tokens.accessToken,
    )
    console.log('[AuthCallback DEBUG] Device registration successful. New Device ID:', registration.deviceId)

    if (registration.deviceId && registration.deviceId !== deviceId) {
      const nextScopedKey = IndexedDbKeyStore.buildScopedStorageKey(currentUser.id, registration.deviceId)
      await keyStore.saveDeviceKeyMaterial(nextScopedKey, keyMaterial.privateKey, publicKey)
    }

    webDeviceSessionStore.setCurrentDeviceId(registration.deviceId || deviceId)
    sessionStore.setTokens(registration.tokens)
  } catch (error) {
    console.error('[AuthCallback DEBUG] Failed to ensure E2EE session:', error)
    // We don't rethrow here to allow the main flow to continue, 
    // but the messenger will show the QR screen as expected if keys are missing.
  }
}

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
  const { authController, sessionStore } = useMemo(() => createAuthController(), [])
  const [error, setError] = useState('')

  useEffect(() => {
    let isCancelled = false
    const redirectTo = toRouterRedirect(searchParams.get('redirect'))

    // First hydrate localStorage from HttpOnly cookies (set by Keycloak callback),
    // THEN bootstrap the auth model — this prevents the "No refresh token" error.
    hydrateSessionFromCookies(sessionStore)
      .catch(() => {/* ignore, bootstrap will handle unauthenticated state */})
      .then(() => ensureKeycloakWebE2eeSession(sessionStore))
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
  }, [authController, sessionStore, navigate, searchParams])

  return (
    <main className="min-h-screen w-full grid place-items-center px-4 py-6">
      <section className="w-full max-w-115 rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-[0_8px_20px_rgba(17,24,39,0.06)]">
        <h1 className="m-0 text-[28px] font-bold text-[#1c1c1e]">{error || 'Завершаем вход...'}</h1>
      </section>
    </main>
  )
}
