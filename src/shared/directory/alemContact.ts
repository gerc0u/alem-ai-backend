import raw from './alem-contacts.json'
import type { AlemContact, AlemContactDirectory } from '../../domain/entities/AlemContact'

export type {
  AlemContact,
  AlemContactDirectory,
  AlemContactDirectoryMeta,
  HrFilterField,
  HrUsersListParams,
} from '../../domain/entities/AlemContact'
export { HR_FILTER_FIELDS } from '../../domain/entities/AlemContact'

/** Статический снимок из `alem-contacts.json` (офлайн / CI); для актуальных данных используйте API `listHrUsers`. */
export const alemContactDirectory = raw as AlemContactDirectory

export function findAlemContactByUserId(id: number): AlemContact | undefined {
  return alemContactDirectory.contacts.find((c) => c.id === id)
}

export function findAlemContactByIin(iin: string): AlemContact | undefined {
  const n = iin.trim()
  if (!n) return undefined
  return alemContactDirectory.contacts.find((c) => c.iin === n)
}

/** Поиск по подстроке в списке контактов (ФИО, логин, email, должность, организация, подразделение, ИИН и т.д.). */
export function filterAlemContacts(contacts: readonly AlemContact[], query: string): AlemContact[] {
  const q = query.trim().toLowerCase()
  if (!q) return contacts.slice()
  return contacts.filter((c) => {
    const hay = [
      c.full_name,
      c.username,
      c.email,
      c.position,
      c.organization,
      c.department_unit,
      c.job_name,
      c.person_status,
      c.iin,
    ]
      .filter(Boolean)
      .join('\u0000')
      .toLowerCase()
    return hay.includes(q)
  })
}

export function searchAlemContacts(query: string): AlemContact[] {
  return filterAlemContacts(alemContactDirectory.contacts, query)
}

export function listAlemContactsByOrganization(organization: string): AlemContact[] {
  const o = organization.trim()
  if (!o) return []
  return alemContactDirectory.contacts.filter((c) => c.organization === o)
}
