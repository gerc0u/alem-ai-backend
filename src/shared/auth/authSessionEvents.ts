export interface AuthSessionExpiredDetail {
  message?: string
  reason?: 'unauthorized' | 'device_rotation' | 'websocket'
}

export const AUTH_SESSION_EXPIRED_EVENT = 'superapp:auth-session-expired'

export const dispatchAuthSessionExpired = (detail: AuthSessionExpiredDetail = {}): void => {
  if (typeof window === 'undefined') {
    return
  }

  window.dispatchEvent(new CustomEvent<AuthSessionExpiredDetail>(AUTH_SESSION_EXPIRED_EVENT, { detail }))
}
