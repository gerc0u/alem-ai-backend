export type CalendarRsvpStatus = 'accepted' | 'declined' | 'tentative' | 'needs_action'
export type CalendarRespondStatus = 'accepted' | 'declined'

export interface CalendarAttendeeUser {
  id: number
  email: string
  firstName: string
  lastName: string
  fullName: string
  avatarUrl: string
  availabilityStatus: string
  position: string
  username: string
}

export interface CalendarAttendee {
  userId: number
  status: CalendarRsvpStatus
  comment: string
  createdAt: string
  updatedAt: string
  eventId: string
  user: CalendarAttendeeUser | null
}

export interface CalendarEvent {
  id: string
  title: string
  description: string
  startTime: string
  endTime: string
  location: string
  isAllDay: boolean
  isOnline: boolean
  color: string
  attendeesCount: number
  attendees: CalendarAttendee[]
  isOrganizer: boolean
  reminderMinutes: number | null
  recurrenceRule: string
  recurrenceInterval: number | null
  recurrenceUntil: string
  createdAt: string
  updatedAt: string
  userId: number | null
  userName: string
}

export interface CreateCalendarEventPayload {
  title: string
  description?: string
  startTime: string
  endTime: string
  attendeeIds?: number[]
  isAllDay?: boolean
  isOnline?: boolean
  location?: string
  color?: string
  recurrenceRule?: string
  recurrenceInterval?: number
  recurrenceUntil?: string
  reminderMinutes?: number
}

export type UpdateCalendarEventPayload = CreateCalendarEventPayload

export interface BatchCalendarItem {
  mail: string
  meetingName: string
  meetingDescription: string
}

export interface BatchCreateCalendarEventsPayload {
  dateFrom: string
  dateTo: string
  items: BatchCalendarItem[]
}

export interface CalendarBatchConflict {
  mail: string
  reason: string
  eventId: string
}

export interface CalendarTodayTaskSummary {
  id: string
  title: string
  boardId: string
  columnId: string
  dueAt: string
  priority: string
  status: string
}

export interface CalendarSelectableUser {
  id: number
  fullName: string
  email: string
}

export interface CalendarTodaySummary {
  events: CalendarEvent[]
  eventsCount: number
  tasks: CalendarTodayTaskSummary[]
  tasksCount: number
}

export interface CalendarSearchParams {
  title: string
  fromIso: string
  toIso: string
  limit?: number
}

export interface CalendarBatchCreateResult {
  events: CalendarEvent[]
  conflicts: CalendarBatchConflict[]
}
