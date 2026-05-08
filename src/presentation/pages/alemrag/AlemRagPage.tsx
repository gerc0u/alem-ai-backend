import { useEffect } from 'react'
import { createAuthController } from '../../auth/createAuthController'


const LEGACY_STORAGE = {
  apiBase: 'rag_api_base',
  token: 'rag_api_token',
  tokenAuto: 'rag_token_auto',
  welcome: 'rag_welcome',
  authPayload: 'rag_auth_payload',
  guest: 'rag_guest',
  showWelcomeBubble: 'rag_show_welcome_bubble',
} as const

const ENV_RAG_ORIGIN = String(import.meta.env.VITE_RAG_ORIGIN ?? '').trim()
const APP_BASE_URL = import.meta.env.BASE_URL

const getRagOrigin = () => {
  if (ENV_RAG_ORIGIN) {
    return ENV_RAG_ORIGIN.replace(/\/$/, '')
  }

  const { hostname, origin } = window.location
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'https://alem-workspace.gov.kz'
  }

  return origin.replace(/\/$/, '')
}

const getRagApiBase = () => getRagOrigin()
const getIframePath = () => new URL(`${APP_BASE_URL}alem-rag-static/index.html`, window.location.origin).toString()

export default function AlemRagPage() {
  useEffect(() => {
    const ragApiBase = getRagApiBase()
    if (window.sessionStorage.getItem(LEGACY_STORAGE.apiBase)?.trim() !== ragApiBase) {
      window.sessionStorage.setItem(LEGACY_STORAGE.apiBase, ragApiBase)
    }

    // Sync tokens for Alem RAG
    const { sessionStore } = createAuthController()
    const tokens = sessionStore.getTokens()
    if (tokens?.accessToken) {
      window.sessionStorage.setItem(LEGACY_STORAGE.token, tokens.accessToken)
      window.sessionStorage.setItem(LEGACY_STORAGE.tokenAuto, 'true')
      
      // Also update auth payload if needed
      try {
        const existingPayload = window.sessionStorage.getItem(LEGACY_STORAGE.authPayload)
        const payload = existingPayload ? JSON.parse(existingPayload) : {}
        payload.access_token = tokens.accessToken
        payload.accessToken = tokens.accessToken
        window.sessionStorage.setItem(LEGACY_STORAGE.authPayload, JSON.stringify(payload))
      } catch (e) {
        // ignore
      }
    }

  }, [])

  return (
    <div className="h-full min-h-0 overflow-hidden bg-[#f3f4f6]">
      <iframe
        src={getIframePath()}
        title="Alem RAG"
        className="block h-full min-h-0 w-full border-0 bg-transparent"
      />
    </div>
  )
}
