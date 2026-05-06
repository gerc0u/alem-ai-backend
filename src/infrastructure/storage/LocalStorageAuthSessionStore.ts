import type { AuthTokens } from '../../domain/entities/AuthTokens'
import type { AuthSessionStore } from '../../domain/services/AuthSessionStore'

const STORAGE_KEY = 'superapp.auth.tokens'
const LEGACY_TOKEN_KEYS = [STORAGE_KEY, 'access_token', 'refresh_token']

let memoryTokens: AuthTokens | null = null

const clearLegacyTokenStorage = (): void => {
  for (const key of LEGACY_TOKEN_KEYS) {
    localStorage.removeItem(key)
  }
}

export class LocalStorageAuthSessionStore implements AuthSessionStore {
  getTokens(): AuthTokens | null {
    clearLegacyTokenStorage()
    return memoryTokens
  }

  setTokens(tokens: AuthTokens): void {
    memoryTokens = tokens
    clearLegacyTokenStorage()
  }

  clearTokens(): void {
    memoryTokens = null
    clearLegacyTokenStorage()
  }
}
