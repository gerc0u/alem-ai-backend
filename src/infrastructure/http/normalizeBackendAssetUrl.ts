const TARGET_ORIGIN = 'https://alem-superapp.qaztech.gov.kz'
const TARGET_HOSTNAME = 'alem-superapp.qaztech.gov.kz'
const LEGACY_BACKEND_HOSTNAME = '92.38.48.9'
const LEGACY_BACKEND_PORT = '18080'

export const normalizeBackendAssetUrl = (
  rawUrl: string | null | undefined,
): string | null | undefined => {
  if (!rawUrl) {
    return rawUrl
  }

  if (typeof window === 'undefined') {
    return rawUrl
  }

  try {
    const parsed = new URL(rawUrl, window.location.origin)
    const isLegacyBackendUrl =
      parsed.hostname === LEGACY_BACKEND_HOSTNAME && parsed.port === LEGACY_BACKEND_PORT
    const isTargetWithLegacyPort =
      parsed.hostname === TARGET_HOSTNAME && parsed.port === LEGACY_BACKEND_PORT

    if (!isLegacyBackendUrl && !isTargetWithLegacyPort) {
      return rawUrl
    }

    const target = new URL(TARGET_ORIGIN)
    parsed.protocol = target.protocol
    parsed.hostname = target.hostname
    parsed.port = ''
    return parsed.toString()
  } catch {
    return rawUrl
      .replace('http://92.38.48.9:18080', TARGET_ORIGIN)
      .replace('https://92.38.48.9:18080', TARGET_ORIGIN)
      .replace('http://alem-superapp.qaztech.gov.kz:18080', TARGET_ORIGIN)
      .replace('https://alem-superapp.qaztech.gov.kz:18080', TARGET_ORIGIN)
  }
}
