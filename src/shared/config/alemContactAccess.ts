/** Кто видит раздел AlemContact в навигации и маршрут /alem-contact */
const ALEM_CONTACT_ALLOWED_EMAILS = ['tamerlankartaev04@gmail.com'] as const

export function canAccessAlemContact(email: string | null | undefined): boolean {
  const n = (email ?? '').trim().toLowerCase()
  if (!n) return false
  return ALEM_CONTACT_ALLOWED_EMAILS.some((e) => e === n)
}
