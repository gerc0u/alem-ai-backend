import type { CalendarEvent, CreateCalendarEventPayload } from '../../../domain/entities/CalendarEvent'
import type { CalendarRepository } from '../../../domain/repositories/CalendarRepository'

export class CreateCalendarEventUseCase {
  private readonly calendarRepository: CalendarRepository

  constructor(calendarRepository: CalendarRepository) {
    this.calendarRepository = calendarRepository
  }

  async execute(payload: CreateCalendarEventPayload): Promise<CalendarEvent> {
    return this.calendarRepository.createEvent(payload)
  }
}
