import type { AuthTokens } from '../../domain/entities/AuthTokens'
import type { AuthSessionStore } from '../../domain/services/AuthSessionStore'
import { clearLegacyAuthStorage } from '../../shared/auth/legacyAuthStorage'

let memoryTokens: AuthTokens | null = null

export class LocalStorageAuthSessionStore implements AuthSessionStore {
  getTokens(): AuthTokens | null {
    clearLegacyAuthStorage()
    return memoryTokens
  }

  setTokens(tokens: AuthTokens): void {
    memoryTokens = tokens
    clearLegacyAuthStorage()
  }

  clearTokens(): void {
    memoryTokens = null
    clearLegacyAuthStorage()
  }
}
