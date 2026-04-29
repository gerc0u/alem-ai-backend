const encoder = new TextEncoder()
const decoder = new TextDecoder()
const X25519_ALGORITHM = { name: 'X25519' } as const
const X25519_PKCS8_PREFIX = Uint8Array.from([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06,
  0x03, 0x2b, 0x65, 0x6e, 0x04, 0x22, 0x04, 0x20,
])

const createWebCryptoUnavailableError = (): Error => {
  const secureContextHint =
    typeof globalThis.isSecureContext === 'boolean' && !globalThis.isSecureContext
      ? ' Open the app over HTTPS (or localhost) and try again.'
      : ' Open the app in a modern browser and try again.'

  return new Error(`This browser cannot use Web Crypto for E2EE device keys.${secureContextHint}`)
}

const createX25519UnsupportedError = (cause: unknown): Error => {
  const secureContextHint =
    typeof globalThis.isSecureContext === 'boolean' && !globalThis.isSecureContext
      ? ' Open the app over HTTPS (or localhost) and try again.'
      : ''
  const causeMessage = cause instanceof Error && cause.message.trim() ? ` Browser error: ${cause.message}` : ''

  return new Error(
    `This browser cannot generate X25519 E2EE device keys with Web Crypto.${secureContextHint} Use a browser/runtime with WebCrypto X25519 support or switch to QR linked-device flow.${causeMessage}`,
  )
}

const isUnrecognizedAlgorithmError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false
  }

  return /unrecognized name|unrecognized algorithm|algorithm.*not supported|not supported/i.test(error.message)
}

const ensureSubtleCrypto = (): SubtleCrypto => {
  const subtle = globalThis.crypto?.subtle

  if (!subtle) {
    throw createWebCryptoUnavailableError()
  }

  return subtle
}

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = ''

  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index])
  }

  return btoa(binary)
}

export const normalizeBase64 = (value: string): string => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padding = normalized.length % 4

  if (padding === 0) {
    return normalized
  }

  return normalized.padEnd(normalized.length + (4 - padding), '=')
}

export const base64ToBytes = (value: string): Uint8Array => {
  const binary = atob(normalizeBase64(value))
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}

export const generateStableWebDeviceId = (): string => {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const exportPublicKeyRawBase64 = async (publicKey: CryptoKey): Promise<string> => {
  const subtle = ensureSubtleCrypto() as SubtleCrypto & {
    exportKey: (format: string, key: CryptoKey) => Promise<ArrayBuffer>
  }

  try {
    const raw = await subtle.exportKey('raw', publicKey)
    return bytesToBase64(new Uint8Array(raw))
  } catch {
    const raw = await subtle.exportKey('raw-public', publicKey)
    return bytesToBase64(new Uint8Array(raw))
  }
}

const derivePublicKeyFromPrivateKey = async (privateKey: CryptoKey): Promise<CryptoKey> => {
  const subtle = ensureSubtleCrypto() as SubtleCrypto & {
    getPublicKey?: (key: CryptoKey, keyUsages: KeyUsage[]) => Promise<CryptoKey>
  }

  if (typeof subtle.getPublicKey === 'function') {
    return subtle.getPublicKey(privateKey, [])
  }

  const jwk = await subtle.exportKey('jwk', privateKey)
  if (typeof jwk.x === 'string') {
    const subtle = ensureSubtleCrypto() as SubtleCrypto & {
      importKey: (
        format: string,
        keyData: JsonWebKey,
        algorithm: AlgorithmIdentifier,
        extractable: boolean,
        keyUsages: KeyUsage[],
      ) => Promise<CryptoKey>
    }

    return subtle.importKey(
      'jwk',
      {
        kty: 'OKP',
        crv: 'X25519',
        x: jwk.x,
        ext: true,
        key_ops: [],
      },
      X25519_ALGORITHM,
      true,
      [],
    )
  }

  throw new Error('Unable to derive a public key from the restored X25519 private key.')
}

export const importX25519PrivateKeyFlexible = async (
  privateKeyBase64: string,
  options?: { extractable?: boolean },
): Promise<CryptoKey> => {
  const privateKeyBytes = base64ToBytes(privateKeyBase64)
  const extractable = options?.extractable ?? false
  const subtle = ensureSubtleCrypto() as SubtleCrypto & {
    importKey: (
      format: string,
      keyData: BufferSource | JsonWebKey,
      algorithm: AlgorithmIdentifier,
      extractable: boolean,
      keyUsages: KeyUsage[],
    ) => Promise<CryptoKey>
  }
  const attempts = [
    () =>
      subtle.importKey(
        'pkcs8',
        toArrayBuffer(privateKeyBytes),
        X25519_ALGORITHM,
        extractable,
        ['deriveBits'],
      ),
    () =>
      subtle.importKey(
        'raw-private',
        toArrayBuffer(privateKeyBytes),
        X25519_ALGORITHM,
        extractable,
        ['deriveBits'],
      ),
  ]

  let lastError: unknown = null

  for (const attempt of attempts) {
    try {
      return await attempt()
    } catch (error) {
      lastError = error
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Unsupported X25519 private key format.')
}

export const deriveX25519PublicKeyBase64 = async (privateKeyBase64: string): Promise<string> => {
  const privateKey = await importX25519PrivateKeyFlexible(privateKeyBase64, { extractable: true })
  const publicKey = await derivePublicKeyFromPrivateKey(privateKey)
  return exportPublicKeyRawBase64(publicKey)
}

export const canImportX25519PrivateKey = async (privateKeyBase64: string): Promise<boolean> => {
  try {
    await importX25519PrivateKeyFlexible(privateKeyBase64)
    return true
  } catch {
    return false
  }
}

export const normalizePrivateKeyPlaintextToBase64 = async (privateKeyPlaintext: Uint8Array): Promise<string> => {
  const directBytesBase64 = bytesToBase64(privateKeyPlaintext)
  if (await canImportX25519PrivateKey(directBytesBase64)) {
    return directBytesBase64
  }

  const maybeBase64 = decoder.decode(privateKeyPlaintext).trim()
  if (maybeBase64 && (await canImportX25519PrivateKey(maybeBase64))) {
    return normalizeBase64(maybeBase64)
  }

  throw new Error('Unsupported decrypted private key format.')
}

export const rawX25519PrivateKeyToPkcs8Base64 = (rawPrivateKey: Uint8Array): string => {
  if (rawPrivateKey.byteLength !== 32) {
    throw new Error(`Expected 32-byte X25519 private key, got ${rawPrivateKey.byteLength} bytes.`)
  }

  const pkcs8Bytes = new Uint8Array(X25519_PKCS8_PREFIX.length + rawPrivateKey.length)
  pkcs8Bytes.set(X25519_PKCS8_PREFIX, 0)
  pkcs8Bytes.set(rawPrivateKey, X25519_PKCS8_PREFIX.length)
  return bytesToBase64(pkcs8Bytes)
}

export const generateX25519DeviceKeyMaterial = async (
  deviceId = generateStableWebDeviceId(),
): Promise<{ deviceId: string; publicKey: string; privateKey: string }> => {
  const subtle = ensureSubtleCrypto()

  console.debug('generateKey algorithm:', X25519_ALGORITHM)

  let keyPair: CryptoKeyPair

  try {
    keyPair = (await subtle.generateKey(
      X25519_ALGORITHM,
      true,
      ['deriveBits'],
    )) as CryptoKeyPair
  } catch (error) {
    if (isUnrecognizedAlgorithmError(error)) {
      throw createX25519UnsupportedError(error)
    }

    throw error
  }

  const publicKey = await exportPublicKeyRawBase64(keyPair.publicKey)
  const privateKey = bytesToBase64(new Uint8Array(await subtle.exportKey('pkcs8', keyPair.privateKey)))

  return {
    deviceId,
    publicKey,
    privateKey,
  }
}

const detectBrowserName = (userAgent: string): string => {
  if (userAgent.includes('Edg/')) return 'Edge'
  if (userAgent.includes('OPR/')) return 'Opera'
  if (userAgent.includes('Chrome/')) return 'Chrome'
  if (userAgent.includes('Firefox/')) return 'Firefox'
  if (userAgent.includes('Safari/')) return 'Safari'
  return 'Browser'
}

const detectPlatformName = (userAgent: string, platform: string): string => {
  const source = `${platform} ${userAgent}`.toLowerCase()

  if (source.includes('windows')) return 'Windows'
  if (source.includes('mac')) return 'macOS'
  if (source.includes('iphone') || source.includes('ipad') || source.includes('ios')) return 'iOS'
  if (source.includes('android')) return 'Android'
  if (source.includes('linux')) return 'Linux'
  return 'Web'
}

export const getDefaultWebDeviceName = (): string => {
  if (typeof navigator === 'undefined') {
    return 'Web Browser'
  }

  const browser = detectBrowserName(navigator.userAgent || '')
  const platform = detectPlatformName(navigator.userAgent || '', navigator.platform || '')
  return `${browser} on ${platform}`
}

export const textToBytes = (value: string): Uint8Array => encoder.encode(value)
export const bytesToUtf8 = (value: Uint8Array): string => decoder.decode(value)
export const asArrayBuffer = toArrayBuffer
