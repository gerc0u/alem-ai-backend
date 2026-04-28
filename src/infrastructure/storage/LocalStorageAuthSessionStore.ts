import type { AuthTokens } from '../../domain/entities/AuthTokens'
import type { AuthSessionStore } from '../../domain/services/AuthSessionStore'

const STORAGE_KEY = 'superapp.auth.tokens'

export class LocalStorageAuthSessionStore implements AuthSessionStore {
  getTokens(): AuthTokens | null {
    const raw = localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return null
    }

    try {
      return JSON.parse(raw) as AuthTokens
    } catch {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }
  }

  setTokens(tokens: AuthTokens): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens))
  }

  clearTokens(): void {
    localStorage.removeItem(STORAGE_KEY)
  }
}
