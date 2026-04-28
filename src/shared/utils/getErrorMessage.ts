import { HttpError } from '../../infrastructure/http/HttpError'

export const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof HttpError && error.message.trim()) {
    return error.message
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message
  }

  if (typeof error === 'string' && error.trim()) {
    return error
  }

  return fallback
}
