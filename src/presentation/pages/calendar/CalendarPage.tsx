import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import AppSelect, { type AppSelectOption } from '../../../shared/ui/AppSelect'
import AppTimePicker from '../../../shared/ui/AppTimePicker'
import AppToast from '../../../shared/ui/AppToast'
import { getErrorMessage } from '../../../shared/utils/getErrorMessage'
import { createCalendarController } from '../../calendar/createCalendarController'
import CalendarModeSwitch from '../../components/calendar/CalendarModeSwitch'
import CalendarMonthGrid from '../../components/calendar/CalendarMonthGrid'
import CalendarSkeletons from '../../components/calendar/CalendarSkeletons'
import type { CalendarEventViewModel, CalendarMode, CalendarViewModel } from '../../view-models/CalendarViewModel'
import type {
  CalendarAvailabilityResponse,
  CalendarRespondStatus,
  CalendarSelectableUser,
  CalendarSuggestedSlot,
  CalendarTodaySummary,
  CreateCalendarEventPayload,
  UpdateCalendarEventPayload,
} from '../../../domain/entities/CalendarEvent'

const emptyCalendarViewModel: CalendarViewModel = {
  host: null,
  events: [],
}

const emptyEventForm: EventFormState = {
  title: '',
  description: '',
  startAt: '',
  endAt: '',
  isAllDay: false,
  isOnline: true,
  location: '',
  color: '#1E88E5',
  attendeeIds: [],
  reminderMinutes: '',
  recurrenceRule: '',
}


const HOUR_ROW_HEIGHT = 60
const HOURS = Array.from({ length: 24 }).map((_, index) => index)
const MINI_CALENDAR_MAX_DOTS = 3
const REMINDER_CUSTOM_VALUE = '__custom__'
const REMINDER_PRESET_OPTIONS: AppSelectOption[] = [
  { value: '', label: 'Без уведомления' },
  { value: '5', label: 'За 5 минут' },
  { value: '10', label: 'За 10 минут' },
  { value: '15', label: 'За 15 минут' },
  { value: '30', label: 'За 30 минут' },
  { value: '60', label: 'За 1 час' },
  { value: REMINDER_CUSTOM_VALUE, label: 'Свое значение' },
]

const RECURRENCE_OPTIONS: AppSelectOption[] = [
  { value: '', label: 'Не повторяется' },
  { value: 'DAILY', label: 'Каждый день' },
  { value: 'WEEKLY', label: 'Каждую неделю' },
  { value: 'MONTHLY', label: 'Каждый месяц' },
]






interface PositionedEvent {
  event: CalendarEventViewModel
  top: number
  height: number
  lane: number
  lanes: number
}

interface ActiveCalendarEdit {
  event: CalendarEventViewModel
  occurrenceKey: string
  mode: 'move' | 'resize-start' | 'resize-end'
  startClientY: number
  startClientX: number
  originalDayKey: string
  draftDayKey: string
  originalStartMinutes: number
  originalEndMinutes: number
  draftStartMinutes: number
  draftEndMinutes: number
  hasChanged: boolean
}

interface EventFormState {
  title: string
  description: string
  startAt: string
  endAt: string
  isAllDay: boolean
  isOnline: boolean
  location: string
  color: string
  attendeeIds: number[]
  reminderMinutes: string
  recurrenceRule: string
}

interface CalendarToastItem {
  id: number
  message: string
  variant: 'success' | 'error' | 'warning'
}

const getErrorStatus = (error: unknown): number | null => {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status?: unknown }).status
    return typeof status === 'number' ? status : null
  }

  return null
}

const isReminderPresetValue = (value: string): boolean =>
  value === '' || REMINDER_PRESET_OPTIONS.some((option) => option.value === value && option.value !== REMINDER_CUSTOM_VALUE)

const getReminderEditorValue = (value: string): string => (isReminderPresetValue(value) ? value : REMINDER_CUSTOM_VALUE)

const getMiniCalendarEventDots = (events: CalendarEventViewModel[]) =>
  events.slice(0, MINI_CALENDAR_MAX_DOTS).map((event, index) => ({
    key: `${event.id}-${index}`,
    color: event.color || '#1A73E8',
  }))

const buildQuickReminderOptions = (value: string): AppSelectOption[] => {
  const baseOptions = REMINDER_PRESET_OPTIONS.filter((option) => option.value !== REMINDER_CUSTOM_VALUE)
  if (!value || isReminderPresetValue(value)) {
    return baseOptions
  }

  return [
    baseOptions[0],
    { value, label: `За ${value} минут` },
    ...baseOptions.slice(1),
  ]
}

const toStartOfDay = (date: Date): Date => {
  const value = new Date(date)
  value.setHours(0, 0, 0, 0)
  return value
}

const toEndOfDay = (date: Date): Date => {
  const value = new Date(date)
  value.setHours(23, 59, 59, 999)
  return value
}

const addDays = (date: Date, days: number): Date => {
  const value = new Date(date)
  value.setDate(value.getDate() + days)
  return value
}

const toDayKey = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const parseDayKey = (dayKey: string): Date => {
  const [year, month, day] = dayKey.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

const getStartOfWeek = (date: Date): Date => {
  const normalized = toStartOfDay(date)
  const day = normalized.getDay()
  const mondayShift = day === 0 ? -6 : 1 - day
  return addDays(normalized, mondayShift)
}

const formatMonthTitle = (date: Date): string =>
  new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(date)

const formatDayTitle = (date: Date): string =>
  new Intl.DateTimeFormat('ru-RU', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)

const formatRangeLabel = (from: Date, to: Date): string => {
  const sameYear = from.getFullYear() === to.getFullYear()
  const fromFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: sameYear ? undefined : 'numeric',
  })
  const toFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  return `${fromFormatter.format(from)} — ${toFormatter.format(to)}`
}

const getRangeForMode = (mode: CalendarMode, anchorDate: Date): { from: Date; to: Date; periodLabel: string } => {
  if (mode === 'month') {
    const from = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
    const to = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0)
    return {
      from: toStartOfDay(from),
      to: toEndOfDay(to),
      periodLabel: formatMonthTitle(anchorDate),
    }
  }

  if (mode === 'week') {
    const from = getStartOfWeek(anchorDate)
    const to = addDays(from, 6)
    return {
      from: toStartOfDay(from),
      to: toEndOfDay(to),
      periodLabel: formatRangeLabel(from, to),
    }
  }

  return {
    from: toStartOfDay(anchorDate),
    to: toEndOfDay(anchorDate),
    periodLabel: formatDayTitle(anchorDate),
  }
}

const getMonthRange = (anchorDate: Date): { from: Date; to: Date } => {
  const from = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
  const to = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0)
  return {
    from: toStartOfDay(from),
    to: toEndOfDay(to),
  }
}

const buildMonthCells = (
  anchorDate: Date,
  selectedDayKey: string,
  eventsByDayKey: Record<string, CalendarEventViewModel[]>,
): Array<{
  dateKey: string
  dayNumber: number
  inCurrentMonth: boolean
  isToday: boolean
  isSelected: boolean
  events: CalendarEventViewModel[]
}> => {
  const monthStart = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
  const firstWeekday = (monthStart.getDay() + 6) % 7
  const gridStart = addDays(monthStart, -firstWeekday)
  const todayKey = toDayKey(new Date())

  return Array.from({ length: 42 }).map((_, index) => {
    const date = addDays(gridStart, index)
    const dateKey = toDayKey(date)

    return {
      dateKey,
      dayNumber: date.getDate(),
      inCurrentMonth: date.getMonth() === anchorDate.getMonth(),
      isToday: dateKey === todayKey,
      isSelected: dateKey === selectedDayKey,
      events: eventsByDayKey[dateKey] ?? [],
    }
  })
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

const toHourLabel = (hour: number): string => {
  const date = new Date(2025, 0, 1, hour, 0, 0)
  return new Intl.DateTimeFormat('ru-RU', { hour: 'numeric', minute: '2-digit' }).format(date)
}

const toTimeRangeLabel = (startIso: string, endIso: string, isAllDay: boolean): string => {
  if (isAllDay) return 'Весь день'
  const start = new Date(startIso)
  const end = new Date(endIso)
  return `${start.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} - ${end.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
}

const toOccurrenceKey = (event: CalendarEventViewModel): string => `${event.id}__${event.dayKey}__${event.startTime}`

const toLocalDateTimeInputValue = (iso: string): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.valueOf())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

const toAllDayEditorInputValue = (iso: string, edge: 'start' | 'end'): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.valueOf())) return ''

  if (edge === 'end') {
    date.setMilliseconds(date.getMilliseconds() - 1)
  }

  return `${toDayKey(date)}T00:00`
}

const fromLocalDateTimeInputValue = (value: string): string => {
  if (!value) return ''
  const parsed = new Date(value)
  return Number.isNaN(parsed.valueOf()) ? '' : parsed.toISOString()
}

const toAllDayRange = (startInputValue: string, endInputValue: string): { startIso: string; endIso: string } | null => {
  const startDatePart = startInputValue.slice(0, 10)
  const endDatePart = endInputValue.slice(0, 10) || startDatePart

  if (!startDatePart) return null

  const start = new Date(`${startDatePart}T00:00`)
  const endBase = new Date(`${endDatePart}T00:00`)

  if (Number.isNaN(start.valueOf()) || Number.isNaN(endBase.valueOf())) {
    return null
  }

  const end = new Date(endBase)
  end.setDate(end.getDate() + 1)

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  }
}

const normalizeFormForAllDay = (form: EventFormState): EventFormState => {
  const startDate = form.startAt.slice(0, 10) || toDayKey(new Date())
  const endDate = form.endAt.slice(0, 10) || startDate

  return {
    ...form,
    isAllDay: true,
    startAt: `${startDate}T00:00`,
    endAt: `${endDate}T00:00`,
  }
}

const getTimezoneOffsetMinutes = (): number => -new Date().getTimezoneOffset()

const layoutDayEvents = (events: CalendarEventViewModel[], dayKey: string, activeEdit?: ActiveCalendarEdit | null): PositionedEvent[] => {
  const dayStart = parseDayKey(dayKey).getTime()
  const dayEnd = dayStart + 24 * 60 * 60 * 1000

  const timed = events
    .filter((event) => !event.isAllDay)
    .map((event) => {
      const isEditing = activeEdit?.occurrenceKey === toOccurrenceKey(event)
      
      let startMinutes: number
      let endMinutes: number

      if (isEditing && activeEdit) {
        // If we're editing, the draft times are already day-relative (0-1440)
        // unless it's a multi-day event that was moved. 
        // But for now let's use draft times if day matches.
        if (activeEdit.draftDayKey === dayKey) {
          startMinutes = activeEdit.draftStartMinutes
          endMinutes = activeEdit.draftEndMinutes
        } else {
          // If moved to another day, don't render on this day
          return null
        }
      } else {
        const eventStart = new Date(event.startTime).getTime()
        const eventEnd = new Date(event.endTime).getTime()

        startMinutes = eventStart < dayStart ? 0 : (eventStart - dayStart) / (1000 * 60)
        endMinutes = eventEnd > dayEnd ? 24 * 60 : (eventEnd - dayStart) / (1000 * 60)
      }

      if (startMinutes >= endMinutes) return null

      return {
        event,
        start: Math.max(0, Math.min(startMinutes, 24 * 60 - 15)),
        end: Math.max(15, Math.min(endMinutes, 24 * 60)),
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.start - b.start)

  const laneEnds: number[] = []
  const placements: Array<{ lane: number; lanes: number; top: number; height: number; event: CalendarEventViewModel }> = []

  for (const item of timed) {
    let laneIndex = laneEnds.findIndex((laneEnd) => laneEnd <= item.start)
    if (laneIndex === -1) {
      laneIndex = laneEnds.length
      laneEnds.push(item.end)
    } else {
      laneEnds[laneIndex] = item.end
    }

    placements.push({
      lane: laneIndex,
      lanes: laneEnds.length,
      top: (item.start / 60) * HOUR_ROW_HEIGHT,
      height: Math.max(22, ((item.end - item.start) / 60) * HOUR_ROW_HEIGHT),
      event: item.event,
    })
  }

  return placements.map((placement) => ({
    event: placement.event,
    top: placement.top,
    height: placement.height,
    lane: placement.lane,
    lanes: placement.lanes,
  }))
}

export default function CalendarPage() {
  const location = useLocation()
  const processedEventIdRef = useRef<string | null>(null)
  const [viewModel, setViewModel] = useState<CalendarViewModel>(emptyCalendarViewModel)
  const [isLoading, setIsLoading] = useState(true)
  const [hostError, setHostError] = useState('')
  const [eventsError, setEventsError] = useState('')
  const [mode, setMode] = useState<CalendarMode>('week')
  const [anchorDate, setAnchorDate] = useState<Date>(new Date())
  const [selectedDayKey, setSelectedDayKey] = useState<string>(toDayKey(new Date()))
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false)

  const [selectedEventId, setSelectedEventId] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventViewModel | null>(null)
  const [selectedEventLoading, setSelectedEventLoading] = useState(false)
  const [eventPreview, setEventPreview] = useState<{ event: CalendarEventViewModel; x: number; y: number } | null>(null)
  const [isEventEditorOpen, setIsEventEditorOpen] = useState(false)
  const [eventEditorMode, setEventEditorMode] = useState<'create' | 'edit'>('create')
  const [eventForm, setEventForm] = useState<EventFormState>(emptyEventForm)
  const [searchTitle, setSearchTitle] = useState('')
  const [searchResults, setSearchResults] = useState<CalendarEventViewModel[]>([])
  const [searchFocusEvent, setSearchFocusEvent] = useState<CalendarEventViewModel | null>(null)
  const [searchLoading, setSearchLoading] = useState(false)
  const [calendarUsers, setCalendarUsers] = useState<CalendarSelectableUser[]>([])
  const [calendarUsersLoading, setCalendarUsersLoading] = useState(false)
  const [calendarGuestSearch, setCalendarGuestSearch] = useState('')
  const [calendarGuestSearchResults, setCalendarGuestSearchResults] = useState<CalendarSelectableUser[]>([])
  const [calendarSidebarSearchResults, setCalendarSidebarSearchResults] = useState<CalendarSelectableUser[]>([])
  const [upcomingEvents, setUpcomingEvents] = useState<CalendarEventViewModel[]>([])
  const [todaySummary, setTodaySummary] = useState<CalendarTodaySummary | null>(null)
  const [todayLoading, setTodayLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [availabilityResult, setAvailabilityResult] = useState<CalendarAvailabilityResponse | null>(null)
  const [toastQueue, setToastQueue] = useState<CalendarToastItem[]>([])
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({})
  const toastIdRef = useRef(0)
  const noResultsWarnedQueryRef = useRef('')

  const pushToast = useCallback((variant: 'success' | 'error' | 'warning', message: string) => {
    const nextId = toastIdRef.current + 1
    toastIdRef.current = nextId
    setToastQueue((prev) => [...prev, { id: nextId, message, variant }])
  }, [])

  useEffect(() => {
    if (!actionError) return
    pushToast('error', actionError)
    setActionError('')
  }, [actionError, pushToast])

  useEffect(() => {
    if (!actionSuccess) return
    pushToast('success', actionSuccess)
    setActionSuccess('')
  }, [actionSuccess, pushToast])

  const removeToast = useCallback((id: number) => {
    setToastQueue((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const [targetUserId, setTargetUserId] = useState<number | null>(null)
  const [userSearch, setUserSearch] = useState('')

  useEffect(() => {
    if (!targetUserId) return
    setEventPreview(null)
    setSelectedEvent(null)
    setSelectedEventId('')
  }, [targetUserId])

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return []
    return calendarSidebarSearchResults
  }, [calendarSidebarSearchResults, userSearch])

  const targetUser = useMemo(
    () => calendarUsers.find((u) => u.id === targetUserId) || null,
    [calendarUsers, targetUserId],
  )
  const isReadOnlyExternalCalendar = Boolean(targetUserId)

  const { calendarController } = useMemo(() => createCalendarController(), [])


  const range = useMemo(() => getRangeForMode(mode, anchorDate), [mode, anchorDate])
  const eventsLoadRange = useMemo(() => getMonthRange(anchorDate), [anchorDate])

  const loadCalendar = useCallback(
    async (options?: { force?: boolean; refresh?: boolean }) => {
      const force = options?.force ?? false
      const refresh = options?.refresh ?? false

      if (!refresh) {
        setIsLoading(true)
      }

      const result = await calendarController.loadPage({
        fromIso: eventsLoadRange.from.toISOString(),
        toIso: eventsLoadRange.to.toISOString(),
        force,
        userId: targetUserId ?? undefined,
      })


      setViewModel(result.viewModel)
      setHostError(result.hostError)
      setEventsError(result.eventsError)

      if (!refresh) {
        setIsLoading(false)
      }
    },
    [calendarController, eventsLoadRange.from, eventsLoadRange.to, targetUserId],
  )


  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadCalendar({ force: true })
    })

    return () => {
      window.cancelAnimationFrame(frame)
    }
  }, [loadCalendar])

  const resetEventFormForCreate = useCallback(() => {
    const selectedDate = parseDayKey(selectedDayKey)
    const start = new Date(selectedDate)
    start.setHours(9, 0, 0, 0)
    const end = new Date(selectedDate)
    end.setHours(10, 0, 0, 0)

    setEventForm({
      ...emptyEventForm,
      startAt: toLocalDateTimeInputValue(start.toISOString()),
      endAt: toLocalDateTimeInputValue(end.toISOString()),
    })
    setFieldErrors({})
    setAvailabilityResult(null)
  }, [selectedDayKey])

  const handleCloseEventEditor = useCallback(() => {
    setIsEventEditorOpen(false)
    setFieldErrors({})
    setAvailabilityResult(null)
  }, [])

  const fillEventFormFromEvent = useCallback((event: CalendarEventViewModel) => {
    setEventForm({
      title: event.title,
      description: event.description,
      startAt: event.isAllDay ? toAllDayEditorInputValue(event.startTime, 'start') : toLocalDateTimeInputValue(event.startTime),
      endAt: event.isAllDay ? toAllDayEditorInputValue(event.endTime, 'end') : toLocalDateTimeInputValue(event.endTime),
      isAllDay: event.isAllDay,
      isOnline: event.isOnline,
      location: event.location,
      color: event.color || '#1E88E5',
      attendeeIds: event.attendeeIds,
      reminderMinutes: event.reminderMinutes !== null ? String(event.reminderMinutes) : '',
      recurrenceRule: event.recurrenceRule || '',
    })

    setFieldErrors({})
    setAvailabilityResult(null)
  }, [])

  const mergeCalendarUsers = useCallback((users: CalendarSelectableUser[]) => {
    setCalendarUsers((prev) => {
      const next = new Map(prev.map((user) => [user.id, user]))
      users.forEach((user) => next.set(user.id, user))
      return Array.from(next.values())
    })
  }, [])

  const loadCalendarUsers = useCallback(async (query = '', target: 'sidebar' | 'guest' = 'sidebar') => {
    setCalendarUsersLoading(true)
    try {
      const users = await calendarController.loadUsers(query)
      mergeCalendarUsers(users)
      if (target === 'guest') {
        setCalendarGuestSearchResults(users)
      } else {
        setCalendarSidebarSearchResults(users)
      }
    } catch {
      if (target === 'guest') {
        setCalendarGuestSearchResults([])
      } else {
        setCalendarSidebarSearchResults([])
      }
    } finally {
      setCalendarUsersLoading(false)
    }
  }, [calendarController, mergeCalendarUsers])

  const [activeEdit, setActiveEdit] = useState<ActiveCalendarEdit | null>(null)
  const suppressNextPreviewRef = useRef(false)
  const calendarBodyGridRef = useRef<HTMLDivElement | null>(null)
  const weekTimeScrollContainerRef = useRef<HTMLDivElement | null>(null)
  const visibleDayKeysRef = useRef<string[]>([])
  const calendarTimeColumnWidthRef = useRef(64)
  const organizerWarningAtRef = useRef(0)
  const recurringWarningAtRef = useRef(0)

  const openCreateEventEditor = useCallback(() => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }

    setEventPreview(null)
    setSelectedEventId('')
    setSelectedEvent(null)
    resetEventFormForCreate()
    setEventEditorMode('create')
    setIsEventEditorOpen(true)
    setActionError('')
  }, [isReadOnlyExternalCalendar, resetEventFormForCreate])

  const openEditEventEditor = useCallback((eventToEdit?: CalendarEventViewModel | null) => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }

    const sourceEvent = eventToEdit ?? selectedEvent ?? eventPreview?.event ?? null
    if (!sourceEvent?.id) {
      setActionError('Не удалось определить событие для редактирования. Выберите событие заново.')
      return
    }

    setSelectedEventId(sourceEvent.id)
    setSelectedEvent(sourceEvent)
    fillEventFormFromEvent(sourceEvent)
    setEventEditorMode('edit')
    setIsEventEditorOpen(true)
    setEventPreview(null)
    setActionError('')
  }, [eventPreview, fillEventFormFromEvent, isReadOnlyExternalCalendar, selectedEvent])

  const persistEventTimeChange = useCallback(
    async (calendarEvent: CalendarEventViewModel, startMinutes: number, endMinutes: number, dayKey: string) => {
      const dayDate = parseDayKey(dayKey)
      const newStart = new Date(dayDate)
      newStart.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0)
      const newEnd = new Date(dayDate)
      newEnd.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0)

      await calendarController.updateEvent(calendarEvent.id, {
        title: calendarEvent.title,
        description: calendarEvent.description,
        startTime: newStart.toISOString(),
        endTime: newEnd.toISOString(),
        attendeeIds: calendarEvent.attendeeIds,
        isAllDay: calendarEvent.isAllDay,
        isOnline: calendarEvent.isOnline,
        location: calendarEvent.location,
        color: calendarEvent.color,
        reminderMinutes: calendarEvent.reminderMinutes !== null ? calendarEvent.reminderMinutes : undefined,
        recurrenceRule: calendarEvent.recurrenceRule,
        recurrenceInterval: calendarEvent.recurrenceInterval !== null ? calendarEvent.recurrenceInterval : undefined,
        recurrenceUntil: calendarEvent.recurrenceUntil,
      })
    },
    [calendarController],
  )

  const startPointerEdit = useCallback(
    (
      pointerEvent: React.PointerEvent,
      calendarEvent: CalendarEventViewModel,
      mode: ActiveCalendarEdit['mode'],
      clickedDayKey?: string,
    ) => {
      const targetDayKey = clickedDayKey || calendarEvent.dayKey
      const dayStart = parseDayKey(targetDayKey).getTime()
      const dayEnd = dayStart + 24 * 60 * 60 * 1000
      if (isReadOnlyExternalCalendar) {
        return
      }
      if (!calendarEvent.isOrganizer) {
        const now = Date.now()
        if (now - organizerWarningAtRef.current > 1200) {
          setActionError('Только организатор может редактировать эту встречу')
          organizerWarningAtRef.current = now
        }
        return
      }

      if (calendarEvent.isAllDay) {
        return
      }

      if (false && calendarEvent.recurrenceRule) {
        const now = Date.now()
        if (now - recurringWarningAtRef.current > 2500) {
          setActionError('Это повторяющаяся встреча: изменения времени применятся ко всей серии событий.')
          recurringWarningAtRef.current = now
        }
      }

      pointerEvent.preventDefault()
      pointerEvent.stopPropagation()

      const eventStart = new Date(calendarEvent.startTime).getTime()
      const eventEnd = new Date(calendarEvent.endTime).getTime()

      const originalStartMinutes = eventStart < dayStart ? 0 : (eventStart - dayStart) / (1000 * 60)
      const originalEndMinutes = eventEnd > dayEnd ? 24 * 60 : (eventEnd - dayStart) / (1000 * 60)

      setActiveEdit({
        event: calendarEvent,
        occurrenceKey: toOccurrenceKey(calendarEvent),
        mode,
        startClientY: pointerEvent.clientY,
        startClientX: pointerEvent.clientX,
        originalDayKey: targetDayKey,
        draftDayKey: targetDayKey,
        originalStartMinutes,
        originalEndMinutes,
        draftStartMinutes: originalStartMinutes,
        draftEndMinutes: originalEndMinutes,
        hasChanged: false,
      })

    },
    [isReadOnlyExternalCalendar],
  )

  useEffect(() => {
    if (!activeEdit) return

    const handleMove = (event: PointerEvent) => {
      event.preventDefault()
      setActiveEdit((prev) => {
        if (!prev) return prev
        const deltaPixels = event.clientY - prev.startClientY
        const rawDeltaMinutes = (deltaPixels / HOUR_ROW_HEIGHT) * 60
        const snappedDelta = Math.round(rawDeltaMinutes / 15) * 15

        const duration = prev.originalEndMinutes - prev.originalStartMinutes
        let nextStart = prev.originalStartMinutes
        let nextEnd = prev.originalEndMinutes
        let nextDayKey = prev.draftDayKey

        if (prev.mode === 'move') {
          nextStart = clamp(prev.originalStartMinutes + snappedDelta, 0, 24 * 60 - duration)
          nextEnd = nextStart + duration

          if (calendarBodyGridRef.current && visibleDayKeysRef.current.length > 1) {
            const rect = calendarBodyGridRef.current.getBoundingClientRect()
            const dayColWidth = calendarTimeColumnWidthRef.current
            const daysAreaLeft = rect.left + dayColWidth
            const daysAreaWidth = Math.max(1, rect.width - dayColWidth)
            const dayWidth = daysAreaWidth / visibleDayKeysRef.current.length
            const x = event.clientX - daysAreaLeft
            const rawIndex = Math.floor(x / dayWidth)
            const dayIndex = clamp(rawIndex, 0, visibleDayKeysRef.current.length - 1)
            nextDayKey = visibleDayKeysRef.current[dayIndex] ?? prev.draftDayKey
          }
        } else if (prev.mode === 'resize-start') {
          nextStart = clamp(prev.originalStartMinutes + snappedDelta, 0, prev.originalEndMinutes - 15)
          nextEnd = prev.originalEndMinutes
        } else {
          nextStart = prev.originalStartMinutes
          nextEnd = clamp(prev.originalEndMinutes + snappedDelta, prev.originalStartMinutes + 15, 24 * 60)
        }

        const nextState = {
          ...prev,
          draftDayKey: nextDayKey,
          draftStartMinutes: nextStart,
          draftEndMinutes: nextEnd,
          hasChanged:
            nextStart !== prev.originalStartMinutes ||
            nextEnd !== prev.originalEndMinutes ||
            nextDayKey !== prev.originalDayKey,
        }

        return nextState
      })
    }

    const handleUp = () => {
      const edit = activeEdit
      if (!edit?.hasChanged) {
        setActiveEdit(null)
        return
      }

      // Optimistic UI update: keep new slot immediately and avoid visual rollback before server refresh.
      const nextDayDate = parseDayKey(edit.draftDayKey)
      const nextStart = new Date(nextDayDate)
      nextStart.setHours(Math.floor(edit.draftStartMinutes / 60), edit.draftStartMinutes % 60, 0, 0)
      const nextEnd = new Date(nextDayDate)
      nextEnd.setHours(Math.floor(edit.draftEndMinutes / 60), edit.draftEndMinutes % 60, 0, 0)
      const nextStartIso = nextStart.toISOString()
      const nextEndIso = nextEnd.toISOString()

      setViewModel((prev) => ({
        ...prev,
        events: prev.events.map((event) =>
          toOccurrenceKey(event) === edit.occurrenceKey
            ? {
                ...event,
                dayKey: edit.draftDayKey,
                startTime: nextStartIso,
                endTime: nextEndIso,
                timeLabel: toTimeRangeLabel(nextStartIso, nextEndIso, event.isAllDay),
              }
            : event,
        ),
      }))

      setActiveEdit(null)
      suppressNextPreviewRef.current = true
      void (async () => {
        try {
          await persistEventTimeChange(edit.event, edit.draftStartMinutes, edit.draftEndMinutes, edit.draftDayKey)
          await loadCalendar({ refresh: true })
          setActionSuccess('Событие обновлено')
        } catch (error) {
          // Rollback optimistic update when backend rejects edit.
          setViewModel((prev) => ({
            ...prev,
            events: prev.events.map((event) =>
              toOccurrenceKey(event) === edit.occurrenceKey
                ? {
                    ...event,
                    dayKey: edit.event.dayKey,
                    startTime: edit.event.startTime,
                    endTime: edit.event.endTime,
                    timeLabel: edit.event.timeLabel,
                  }
                : event,
            ),
          }))
          setActionError(getErrorMessage(error, 'Не удалось изменить время события'))
        }
      })()
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
    }
  }, [activeEdit, loadCalendar, persistEventTimeChange])

  const handleDrop = useCallback(
    async (event: React.DragEvent, dayKey: string) => {
      event.preventDefault()
      const data = event.dataTransfer.getData('calendar-event')
      if (!data) return

      const calendarEvent: CalendarEventViewModel = JSON.parse(data)
      const rect = event.currentTarget.getBoundingClientRect()
      // Use clientY because offsetY might be relative to child elements
      const offsetY = event.clientY - rect.top

      // Calculate minutes from vertical offset
      const totalMinutes = (offsetY / HOUR_ROW_HEIGHT) * 60
      // Snap to 15 minute increments
      const snappedMinutes = Math.round(totalMinutes / 15) * 15

      const dayDate = parseDayKey(dayKey)
      const newStart = new Date(dayDate)
      newStart.setHours(Math.floor(snappedMinutes / 60), snappedMinutes % 60, 0, 0)

      const oldStart = new Date(calendarEvent.startTime)
      const oldEnd = new Date(calendarEvent.endTime)
      const durationMs = oldEnd.getTime() - oldStart.getTime()
      const newEnd = new Date(newStart.getTime() + durationMs)

      try {
        await calendarController.updateEvent(calendarEvent.id, {
          title: calendarEvent.title,
          description: calendarEvent.description,
          startTime: newStart.toISOString(),
          endTime: newEnd.toISOString(),
          attendeeIds: calendarEvent.attendeeIds,
          isAllDay: calendarEvent.isAllDay,
          isOnline: calendarEvent.isOnline,
          location: calendarEvent.location,
          color: calendarEvent.color,
          reminderMinutes: calendarEvent.reminderMinutes !== null ? calendarEvent.reminderMinutes : undefined,
          recurrenceRule: calendarEvent.recurrenceRule,
          recurrenceInterval: calendarEvent.recurrenceInterval !== null ? calendarEvent.recurrenceInterval : undefined,
          recurrenceUntil: calendarEvent.recurrenceUntil,
        })
        void loadCalendar({ refresh: true })
        setActionSuccess('Встреча перемещена')
      } catch (err) {


        setActionError(getErrorMessage(err, 'Не удалось переместить встречу'))
      }
    },
    [calendarController, loadCalendar],
  )

  const loadSecondaryData = useCallback(async () => {

    setTodayLoading(true)
    try {
      const [upcoming, today] = await Promise.all([
        calendarController.loadUpcomingEvents(5),
        calendarController.loadTodaySummary(getTimezoneOffsetMinutes()),
      ])
      setUpcomingEvents(upcoming.map((event) => calendarController.toEventViewModel(event, viewModel.host?.id)))
      setTodaySummary(today)
    } catch (error) {
      setActionError(getErrorMessage(error, 'Не удалось загрузить дополнительные данные календаря.'))
    } finally {
      setTodayLoading(false)
    }
  }, [calendarController])

  useEffect(() => {
    void loadSecondaryData()
  }, [loadSecondaryData])

  useEffect(() => {
    void loadCalendarUsers('', 'sidebar')
    void loadCalendarUsers('', 'guest')
  }, [loadCalendarUsers])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadCalendarUsers(userSearch.trim(), 'sidebar')
    }, 250)

    return () => window.clearTimeout(handle)
  }, [loadCalendarUsers, userSearch])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadCalendarUsers(calendarGuestSearch.trim(), 'guest')
    }, 250)

    return () => window.clearTimeout(handle)
  }, [calendarGuestSearch, loadCalendarUsers])

  useEffect(() => {
    if (!isEventEditorOpen) {
      return
    }

    const previousBodyOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleCloseEventEditor()
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousBodyOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [handleCloseEventEditor, isEventEditorOpen])

  const selectEvent = useCallback(async (eventId: string) => {
    setSelectedEventId(eventId)
    setSelectedEventLoading(true)
    setActionError('')
    try {
      const loaded =
        typeof targetUserId === 'number'
          ? await calendarController.getUserEvent(targetUserId, eventId)
          : await calendarController.getEvent(eventId)
      const view = calendarController.toEventViewModel(loaded, viewModel.host?.id)
      setSelectedEvent(view)
      fillEventFormFromEvent(view)
    } catch (error) {
      setActionError(getErrorMessage(error, 'Не удалось загрузить детали события.'))
    } finally {
      setSelectedEventLoading(false)
    }
  }, [calendarController, fillEventFormFromEvent, targetUserId])

  const openEventPreview = useCallback((event: CalendarEventViewModel, clientX?: number, clientY?: number) => {
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const cardWidth = 360
    const cardHeight = 240
    const baseX = typeof clientX === 'number' ? clientX : viewportWidth / 2
    const baseY = typeof clientY === 'number' ? clientY : viewportHeight / 2
    const x = Math.max(16, Math.min(baseX, viewportWidth - cardWidth - 16))
    const y = Math.max(16, Math.min(baseY, viewportHeight - cardHeight - 16))

    setEventPreview({ event, x, y })
    if (selectedEventId !== event.id) {
      void selectEvent(event.id)
    }
  }, [selectEvent, selectedEventId])

  useEffect(() => {
    if (!searchFocusEvent || !searchTitle.trim()) return

    const eventDate = parseDayKey(searchFocusEvent.dayKey)
    if (selectedDayKey !== searchFocusEvent.dayKey) {
      setSelectedDayKey(searchFocusEvent.dayKey)
    }
    if (toDayKey(anchorDate) !== searchFocusEvent.dayKey) {
      setAnchorDate(eventDate)
    }
    openEventPreview(searchFocusEvent)
    setSearchFocusEvent(null)
  }, [anchorDate, openEventPreview, searchFocusEvent, searchTitle, selectedDayKey])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const eventId = params.get('event') || params.get('eventId')
    if (!eventId) {
      processedEventIdRef.current = null
      return
    }

    if (!viewModel.events.length) return
    if (processedEventIdRef.current === eventId) return
    processedEventIdRef.current = eventId

    const match = viewModel.events.find((e) => e.id === eventId)
    if (match) {
      const eventDate = parseDayKey(match.dayKey)
      setSelectedDayKey(match.dayKey)
      setAnchorDate(eventDate)
      openEventPreview(match)

      const cleanParams = new URLSearchParams(location.search)
      cleanParams.delete('event')
      cleanParams.delete('eventId')
      const searchStr = cleanParams.toString()
      window.history.replaceState(null, '', `${location.pathname}${searchStr ? '?' + searchStr : ''}`)
    } else {
      let isCancelled = false
      void calendarController
        .getEvent(eventId)
        .then((loaded) => {
          if (isCancelled) return
          const view = calendarController.toEventViewModel(loaded, viewModel.host?.id)
          const eventDate = parseDayKey(view.dayKey)
          setSelectedDayKey(view.dayKey)
          setAnchorDate(eventDate)
          openEventPreview(view)

          const cleanParams = new URLSearchParams(location.search)
          cleanParams.delete('event')
          cleanParams.delete('eventId')
          const searchStr = cleanParams.toString()
          window.history.replaceState(null, '', `${location.pathname}${searchStr ? '?' + searchStr : ''}`)
        })
        .catch((err) => {
          console.error('Failed to pre-select event from URL query parameter', err)
        })
      return () => {
        isCancelled = true
      }
    }
  }, [location.search, viewModel.events, viewModel.host?.id, calendarController, openEventPreview])

  const toEventPayload = useCallback((): CreateCalendarEventPayload | UpdateCalendarEventPayload | null => {
    const allDayRange = eventForm.isAllDay ? toAllDayRange(eventForm.startAt, eventForm.endAt) : null
    const startIso = allDayRange?.startIso ?? fromLocalDateTimeInputValue(eventForm.startAt)
    const endIso = allDayRange?.endIso ?? fromLocalDateTimeInputValue(eventForm.endAt)

    const newErrors: Record<string, boolean> = {}
    if (!eventForm.title.trim()) newErrors.title = true
    if (!eventForm.startAt) newErrors.startAt = true
    if (!eventForm.endAt) newErrors.endAt = true

    setFieldErrors(newErrors)

    if (Object.keys(newErrors).length > 0) {
      setActionError('Заполните обязательные поля.')
      return null
    }

    if (new Date(endIso).valueOf() <= new Date(startIso).valueOf()) {
      setActionError('Дата завершения должна быть позже даты начала.')
      setFieldErrors({ endAt: true })
      return null
    }

    if (eventForm.reminderMinutes) {
      const reminderMinutes = Number(eventForm.reminderMinutes)
      if (!Number.isFinite(reminderMinutes) || reminderMinutes < 0) {
        setActionError('Укажите корректное время уведомления в минутах.')
        return null
      }
    }

    return {
      title: eventForm.title.trim(),
      description: eventForm.description.trim(),
      startTime: startIso,
      endTime: endIso,
      attendeeIds: eventForm.attendeeIds,
      isAllDay: eventForm.isAllDay,
      isOnline: eventForm.isOnline,
      location: eventForm.location.trim(),
      color: eventForm.color || '#1E88E5',
      reminderMinutes: eventForm.reminderMinutes ? Number(eventForm.reminderMinutes) : undefined,
      recurrenceRule: eventForm.recurrenceRule || undefined,
    }

  }, [eventForm])

  const findConflictingEvent = useCallback((
    _payload: CreateCalendarEventPayload | UpdateCalendarEventPayload,
    _options?: { excludeEventId?: string },
  ): CalendarEventViewModel | null => {
    // Overlapping events are allowed, so local availability check is bypassed
    return null
  }, [])



  const filteredEvents = useMemo(() => {
    if (!searchTitle.trim()) {
      return viewModel.events
    }
    return searchResults
  }, [searchResults, searchTitle, viewModel.events])


  const normalizedSelectedDayKey = useMemo(() => {
    const currentSelected = parseDayKey(selectedDayKey)
    if (currentSelected < range.from || currentSelected > range.to) {
      return toDayKey(range.from)
    }

    return selectedDayKey
  }, [range.from, range.to, selectedDayKey])

  const eventsByDayKey = useMemo(() => {
    return filteredEvents.reduce<Record<string, CalendarEventViewModel[]>>((acc, event) => {
      const start = new Date(event.startTime)
      const end = new Date(event.endTime)
      
      let current = toStartOfDay(start)
      const last = toStartOfDay(end)
      
      // Ensure we at least add it to the primary dayKey if dates are weird
      if (current > last) {
        const bucket = acc[event.dayKey] ?? []
        bucket.push(event)
        acc[event.dayKey] = bucket
        return acc
      }

      while (current <= last) {
        const key = toDayKey(current)
        const bucket = acc[key] ?? []
        bucket.push(event)
        acc[key] = bucket
        current = addDays(current, 1)
      }
      return acc
    }, {})
  }, [filteredEvents])

  const monthCells = useMemo(
    () => buildMonthCells(anchorDate, normalizedSelectedDayKey, eventsByDayKey),
    [anchorDate, normalizedSelectedDayKey, eventsByDayKey],
  )

  const miniCalendarCells = useMemo(
    () => buildMonthCells(anchorDate, normalizedSelectedDayKey, eventsByDayKey),
    [anchorDate, normalizedSelectedDayKey, eventsByDayKey],
  )

  const visibleDayKeys = useMemo(() => {
    if (mode === 'day') {
      return [normalizedSelectedDayKey]
    }

    if (mode === 'week') {
      const start = getStartOfWeek(anchorDate)
      return Array.from({ length: 7 }).map((_, index) => toDayKey(addDays(start, index)))
    }

    return []
  }, [anchorDate, mode, normalizedSelectedDayKey])

  const positionedByDay = useMemo(() => {
    const map: Record<string, PositionedEvent[]> = {}
    for (const dayKey of visibleDayKeys) {
      map[dayKey] = layoutDayEvents(eventsByDayKey[dayKey] ?? [], dayKey, activeEdit)
    }
    return map
  }, [activeEdit, eventsByDayKey, visibleDayKeys])

  const allDayEventsByDay = useMemo(() => {
    const map: Record<string, CalendarEventViewModel[]> = {}
    for (const dayKey of visibleDayKeys) {
      map[dayKey] = (eventsByDayKey[dayKey] ?? []).filter((event) => event.isAllDay)
    }
    return map
  }, [eventsByDayKey, visibleDayKeys])

  const selectedDayEvents = useMemo(() => {
    return eventsByDayKey[normalizedSelectedDayKey] ?? []
  }, [eventsByDayKey, normalizedSelectedDayKey])

  const handleToday = () => {
    const now = new Date()
    setAnchorDate(now)
    setSelectedDayKey(toDayKey(now))
  }

  const handlePrev = () => {
    if (mode === 'month') {
      setAnchorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
      return
    }

    if (mode === 'week') {
      setAnchorDate((prev) => addDays(prev, -7))
      return
    }

    setAnchorDate((prev) => addDays(prev, -1))
  }

  const handleNext = () => {
    if (mode === 'month') {
      setAnchorDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
      return
    }

    if (mode === 'week') {
      setAnchorDate((prev) => addDays(prev, 7))
      return
    }

    setAnchorDate((prev) => addDays(prev, 1))
  }

  const handleCreateEvent = async (force = false) => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }
    setActionLoading(true)
    const payload = toEventPayload()
    if (!payload) {
      setActionLoading(false)
      return
    }

    const conflictingEvent = findConflictingEvent(payload)
    if (conflictingEvent) {
      setActionError(`Это время уже занято: «${conflictingEvent.title}» (${conflictingEvent.timeLabel}).`)
      setActionLoading(false)
      return
    }

    setActionError('')
    try {
      if (!force) {
        const availability = await calendarController.checkAvailability({
          startTime: payload.startTime,
          endTime: payload.endTime,
          attendeeIds: payload.attendeeIds ?? [],
        })
        setAvailabilityResult(availability)
        if (!availability.isAvailable) {
          setActionError('У части участников есть конфликт по времени. Проверьте предложенные слоты или создайте событие принудительно.')
          return
        }
      } else {
        setAvailabilityResult(null)
      }

      await calendarController.createEvent(payload, { force })
      setActionSuccess('Событие создано.')
      setIsEventEditorOpen(false)
      await Promise.all([loadCalendar({ force: true }), loadSecondaryData()])
    } catch (error) {
      if (getErrorStatus(error) === 409) {
        try {
          const availability = await calendarController.checkAvailability({
            startTime: payload.startTime,
            endTime: payload.endTime,
            attendeeIds: payload.attendeeIds ?? [],
          })
          setAvailabilityResult(availability)
        } catch {
        }
        await Promise.all([loadCalendar({ force: true }), loadSecondaryData()])
        setActionError('У части участников есть конфликт по времени. Выберите другой интервал или создайте событие принудительно.')
      } else {
        setActionError(getErrorMessage(error, 'Не удалось создать событие.'))
      }
    } finally {
      setActionLoading(false)
    }
  }

  const handleUpdateEvent = async () => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }
    if (!selectedEventId) {
      setActionError('Не удалось определить событие для сохранения. Откройте его заново и повторите попытку.')
      return
    }
    setActionLoading(true)
    const payload = toEventPayload()
    if (!payload) {
      setActionLoading(false)
      return
    }

    const conflictingEvent = findConflictingEvent(payload, { excludeEventId: selectedEventId })
    if (conflictingEvent) {
      setActionError(`Это время уже занято: «${conflictingEvent.title}» (${conflictingEvent.timeLabel}).`)
      setActionLoading(false)
      return
    }

    setActionError('')
    try {
      await calendarController.updateEvent(selectedEventId, payload)
      setActionSuccess('Событие обновлено.')
      setIsEventEditorOpen(false)
      await Promise.all([loadCalendar({ force: true }), loadSecondaryData(), selectEvent(selectedEventId)])
    } catch (error) {
      if (getErrorStatus(error) === 409) {
        await Promise.all([loadCalendar({ force: true }), loadSecondaryData(), selectEvent(selectedEventId)])
        setActionError('Это время уже занято другим событием. Выберите другой интервал.')
      } else {
        setActionError(getErrorMessage(error, 'Не удалось обновить событие.'))
      }
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteEvent = async () => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }
    if (!selectedEventId) {
      setActionError('Не удалось определить событие для удаления. Откройте его заново и повторите попытку.')
      return
    }
    setActionLoading(true)
    setActionError('')
    try {
      await calendarController.deleteEvent(selectedEventId)
      setActionSuccess('Событие удалено.')
      setSelectedEventId('')
      setSelectedEvent(null)
      setEventPreview(null)
      setIsEventEditorOpen(false)
      await Promise.all([loadCalendar({ force: true }), loadSecondaryData()])
    } catch (error) {
      setActionError(getErrorMessage(error, 'Не удалось удалить событие.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleRsvp = async (status: CalendarRespondStatus) => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }
    if (!selectedEventId) {
      setActionError('Не удалось определить событие для ответа на приглашение. Откройте его заново и повторите попытку.')
      return
    }
    setActionLoading(true)
    setActionError('')
    try {
      await calendarController.respondInvite(selectedEventId, status)
      setActionSuccess('Ответ на приглашение отправлен.')
      await Promise.all([loadCalendar({ force: true }), selectEvent(selectedEventId)])
    } catch (error) {
      setActionError(getErrorMessage(error, 'Не удалось отправить ответ на приглашение.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleSetReminder = async (reminderValue = eventForm.reminderMinutes) => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }
    if (!selectedEventId) {
      setActionError('Не удалось определить событие для напоминания. Откройте его заново и повторите попытку.')
      return
    }
    const minutesBefore = Number(reminderValue)
    if (!Number.isFinite(minutesBefore) || minutesBefore < 0) {
      setActionError('Введите корректное число минут для напоминания.')
      return
    }

    setActionLoading(true)
    setActionError('')
    try {
      await calendarController.setReminder(selectedEventId, minutesBefore)
      setActionSuccess('Напоминание установлено.')
      await selectEvent(selectedEventId)
    } catch (error) {
      setActionError(getErrorMessage(error, 'Не удалось установить напоминание.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteReminder = async () => {
    if (isReadOnlyExternalCalendar) {
      setActionError('Можно только просматривать календарь другого пользователя.')
      return
    }
    if (!selectedEventId) {
      setActionError('Не удалось определить событие для удаления напоминания. Откройте его заново и повторите попытку.')
      return
    }
    setActionLoading(true)
    setActionError('')
    try {
      await calendarController.deleteReminder(selectedEventId)
      setActionSuccess('Напоминание удалено.')
      await selectEvent(selectedEventId)
    } catch (error) {
      setActionError(getErrorMessage(error, 'Не удалось удалить напоминание.'))
    } finally {
      setActionLoading(false)
    }
  }

  const performSearch = useCallback((rawQuery: string) => {
    const query = rawQuery.trim().toLowerCase()
    if (!query) {
      setSearchResults([])
      setSearchFocusEvent(null)
      setSearchLoading(false)
      return
    }
    setSearchLoading(true)

    const mapped = viewModel.events.filter(
      (event) =>
        (event.title || '').toLowerCase().includes(query) ||
        (event.description || '').toLowerCase().includes(query) ||
        (event.location || '').toLowerCase().includes(query),
    )

    setSearchResults(mapped)
    if (mapped.length === 0 && noResultsWarnedQueryRef.current !== rawQuery) {
      pushToast('warning', 'Ничего не найдено')
      noResultsWarnedQueryRef.current = rawQuery
      setSearchFocusEvent(null)
    }
    if (mapped.length > 0) {
      noResultsWarnedQueryRef.current = ''
      const first = mapped[0]
      if (selectedEventId !== first.id || selectedDayKey !== first.dayKey) {
        setSearchFocusEvent(first)
      }
    }
    setSearchLoading(false)
  }, [viewModel.events, pushToast, selectedDayKey, selectedEventId])

  useEffect(() => {
    const query = searchTitle.trim()
    if (!query) {
      setSearchResults([])
      setSearchFocusEvent(null)
      setSearchLoading(false)
      noResultsWarnedQueryRef.current = ''
      return
    }

    const timeout = window.setTimeout(() => {
      performSearch(query)
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [performSearch, searchTitle, viewModel.events])

  const reminderEditorValue = useMemo(() => getReminderEditorValue(eventForm.reminderMinutes), [eventForm.reminderMinutes])
  const quickReminderOptions = useMemo(() => buildQuickReminderOptions(eventForm.reminderMinutes), [eventForm.reminderMinutes])

  const hasFullError = !filteredEvents.length && eventsError

  useEffect(() => {
    if (isLoading || hasFullError) {
      return
    }
    if (mode !== 'week' && mode !== 'day') {
      return
    }

    const scrollEl = weekTimeScrollContainerRef.current
    if (!scrollEl) {
      return
    }

    const apply = () => {
      const todayKey = toDayKey(new Date())
      const includesToday = visibleDayKeys.includes(todayKey)
      const now = new Date()
      const nowMinutes = now.getHours() * 60 + now.getMinutes()

      let anchorMinutes: number
      if (includesToday) {
        anchorMinutes = Math.max(7 * 60, nowMinutes - 60)
      } else {
        anchorMinutes = 9 * 60
      }

      const targetTop = (anchorMinutes / 60) * HOUR_ROW_HEIGHT
      const stickyHeader = scrollEl.querySelector('.sticky')
      const headerH =
        stickyHeader instanceof HTMLElement ? stickyHeader.offsetHeight : 72
      const visibleBelowHeader = Math.max(120, scrollEl.clientHeight - headerH)
      let scrollTop = targetTop - headerH - visibleBelowHeader * 0.12
      const maxScroll = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight)
      scrollTop = Math.max(0, Math.min(scrollTop, maxScroll))
      scrollEl.scrollTop = scrollTop
    }

    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(apply)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [anchorDate, hasFullError, isLoading, mode, targetUserId, visibleDayKeys])

  const rightSidebarContent = (
    <div className="space-y-3">
      <section className="rounded-xl border border-[#E5ECF7] bg-[#FAFCFF] p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#263C5A]">Событие</h3>
          {selectedEventLoading ? <span className="text-[11px] text-[#7B8EA9]">Загрузка...</span> : null}
        </div>
        {selectedEvent ? (
          <div className="space-y-2">
            <div className="rounded-lg border border-[#E5ECF7] bg-white p-2">
              <p className="truncate text-sm font-semibold text-[#243D5C]">{selectedEvent.title}</p>
              <p className="mt-1 text-xs text-[#6F84A3]">{selectedEvent.timeLabel}</p>
              <p className="mt-1 text-xs text-[#6F84A3]">{selectedEvent.location || (selectedEvent.isOnline ? 'Онлайн' : 'Оффлайн')}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  openEditEventEditor()
                }}
                disabled={isReadOnlyExternalCalendar}
                className="h-8 rounded-lg border border-[#D5E2F4] bg-white text-xs font-semibold text-[#2D4A6E] hover:bg-[#F4F8FF]"
              >
                Редакт.
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleDeleteEvent()
                }}
                disabled={isReadOnlyExternalCalendar}
                className="h-8 rounded-lg border border-[#F0CFCF] bg-[#FFF6F6] text-xs font-semibold text-[#C53030] hover:bg-[#FFEDED]"
              >
                Удалить
              </button>
            </div>
            {!selectedEvent.isOrganizer ? (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { void handleRsvp('accepted') }} className="h-8 rounded-lg border border-[#CFEBDD] bg-[#EAF9F1] text-[11px] font-semibold text-[#1B7A43]">Принять</button>
                <button type="button" onClick={() => { void handleRsvp('declined') }} className="h-8 rounded-lg border border-[#F0CFCF] bg-[#FFF0F0] text-[11px] font-semibold text-[#B63B3B]">Отклонить</button>
              </div>
            ) : null}
            <div className="space-y-2">
              <AppSelect
                value={eventForm.reminderMinutes}
                options={quickReminderOptions}
                onChange={(value) => {
                  setEventForm((prev) => ({ ...prev, reminderMinutes: value }))
                  if (value) {
                    void handleSetReminder(value)
                    return
                  }
                  void handleDeleteReminder()
                }}
                placeholder="Напоминание"
                ariaLabel="Выбор напоминания"
                buttonClassName="h-8 rounded-lg border border-[#D7E2F3] bg-white px-2 text-xs"
                menuClassName="z-[430]"
              />
              <p className="text-[11px] text-[#7E93B1]">Напоминание меняется сразу после выбора.</p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#7E93B1]">Выберите событие в сетке или в поиске.</p>
        )}
      </section>

      <section className="rounded-xl border border-[#E5ECF7] bg-[#FAFCFF] p-3">
        <h3 className="mb-2 text-sm font-semibold text-[#263C5A]">События на выбранный день</h3>
        <div className="space-y-2">
          {selectedDayEvents.length ? (
            selectedDayEvents.slice(0, 5).map((event) => (
              <article
                key={`side-${event.id}`}
                onClick={() => {
                  openEventPreview(event)
                }}
                className="cursor-pointer rounded-xl border border-[#E5ECF7] bg-white p-2.5 transition hover:border-[#C8DCF8] hover:bg-[#F4F9FF]"
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: event.color || '#1A73E8' }} />
                  <p className="truncate text-sm font-semibold text-[#233B5A]">{event.title}</p>
                </div>
                <p className="text-xs text-[#6F84A3]">{event.timeLabel}</p>
              </article>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-[#D5E0F0] bg-[#F9FBFF] px-3 py-4 text-center text-xs text-[#7E93B1]">
              Событий нет
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-[#E5ECF7] bg-[#FAFCFF] p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#263C5A]">Ближайшие события</h3>
          <button type="button" onClick={() => { void loadSecondaryData() }} className="text-[11px] font-semibold text-[#1A73E8]">Обновить</button>
        </div>
        <div className="space-y-1.5">
          {upcomingEvents.slice(0, 4).map((event) => (
            <button
              key={`upcoming-${event.id}`}
              type="button"
              onClick={() => {
                openEventPreview(event)
              }}
              className="flex w-full items-center justify-between rounded-lg border border-[#E5ECF7] bg-white px-2 py-1.5 text-left hover:bg-[#F4F8FF]"
            >
              <span className="truncate text-xs text-[#284260]">{event.title}</span>
              <span className="ml-2 text-[11px] text-[#7A8EAE]">{event.timeLabel}</span>
            </button>
          ))}
          {!upcomingEvents.length ? <p className="text-xs text-[#7E93B1]">Нет ближайших событий</p> : null}
        </div>
      </section>

      <section className="rounded-xl border border-[#E5ECF7] bg-[#FAFCFF] p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#263C5A]">Сводка за сегодня</h3>
          {todayLoading ? <span className="text-[11px] text-[#7B8EA9]">...</span> : null}
        </div>
        <p className="text-xs text-[#6E83A2]">События: {todaySummary?.eventsCount ?? 0} · Задачи: {todaySummary?.tasksCount ?? 0}</p>
        {todaySummary?.tasks.slice(0, 3).map((task) => (
          <div key={`task-${task.id}`} className="mt-1 rounded-lg border border-[#E5ECF7] bg-white px-2 py-1.5 text-xs text-[#2B4464]">
            {task.title || 'Без названия'}
          </div>
        ))}
      </section>
    </div>
  )

  const organizerUserId = eventEditorMode === 'edit' ? selectedEvent?.organizerUserId ?? null : null

  const guestSelectOptions = useMemo(
    () => {
      const sourceUsers = calendarGuestSearchResults.length || calendarGuestSearch.trim()
        ? calendarGuestSearchResults
        : calendarUsers
      const baseOptions = sourceUsers.map((user) => ({
        value: String(user.id),
        label: user.fullName || user.email || `User ${user.id}`,
        disabled: organizerUserId !== null && user.id === organizerUserId,
      }))

      if (selectedEvent) {
        selectedEvent.attendees.forEach((attendee) => {
          if (!baseOptions.some((opt) => Number(opt.value) === Number(attendee.id))) {
            baseOptions.push({
              value: String(attendee.id),
              label: attendee.fullName,
              disabled: organizerUserId !== null && Number(attendee.id) === Number(organizerUserId),
            })
          }
        })
      }

      return baseOptions
    },
    [calendarGuestSearch, calendarGuestSearchResults, calendarUsers, organizerUserId, selectedEvent],
  )

  const selectedGuestUsers = useMemo(() => {
    return eventForm.attendeeIds
      .map((id) => {
        const fromBase = calendarUsers.find((u) => Number(u.id) === Number(id))
        if (fromBase) return fromBase

        const fromEvent = selectedEvent?.attendees.find((a) => Number(a.id) === Number(id))
        if (fromEvent) return { id: fromEvent.id, fullName: fromEvent.fullName, email: fromEvent.email }

        return { id: Number(id), fullName: `User ${id}`, email: '' }
      })
  }, [calendarUsers, eventForm.attendeeIds, selectedEvent, organizerUserId])
  const estimatedMeetingProvider = useMemo(() => {
    if (!eventForm.isOnline) return 'none'
    return eventForm.attendeeIds.length + 1 <= 5 ? 'livekit' : 'cisco'
  }, [eventForm.attendeeIds.length, eventForm.isOnline])

  const applySuggestedSlot = useCallback((slot: CalendarSuggestedSlot) => {
    if (!slot.startTime || !slot.endTime) return
    setEventForm((prev) => ({
      ...prev,
      startAt: toLocalDateTimeInputValue(slot.startTime),
      endAt: toLocalDateTimeInputValue(slot.endTime),
    }))
    setAvailabilityResult(null)
  }, [])
  useEffect(() => {
    if (!availabilityResult) return
    setAvailabilityResult(null)
  }, [
    eventForm.attendeeIds,
    eventForm.startAt,
    eventForm.endAt,
    eventForm.isAllDay,
    eventForm.isOnline,
  ])
  const isEditingEvent = eventEditorMode === 'edit' && Boolean(selectedEventId)
  const isEditingOrganizerEvent = isEditingEvent && Boolean(selectedEvent?.isOrganizer)
  const isEditingInviteEvent = isEditingEvent && selectedEvent?.isOrganizer === false
  const showDesktopRightSidebar = false
  const calendarTimeColumnWidth = isMobile ? (mode === 'day' ? 52 : 44) : 60
  const calendarGridTemplateColumns = `${calendarTimeColumnWidth}px repeat(${visibleDayKeys.length}, minmax(0, 1fr))`
  visibleDayKeysRef.current = visibleDayKeys
  calendarTimeColumnWidthRef.current = calendarTimeColumnWidth

  return (
    <main className="min-h-0 flex-1 overflow-hidden bg-white">
      <div className="flex h-full min-h-0 flex-col">
        <header className="z-20 bg-white px-3 py-2.5 md:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D7E2F2] bg-white text-[#4D6486] lg:hidden"
              aria-label="Открыть боковую панель"
            >
              <MaterialSymbol name="menu" size={18} color="currentColor" />
            </button>

            <h1 className="mr-2 text-xl font-semibold text-[#20324A] md:text-2xl">
              {targetUser ? `Календарь: ${targetUser.fullName}` : 'Календарь'}
            </h1>


            <button
              type="button"
              onClick={handleToday}
              className="inline-flex h-10 items-center rounded-full border border-[#D2DCEC] bg-white px-4 text-sm font-medium text-[#29405F] transition hover:bg-[#F6F9FF]"
            >
              Сегодня
            </button>

            <div className="inline-flex items-center gap-1 rounded-full border border-[#D2DCEC] bg-white p-1">
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5A6F8D] transition hover:bg-[#F2F6FD]"
                aria-label="Предыдущий период"
              >
                <MaterialSymbol name="chevron_left" size={18} color="currentColor" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5A6F8D] transition hover:bg-[#F2F6FD]"
                aria-label="Следующий период"
              >
                <MaterialSymbol name="chevron_right" size={18} color="currentColor" />
              </button>
            </div>

            <p className="min-w-[170px] text-sm font-semibold text-[#213A5B] md:text-lg">{range.periodLabel}</p>

            <label className="relative w-full max-w-[320px]">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8CA0BE]">
                <MaterialSymbol name="search" size={16} color="currentColor" />
              </span>
              <input
                value={searchTitle}
                onChange={(event) => setSearchTitle(event.target.value)}
                placeholder="Поиск событий..."
                className="h-10 w-full rounded-full border border-[#D2DCEC] bg-white pl-9 pr-9 text-sm text-[#29405F] outline-none transition focus:border-[#1A73E8] focus:ring-2 focus:ring-[#D9E8FF]"
              />
              {searchLoading ? (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0BE]">
                  <MaterialSymbol name="progress_activity" size={16} color="currentColor" style={{ animation: 'spin 0.9s linear infinite' }} />
                </span>
              ) : null}
              {!searchLoading && searchTitle.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchTitle('')}
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#8CA0BE] transition hover:bg-[#EEF4FF] hover:text-[#4A6282]"
                  aria-label="Очистить поиск"
                >
                  <MaterialSymbol name="close" size={14} color="currentColor" />
                </button>
              ) : null}
            </label>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  openCreateEventEditor()
                }}
                disabled={isReadOnlyExternalCalendar}
                className="hidden h-10 items-center gap-1 rounded-full border border-[#D2DCEC] bg-white px-3 text-xs font-semibold text-[#2A466B] transition hover:bg-[#F3F7FE] md:inline-flex"
              >
                <MaterialSymbol name="add" size={16} color="currentColor" />
                Создать
              </button>
              <CalendarModeSwitch mode={mode} onChange={setMode} />
            </div>
          </div>

          {hostError ? (
            <div className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[#F4C8C8] bg-[#FFF6F6] px-2.5 py-1 text-xs text-[#C53030]">
              <MaterialSymbol name="error" size={14} color="#C53030" />
              {hostError}
            </div>
          ) : null}
        </header>

        <div className="flex min-h-0 min-w-0 flex-1">
          <aside className="hidden w-[280px] shrink-0 border-r border-[#F0F2F5] bg-white lg:flex lg:flex-col">
            <div className="p-4">
              <button
                type="button"
                onClick={() => {
                  openCreateEventEditor()
                }}
                disabled={isReadOnlyExternalCalendar}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[#D6E2F3] bg-white text-sm font-semibold text-[#244063] shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition hover:bg-[#F6F9FF]"
              >
                <MaterialSymbol name="add" size={18} color="currentColor" />
                Создать
              </button>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0 custom-scrollbar transition-all duration-300">
              <div className="px-4 pb-4">
              <div className="rounded-2xl border border-[#E3EAF6] bg-[#FAFCFF] p-3">
                <div className="mb-2 flex items-center justify-between px-1">
                  <p className="text-sm font-bold tracking-tight text-[#2A4263]">{formatMonthTitle(anchorDate)}</p>
                </div>
                <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[#8A9BB4]">
                  {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {miniCalendarCells.map((cell) => (
                    <button
                      key={`mini-${cell.dateKey}`}
                      type="button"
                      aria-label={`${cell.dateKey}${cell.events.length > 0 ? `, событий: ${cell.events.length}` : ''}`}
                      onClick={() => {
                        setSelectedDayKey(cell.dateKey)
                        setAnchorDate(parseDayKey(cell.dateKey))
                      }}
                      className={[
                        'flex h-11 flex-col items-center justify-center rounded-2xl px-1 py-1 text-xs transition',
                        cell.isSelected ? 'bg-[#2E6BFF] text-white shadow-[0_10px_20px_rgba(46,107,255,0.28)]' : 'text-[#243B53] hover:bg-[#EFF4FD]',
                        cell.inCurrentMonth ? '' : 'opacity-45',
                      ].join(' ')}
                    >
                      <span
                        className={[
                          'flex h-5 items-center text-[13px] font-semibold leading-none',
                          cell.isToday && !cell.isSelected ? 'font-bold text-[#1A73E8]' : '',
                        ].join(' ')}
                      >
                        {cell.dayNumber}
                      </span>
                      <span className="mt-1 flex min-h-[6px] items-center justify-center gap-[3px]">
                        {getMiniCalendarEventDots(cell.events).map((dot) => (
                          <span
                            key={dot.key}
                            className={[
                              'h-[4px] w-[4px] rounded-full',
                              cell.isSelected ? 'bg-white/90' : '',
                            ].join(' ')}
                            style={cell.isSelected ? undefined : { backgroundColor: dot.color }}
                            aria-hidden
                          />
                        ))}
                        {cell.events.length > MINI_CALENDAR_MAX_DOTS ? (
                          <span
                            className={[
                              'h-[4px] w-[4px] rounded-full',
                              cell.isSelected ? 'bg-white/70' : 'bg-[#9DB0C9]',
                            ].join(' ')}
                            aria-hidden
                          />
                        ) : null}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>



            <div className="mt-4 px-4 pb-2">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A9BB4]">Просмотр календаря</p>
            </div>
            <div className="px-4 pb-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Поиск сотрудника..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full rounded-lg border border-[#DDE5F2] bg-[#F8FAFD] py-1.5 pl-8 pr-3 text-sm focus:border-[#1A73E8] focus:outline-none focus:ring-1 focus:ring-[#1A73E8]"
                />
                <div className="absolute left-2.5 top-1/2 -translate-y-1/2">
                  <MaterialSymbol
                    name="search"
                    size={16}
                    color="#8A9BB4"
                  />
                </div>

              </div>
            </div>

            <div className="px-1 pb-4">

              {targetUserId ? (
                <div className="mx-2 mb-2 flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 border border-blue-100">
                  <div className="flex-1 truncate">
                    <p className="text-xs font-bold text-blue-800">Просмотр: {targetUser?.fullName}</p>
                  </div>
                  <button
                    onClick={() => setTargetUserId(null)}
                    className="text-blue-500 hover:text-blue-700"
                  >
                    <MaterialSymbol name="close" size={16} color="currentColor" />
                  </button>
                </div>
              ) : null}

              {filteredUsers.length > 0 ? (
                <div className="mx-2 space-y-1">
                  {filteredUsers.slice(0, 8).map((user) => (
                    <button
                      key={`search-user-${user.id}`}
                      onClick={() => {
                        setTargetUserId(user.id)
                        setUserSearch('')
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-[#29405F] transition hover:bg-[#F4F7FD]"
                    >
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-600">
                        {user.fullName.substring(0, 1)}
                      </div>
                      <span className="truncate">{user.fullName}</span>
                    </button>
                  ))}
                </div>
              ) : (
                userSearch.trim() && (
                  <p className="px-4 py-2 text-xs text-[#8A9BB4]">Ничего не найдено</p>
                )
              )}
            </div>
            </div>
          </aside>





          {sidebarOpen ? (
            <div className="fixed inset-0 z-[260] lg:hidden">
              <div className="absolute inset-0 bg-black/20" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
              <aside className="absolute inset-y-0 left-0 w-[292px] overflow-y-auto border-r border-[#DDE5F2] bg-white">
                <div className="flex items-center justify-between border-b border-[#E5ECF7] p-4">
                  <p className="text-sm font-semibold text-[#2A4263]">Календари</p>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D8E2F0] text-[#4D6486]"
                    aria-label="Закрыть панель"
                  >
                    <MaterialSymbol name="close" size={16} color="currentColor" />
                  </button>
                </div>

              </aside>
            </div>
          ) : null}

          <section className="min-h-0 min-w-0 flex-1 overflow-hidden p-3 md:p-4">


            {isLoading ? <CalendarSkeletons /> : null}

            {!isLoading && hasFullError ? (
              <div className="rounded-2xl border border-[#F4C8C8] bg-[#FFF6F6] p-5">
                <div className="mb-2 flex items-center gap-2 text-[#C53030]">
                  <MaterialSymbol name="error" size={18} color="#C53030" />
                  <span className="text-sm font-semibold">Не удалось загрузить календарь.</span>
                </div>
                <p className="mb-4 text-sm text-[#B44A4A]">{eventsError}</p>
                <button
                  type="button"
                  onClick={() => {
                    void loadCalendar({ force: true })
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1A73E8] px-3 text-xs font-semibold text-white hover:bg-[#1565C0]"
                >
                  <MaterialSymbol name="refresh" size={14} color="#fff" />
                  Повторить
                </button>
              </div>
            ) : null}

            {!isLoading && !hasFullError ? (
              <div className="h-full min-h-0 min-w-0 overflow-hidden rounded-3xl border-0 bg-white shadow-[0_10px_40px_rgba(15,23,42,0.07)]">
                {mode === 'month' ? (
                  <div className="h-full min-h-0 overflow-hidden">
                    <CalendarMonthGrid
                      cells={monthCells}
                      onSelectDay={(dayKey) => {
                        setSelectedDayKey(dayKey)
                      }}
                      onOpenDay={(dayKey) => {
                        setSelectedDayKey(dayKey)
                        setAnchorDate(parseDayKey(dayKey))
                        setMode('day')
                      }}
                      onSelectEvent={openEventPreview}
                    />
                  </div>
                ) : null}

                {(mode === 'week' || mode === 'day') ? (
                  <div
                    ref={weekTimeScrollContainerRef}
                    className="h-full min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar"
                  >
                    <div className="sticky top-0 z-10 border-b border-[#E5ECF7] bg-white/90 backdrop-blur-md">
                      <div className="grid" style={{ gridTemplateColumns: calendarGridTemplateColumns }}>
                        <div className="border-r border-[#E5ECF7]" />
                        {visibleDayKeys.map((dayKey) => {
                          const date = parseDayKey(dayKey)
                          const isToday = dayKey === toDayKey(new Date())
                          const selected = dayKey === normalizedSelectedDayKey
                          return (
                            <button
                              key={`head-${dayKey}`}
                              type="button"
                              onClick={() => setSelectedDayKey(dayKey)}
                              className={`min-w-0 border-r border-[#E5ECF7] px-1 py-3 text-center transition-all duration-200 md:px-2 ${selected ? 'bg-[#1A73E8]/5' : 'hover:bg-[#1A73E8]/3'}`}
                            >
                              <div className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7B8EA9]">
                                {new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date)}
                              </div>
                              <div className={`mx-auto mt-1 inline-flex h-8 min-w-[30px] items-center justify-center rounded-full px-1.5 text-sm font-semibold ${isToday ? 'bg-[#1A73E8] text-white' : 'text-[#263C5A]'}`}>
                                {date.getDate()}
                              </div>
                            </button>
                          )
                        })}
                      </div>

                      <div className="grid min-h-[34px]" style={{ gridTemplateColumns: calendarGridTemplateColumns }}>
                        <div className="border-r border-[#E5ECF7] px-1 py-1 text-right text-[10px] font-semibold text-[#8EA0BA] md:px-2">
                          Весь день
                        </div>
                        {visibleDayKeys.map((dayKey) => {
                          const dayAllDayEvents = allDayEventsByDay[dayKey] ?? []
                          return (
                            <div key={`all-day-${dayKey}`} className="min-w-0 border-r border-[#E5ECF7] px-1 py-1">
                              <div className="flex min-h-6 flex-wrap gap-1">
                                {dayAllDayEvents.slice(0, 3).map((event) => {
                                  const isAllDayDeclined = event.myRsvpStatus === 'declined'
                                  const isAllDayPending = event.myRsvpStatus === 'needs_action' && !event.isOrganizer
                                  const adBaseColor = event.color || '#1A73E8'
                                  return (
                                    <button
                                      key={`all-day-chip-${event.id}-${event.dayKey}`}
                                      type="button"
                                      onClick={(clickEvent) => {
                                        openEventPreview(event, clickEvent.clientX, clickEvent.clientY)
                                      }}
                                      className={`inline-flex h-6 max-w-full items-center gap-1 rounded-md border px-1.5 text-[11px] font-bold shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:scale-[1.01] ${
                                        isAllDayDeclined ? 'opacity-65 grayscale bg-gray-100 border-gray-300 text-gray-500 line-through' : ''
                                      } ${
                                        isAllDayPending ? 'border-dashed' : ''
                                      }`}
                                      style={isAllDayDeclined ? {} : {
                                        backgroundColor: `${adBaseColor}12`,
                                        borderColor: `${adBaseColor}30`,
                                        color: adBaseColor,
                                      }}
                                      title={`${event.title} · ${event.timeLabel}`}
                                    >
                                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: adBaseColor }} />
                                      <span className="truncate">{event.title}</span>
                                    </button>
                                  )
                                })}
                                {dayAllDayEvents.length > 3 ? (
                                  <span className="inline-flex h-6 items-center rounded-md bg-[#F2F6FD] px-1.5 text-[11px] font-semibold text-[#5B7190]">
                                    +{dayAllDayEvents.length - 3}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div ref={calendarBodyGridRef} className="grid" style={{ gridTemplateColumns: calendarGridTemplateColumns }}>
                      <div className="relative border-r border-[#E5ECF7] bg-white">
                        {HOURS.map((hour) => (
                          <div key={`time-${hour}`} className="relative border-b border-[#EEF2F8]" style={{ height: `${HOUR_ROW_HEIGHT}px` }}>
                            <span
                              className={[
                                'absolute right-1 text-[10px] text-[#8EA0BA] md:right-2 md:text-[11px]',
                                hour === 0 ? 'top-1' : '-top-2',
                              ].join(' ')}
                            >
                              {toHourLabel(hour)}
                            </span>
                            {/* 30 min dash marker */}
                            <div className="absolute top-1/2 right-0 w-1 border-t border-[#EEF2F8]" />
                          </div>
                        ))}
                      </div>

                      {visibleDayKeys.map((dayKey) => {
                        const isToday = dayKey === toDayKey(new Date())
                        const now = new Date()
                        const nowMinutes = now.getHours() * 60 + now.getMinutes()
                        return (
                          <div
                            key={`column-${dayKey}`}
                            className="relative min-w-0 border-r border-[#E5ECF7] bg-white transition-colors duration-200"
                            onDragOver={(e) => {
                              e.preventDefault()
                              e.dataTransfer.dropEffect = 'move'
                            }}
                            onDrop={(e) => void handleDrop(e, dayKey)}
                          >
                            {HOURS.map((hour) => (
                              <div key={`${dayKey}-hour-${hour}`} className="relative border-b border-[#EEF2F8] transition-colors hover:bg-[#F8FBFF]/50" style={{ height: `${HOUR_ROW_HEIGHT}px` }}>
                                {/* Middle hour dash line */}
                                <div className="absolute top-1/2 left-0 right-0 border-t border-[#F1F5F9] border-dashed" />
                              </div>
                            ))}


                            {isToday ? (
                              <div className="pointer-events-none absolute left-0 right-0 z-[5]" style={{ top: `${(nowMinutes / 60) * HOUR_ROW_HEIGHT}px` }}>
                                <div className="relative h-[2px] bg-[#EA4335] shadow-[0_0_8px_rgba(234,67,53,0.6)]">
                                  <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#EA4335] shadow-[0_0_10px_rgba(234,67,53,0.8)]" />
                                </div>
                              </div>
                            ) : null}

                              {(positionedByDay[dayKey] ?? []).map((item) => {
                                const widthPercent = 100 / item.lanes
                                const leftPercent = item.lane * widthPercent
                                const isEditing = activeEdit?.occurrenceKey === toOccurrenceKey(item.event)
                                
                                const isDeclined = item.event.myRsvpStatus === 'declined'
                                const isPending = item.event.myRsvpStatus === 'needs_action' && !item.event.isOrganizer
                                
                                const baseColor = item.event.color || '#1A73E8'
                                const bgCol = isDeclined ? '#F3F4F6' : `${baseColor}12`
                                const borderCol = isDeclined ? '#D1D5DB' : `${baseColor}30`

                                return (
                                  <article
                                    key={`${dayKey}__${item.event.id}__${item.event.startTime}`}
                                    draggable={false}
                                    onPointerDown={item.event.isOrganizer ? (e) => startPointerEdit(e, item.event, 'move', dayKey) : undefined}
                                    className={`absolute z-[6] overflow-hidden rounded-xl border p-2 text-xs transition-all duration-200 hover:scale-[1.01] hover:shadow-[0_4px_12px_rgba(15,23,42,0.08)] ${
                                      item.event.isOrganizer ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                                    } ${isEditing ? 'ring-2 ring-[#1A73E8]/45' : ''} ${
                                      isDeclined ? 'opacity-60 grayscale-[30%]' : ''
                                    } ${
                                      isPending ? 'border-dashed' : ''
                                    }`}
                                    style={{
                                      top: `${item.top + 1}px`,
                                      height: `${item.height - 2}px`,
                                      left: `calc(${leftPercent}% + 3px)`,
                                      width: `calc(${widthPercent}% - 6px)`,
                                      backgroundColor: bgCol,
                                      borderColor: borderCol,
                                      borderLeft: `4px solid ${isDeclined ? '#9CA3AF' : baseColor}`,
                                      color: isDeclined ? '#6B7280' : '#1E293B',
                                    }}
                                    onClick={(clickEvent) => {
                                      if (suppressNextPreviewRef.current) {
                                        suppressNextPreviewRef.current = false
                                        return
                                      }
                                      openEventPreview(item.event, clickEvent.clientX, clickEvent.clientY)
                                    }}
                                    title={`${item.event.title} · ${item.event.timeLabel}`}
                                  >
                                    {item.event.isOrganizer && !item.event.isAllDay ? (
                                      <>
                                        <button
                                          type="button"
                                          aria-label="Изменить время начала"
                                          onPointerDown={(e) => startPointerEdit(e, item.event, 'resize-start', dayKey)}
                                          className="absolute left-0 right-0 top-0 h-3 cursor-ns-resize rounded-t-md bg-transparent"
                                          style={{ pointerEvents: 'auto' }}
                                        />
                                        <button
                                          type="button"
                                          aria-label="Изменить время окончания"
                                          onPointerDown={(e) => startPointerEdit(e, item.event, 'resize-end', dayKey)}
                                          className="absolute bottom-0 left-0 right-0 h-3 cursor-ns-resize rounded-b-md bg-transparent"
                                          style={{ pointerEvents: 'auto' }}
                                        />
                                      </>
                                    ) : null}
                                    <div className="flex items-center justify-between gap-1">
                                      <p className={`truncate font-bold leading-tight ${isDeclined ? 'line-through text-gray-400' : 'text-[#1F2937]'}`}>
                                        {item.event.title}
                                      </p>
                                      {isPending && (
                                        <span className="shrink-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#3B82F6]/10 text-[#3B82F6]" title="Ожидает ответа">
                                          <MaterialSymbol name="mail" size={9} color="currentColor" />
                                        </span>
                                      )}
                                      {isDeclined && (
                                        <span className="shrink-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-gray-200 text-gray-500" title="Отклонено">
                                          <MaterialSymbol name="close" size={9} color="currentColor" />
                                        </span>
                                      )}
                                    </div>
                                    <p className={`truncate text-[10px] mt-0.5 ${isDeclined ? 'text-gray-400' : 'text-[#64748B]'}`}>{item.event.timeLabel}</p>
                                  </article>
                                )
                              })}

                            {activeEdit && activeEdit.mode === 'move' && activeEdit.draftDayKey === dayKey && activeEdit.originalDayKey !== dayKey ? (
                              <article
                                key={`draft-${activeEdit.event.id}`}
                                className="pointer-events-none absolute z-[8] overflow-hidden rounded-lg border border-[#BFD6FF] bg-[#E8F1FF]/95 p-1.5 text-xs text-[#1F4F8A] shadow-[0_8px_20px_rgba(26,115,232,0.28)] ring-2 ring-[#1A73E8]/35"
                                style={{
                                  top: `${(activeEdit.draftStartMinutes / 60) * HOUR_ROW_HEIGHT + 1}px`,
                                  height: `${((activeEdit.draftEndMinutes - activeEdit.draftStartMinutes) / 60) * HOUR_ROW_HEIGHT - 2}px`,
                                  left: '3px',
                                  width: 'calc(100% - 6px)',
                                  borderLeft: `3px solid ${activeEdit.event.color || '#1A73E8'}`,
                                }}
                                title={`${activeEdit.event.title} · ${activeEdit.event.timeLabel}`}
                              >
                                <p className="truncate font-semibold">{activeEdit.event.title}</p>
                                <p className="truncate text-[11px] text-[#3F679A]">
                                  {toTimeRangeLabel(
                                    new Date(parseDayKey(activeEdit.draftDayKey).setHours(Math.floor(activeEdit.draftStartMinutes / 60), activeEdit.draftStartMinutes % 60, 0, 0)).toISOString(),
                                    new Date(parseDayKey(activeEdit.draftDayKey).setHours(Math.floor(activeEdit.draftEndMinutes / 60), activeEdit.draftEndMinutes % 60, 0, 0)).toISOString(),
                                    activeEdit.event.isAllDay,
                                  )}
                                </p>
                              </article>
                            ) : null}

                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {showDesktopRightSidebar ? (
            <aside className="hidden w-[340px] shrink-0 border-l border-[#DDE5F2] bg-white p-4 xl:block">
              {rightSidebarContent}
            </aside>
          ) : null}
        </div>
      </div>

      {rightSidebarOpen ? (
        <div className={`fixed inset-0 z-[300] ${showDesktopRightSidebar ? 'xl:hidden' : ''}`}>
          <div
            className="absolute inset-0 bg-black/20"
            onClick={() => setRightSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 right-0 w-full max-w-[360px] overflow-y-auto border-l border-[#DDE5F2] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-[#2A4263]">Панель календаря</p>
              <button
                type="button"
                onClick={() => setRightSidebarOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D8E2F0] text-[#4D6486]"
                aria-label="Закрыть правую панель"
              >
                <MaterialSymbol name="close" size={16} color="currentColor" />
              </button>
            </div>
            {rightSidebarContent}
          </aside>
        </div>
      ) : null}

      {eventPreview ? (() => {
        const activePreviewEvent = (selectedEvent && selectedEvent.id === eventPreview.event.id) ? selectedEvent : eventPreview.event;
        return (
          <div className="fixed inset-0 z-[560]">
            <div
              className="absolute inset-0 bg-black/5"
              onClick={() => setEventPreview(null)}
              aria-hidden="true"
            />
            <article
              className={`z-[361] custom-scrollbar rounded-[32px] border-0 bg-white p-6 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)] transition-all duration-300 ${
                isMobile ? 'fixed bottom-4 left-4 right-4 max-h-[85vh] overflow-y-auto' : 'absolute !w-[440px] overflow-y-auto max-h-[calc(100vh-80px)]'
              }`}
              style={
                isMobile
                  ? {}
                  : {
                      left: `clamp(220px, ${eventPreview.x}px, calc(100vw - 220px))`,
                      top: `clamp(40px, ${eventPreview.y - 180}px, calc(100vh - 540px))`,
                      transform: 'translate(-50%, 0)',
                    }
              }
            >
              <div className="pointer-events-none absolute left-6 top-8 flex flex-col gap-1 opacity-50">
                <div className="h-[2px] w-5 rounded-full bg-[#94A3B8]" />
                <div className="h-[2px] w-5 rounded-full bg-[#94A3B8]" />
              </div>

              <div className="mb-6 flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => {
                    openEditEventEditor(activePreviewEvent)
                  }}
                  disabled={isReadOnlyExternalCalendar}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#4E647F] transition hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Редактировать событие"
                >
                  <MaterialSymbol name="edit" size={20} color="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleDeleteEvent()
                    setEventPreview(null)
                  }}
                  disabled={isReadOnlyExternalCalendar}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#4E647F] transition hover:bg-[#FEF2F2] hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Удалить событие"
                >
                  <MaterialSymbol name="delete" size={20} color="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={() => setEventPreview(null)}
                  className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1E293B] transition hover:bg-[#F1F5F9]"
                  aria-label="Закрыть карточку события"
                >
                  <MaterialSymbol name="close" size={20} color="currentColor" />
                </button>
              </div>

              <div className="flex items-start gap-4">
                <span
                  className="mt-1.5 h-4 w-4 shrink-0 rounded-md"
                  style={{ backgroundColor: activePreviewEvent.color || '#1A73E8' }}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[22px] font-normal leading-7 text-[#1E293B]" style={{ fontFamily: '"Roboto", Arial, sans-serif' }}>
                    {activePreviewEvent.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#475569]">{activePreviewEvent.timeLabel}</p>

                  <div className="mt-4 space-y-4">
                    <div className="flex items-start gap-4 text-[#475569]">
                      <MaterialSymbol name="notifications" size={20} color="#94A3B8" style={{ marginTop: '2px' }} />
                      <p className="text-base font-medium">За {activePreviewEvent.reminderMinutes ?? 30} минут</p>
                    </div>

                    {activePreviewEvent.recurrenceRule && (
                      <div className="flex items-start gap-4 text-[#475569]">
                        <MaterialSymbol name="sync" size={20} color="#94A3B8" style={{ marginTop: '2px' }} />
                        <p className="text-base font-medium">
                          {RECURRENCE_OPTIONS.find((opt) => opt.value === activePreviewEvent.recurrenceRule)?.label || 'Повторяется'}
                        </p>
                      </div>
                    )}

                    <div className="flex items-start gap-4 text-[#475569]">
                      <MaterialSymbol name="calendar_today" size={20} color="#94A3B8" style={{ marginTop: '2px' }} />
                      <div className="text-base font-medium">
                        <p>{activePreviewEvent.organizerName || viewModel.host?.fullName || 'Организатор'}</p>
                      </div>
                    </div>
                  </div>

                  {activePreviewEvent.attendees && activePreviewEvent.attendees.length > 0 ? (
                    <div className="mt-5 border-t border-[#F1F5F9] pt-4">
                      <div className="flex items-center justify-between mb-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                          Участники ({activePreviewEvent.attendees.length})
                        </p>
                        {selectedEventLoading && (
                          <span className="text-[10px] text-[#94A3B8] animate-pulse">Обновление...</span>
                        )}
                      </div>
                      <div className="max-h-[140px] overflow-y-auto space-y-2.5 custom-scrollbar pr-1">
                        {activePreviewEvent.attendees.map((attendee) => {
                          const initials = attendee.fullName ? attendee.fullName.substring(0, 1).toUpperCase() : '?';
                          const isOrganizer = Number(attendee.id) === Number(activePreviewEvent.organizerUserId);
                          
                          let statusIcon = 'help';
                          let statusColor = '#64748B';
                          let statusBg = '#F1F5F9';
                          let statusTooltip = 'Ожидает ответа';

                          if (attendee.status === 'accepted') {
                            statusIcon = 'check_circle';
                            statusColor = '#10B981';
                            statusBg = '#E6F8F2';
                            statusTooltip = 'Принял(а)';
                          } else if (attendee.status === 'declined') {
                            statusIcon = 'cancel';
                            statusColor = '#EF4444';
                            statusBg = '#FEE2E2';
                            statusTooltip = 'Отклонил(а)';
                          }

                          return (
                            <div key={`preview-att-${attendee.id}`} className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EBF3FF] text-[10px] font-bold text-[#1E73E8]">
                                  {initials}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#1E293B] truncate leading-tight">
                                    {attendee.fullName}
                                    {isOrganizer && (
                                      <span className="ml-1.5 inline-flex items-center rounded-md bg-[#EEF2F6] px-1 py-0.5 text-[8px] font-bold text-[#64748B] uppercase tracking-wider">
                                        Орг.
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-[#64748B] truncate leading-none mt-0.5">{attendee.email}</p>
                                </div>
                              </div>

                              <div
                                className="flex h-6 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all duration-150"
                                style={{ backgroundColor: statusBg, color: statusColor }}
                                title={statusTooltip}
                              >
                                <MaterialSymbol name={statusIcon} size={12} color="currentColor" />
                                <span>
                                  {attendee.status === 'accepted' ? 'Принял' : attendee.status === 'declined' ? 'Отклонил' : 'Ожидание'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {!activePreviewEvent.isOrganizer && activePreviewEvent.myRsvpStatus !== 'accepted' && activePreviewEvent.myRsvpStatus !== 'declined' ? (
                    <div className="mt-5 border-t border-[#F1F5F9] pt-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8] mb-2.5">Ваше участие</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => { void handleRsvp('accepted') }}
                          className="flex-1 flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-[#CFEBDD] bg-[#EAF9F1]/40 text-xs font-semibold text-[#1B7A43] transition-all duration-200 hover:bg-[#EAF9F1]"
                        >
                          <MaterialSymbol name="check_circle" size={16} color="currentColor" />
                          Принять
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => { void handleRsvp('declined') }}
                          className="flex-1 flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-[#F0CFCF] bg-[#FFF0F0]/40 text-xs font-semibold text-[#B63B3B] transition-all duration-200 hover:bg-[#FFF0F0]"
                        >
                          <MaterialSymbol name="cancel" size={16} color="currentColor" />
                          Отклонить
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </article>
          </div>
        );
      })() : null}

      {isEventEditorOpen ? (
        <div
          className="fixed inset-0 z-[600] overflow-y-auto overscroll-contain bg-black/20 backdrop-blur-sm"
          onClick={handleCloseEventEditor}
        >
          <div className="flex min-h-[100dvh] w-full items-center justify-center p-2 sm:p-4 lg:p-6">
            <div
              role="dialog"
              aria-modal="true"
              aria-label={eventEditorMode === 'create' ? 'Создание события' : 'Редактирование события'}
              className="flex min-h-0 w-full max-w-[1320px] max-h-[min(920px,calc(100dvh-2rem))] flex-col overflow-hidden rounded-[28px] border-0 bg-white shadow-[0_28px_80px_rgba(15,23,42,0.14)] sm:max-h-[min(920px,calc(100dvh-2.5rem))]"
              onClick={(event) => event.stopPropagation()}
            >
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 flex-wrap items-center gap-4 bg-white px-4 py-4 sm:px-6 sm:py-5">
              <button
                type="button"
                onClick={handleCloseEventEditor}
                className="group flex h-11 w-11 items-center justify-center rounded-2xl border-0 bg-[#F3F4F6] text-[#4A6282] transition-all hover:bg-[#E8ECF1] hover:text-[#1A73E8] active:scale-95"
                aria-label="Закрыть редактор"
              >
                <MaterialSymbol name="close" size={22} color="currentColor" />
              </button>

              <div className="order-last relative w-full sm:order-none sm:min-w-0 sm:max-w-[640px] sm:flex-1">
                <input
                  value={eventForm.title}
                  autoFocus
                  onChange={(event) => {
                    setEventForm((prev) => ({ ...prev, title: event.target.value }))
                    if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: false }))
                  }}
                  placeholder="Название события"
                  readOnly={isEditingInviteEvent}
                  className={`peer h-12 w-full bg-transparent text-[24px] sm:text-[32px] font-bold tracking-tight outline-none transition-all placeholder:text-[#94A3B8] ${
                    fieldErrors.title ? 'text-[#E53935] placeholder:text-[#EF9A9A]' : 'text-[#1E293B]'
                  } ${isEditingInviteEvent ? 'cursor-default' : ''}`}
                />
                <div
                  className={`absolute -bottom-1 left-0 h-[2px] transition-all duration-300 peer-focus:w-full ${
                    fieldErrors.title ? 'w-full bg-[#E53935]' : 'w-0 bg-[#1A73E8]'
                  }`}
                />
                <span
                  title="Обязательное поле"
                  className={`absolute -right-4 top-1 font-bold text-[#E53935] transition-opacity ${eventForm.title ? 'opacity-0' : 'opacity-100'}`}
                >
                  *
                </span>
              </div>

            </div>

              <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto px-4 py-4 sm:px-6 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-[#4A6282] ml-1">Начало</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        min={new Date().toISOString().split('T')[0]}
                        value={eventForm.startAt.slice(0, 10)}
                        disabled={isEditingInviteEvent}
                        onChange={(event) => {
                          setEventForm((prev) => ({ ...prev, startAt: `${event.target.value}T${prev.startAt.slice(11, 16) || '09:00'}` }))
                          if (fieldErrors.startAt) setFieldErrors((prev) => ({ ...prev, startAt: false }))
                        }}
                        className={`h-11 w-full rounded-xl px-3 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/25 ${fieldErrors.startAt ? 'border-0 bg-[#FFEBEE] ring-2 ring-[#E53935]/35' : 'border-0 bg-[#F3F4F6]'} ${isEditingInviteEvent ? 'opacity-70' : ''}`}
                      />
                      <AppTimePicker
                        value={eventForm.startAt.slice(11, 16)}
                        disabled={isEditingInviteEvent}
                        onChange={(val) => {
                          setEventForm((prev) => ({ ...prev, startAt: `${prev.startAt.slice(0, 10) || toDayKey(new Date())}T${val}` }))
                          if (fieldErrors.startAt) setFieldErrors((prev) => ({ ...prev, startAt: false }))
                        }}
                        error={fieldErrors.startAt}
                        buttonClassName={
                          fieldErrors.startAt
                            ? ''
                            : `!border-0 !bg-[#F3F4F6] hover:!border-0 hover:!bg-[#EAECF0] focus:!ring-2 focus:!ring-[#1A73E8]/25 ${isEditingInviteEvent ? 'opacity-70' : ''}`
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[13px] font-semibold text-[#4A6282] ml-1">Окончание</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        min={eventForm.startAt.slice(0, 10) || new Date().toISOString().split('T')[0]}
                        value={eventForm.endAt.slice(0, 10)}
                        disabled={isEditingInviteEvent}
                        onChange={(event) => {
                          setEventForm((prev) => ({ ...prev, endAt: `${event.target.value}T${prev.endAt.slice(11, 16) || '10:00'}` }))
                          if (fieldErrors.endAt) setFieldErrors((prev) => ({ ...prev, endAt: false }))
                        }}
                        className={`h-11 w-full rounded-xl px-3 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/25 ${fieldErrors.endAt ? 'border-0 bg-[#FFEBEE] ring-2 ring-[#E53935]/35' : 'border-0 bg-[#F3F4F6]'} ${isEditingInviteEvent ? 'opacity-70' : ''}`}
                      />
                      <AppTimePicker
                        value={eventForm.endAt.slice(11, 16)}
                        disabled={isEditingInviteEvent}
                        onChange={(val) => {
                          setEventForm((prev) => ({ ...prev, endAt: `${prev.endAt.slice(0, 10) || toDayKey(new Date())}T${val}` }))
                          if (fieldErrors.endAt) setFieldErrors((prev) => ({ ...prev, endAt: false }))
                        }}
                        error={fieldErrors.endAt}
                        buttonClassName={
                          fieldErrors.endAt
                            ? ''
                            : `!border-0 !bg-[#F3F4F6] hover:!border-0 hover:!bg-[#EAECF0] focus:!ring-2 focus:!ring-[#1A73E8]/25 ${isEditingInviteEvent ? 'opacity-70' : ''}`
                        }
                      />
                    </div>
                  </div>
                </div>


                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  <input
                    value={eventForm.location}
                    disabled={isEditingInviteEvent}
                    onChange={(event) => setEventForm((prev) => ({ ...prev, location: event.target.value }))}
                    placeholder="Укажите место проведения"
                    className={`h-11 rounded-xl border-0 bg-[#F3F4F6] px-3 text-sm text-[#1E293B] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/25 ${isEditingInviteEvent ? 'opacity-70' : ''}`}
                  />
                  <div className="space-y-2">
                    <AppSelect
                      value={reminderEditorValue}
                      options={REMINDER_PRESET_OPTIONS}
                      disabled={isEditingInviteEvent}
                      onChange={(value) => {
                        setEventForm((prev) => ({
                          ...prev,
                          reminderMinutes: value === REMINDER_CUSTOM_VALUE
                            ? getReminderEditorValue(prev.reminderMinutes) === REMINDER_CUSTOM_VALUE
                              ? prev.reminderMinutes
                              : ''
                            : value,
                        }))
                      }}
                      placeholder="Уведомление"
                      ariaLabel="Выбор времени уведомления"
                      buttonClassName={`h-11 rounded-xl !border-0 !bg-[#F3F4F6] px-3 text-sm hover:!border-0 focus:!ring-2 focus:!ring-[#1A73E8]/25 ${isEditingInviteEvent ? 'opacity-70' : ''}`}
                      menuClassName="z-[460]"
                    />
                    {reminderEditorValue === REMINDER_CUSTOM_VALUE ? (
                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={eventForm.reminderMinutes}
                        onChange={(event) => setEventForm((prev) => ({ ...prev, reminderMinutes: event.target.value.replace(/[^\d]/g, '') }))}
                        placeholder="Свое значение, мин"
                        className="h-11 w-full rounded-xl border-0 bg-[#F3F4F6] px-3 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/25"
                      />
                    ) : null}
                  </div>
                  <AppSelect
                    value={eventForm.recurrenceRule}
                    options={RECURRENCE_OPTIONS}
                    disabled={isEditingInviteEvent}
                    onChange={(value) => {
                      setEventForm((prev) => ({ ...prev, recurrenceRule: value }))
                    }}
                    placeholder="Повторение"
                    ariaLabel="Выбор периодичности события"
                    buttonClassName={`h-11 rounded-xl !border-0 !bg-[#F3F4F6] px-3 text-sm hover:!border-0 focus:!ring-2 focus:!ring-[#1A73E8]/25 ${isEditingInviteEvent ? 'opacity-70' : ''}`}
                    menuClassName="z-[460]"
                  />
                </div>


                <div className="grid grid-cols-1 gap-2">
                  <div className="rounded-xl bg-[#F3F4F6]/80 p-2">
                    <AppSelect
                      value=""
                      options={guestSelectOptions}
                      onChange={() => {}}
                      searchable
                      onSearchChange={setCalendarGuestSearch}
                      multiple
                      selectedValues={eventForm.attendeeIds.map(String)}
                      onSelectedValuesChange={(values) => {
                        const nextAttendeeIds = values
                          .map((value) => Number(value))
                          .filter((value) => Number.isFinite(value) && value > 0)
                        setEventForm((prev) => ({
                          ...prev,
                          attendeeIds: nextAttendeeIds,
                        }))
                      }}
                      selectedSummaryText={(options) => {
                        if (options.length === 1) {
                          return `Выбран 1 гость`
                        }
                        return `Выбрано гостей: ${options.length}`
                      }}
                      searchPlaceholder="Поиск гостя..."
                      placeholder={calendarUsersLoading ? 'Загрузка гостей...' : 'Выберите гостей'}
                      ariaLabel="Выбор гостя"
                      className="w-full"
                      buttonClassName={`h-11 rounded-xl !border-0 !bg-white px-3 text-sm hover:!border-0 focus:!ring-2 focus:!ring-[#1A73E8]/25 ${isEditingInviteEvent ? 'opacity-70' : ''}`}
                      menuClassName="z-[460]"
                      disabled={calendarUsersLoading || isEditingInviteEvent}
                    />
                    <div className="mt-2 min-h-11 rounded-lg bg-white/70 px-2 py-1.5">
                      {selectedGuestUsers.length ? (
                        <div className="flex flex-wrap gap-1">
                          {selectedGuestUsers.map((user) => (
                            <span key={user.id} className="inline-flex items-center gap-1 rounded-full bg-[#E8EEF8] px-2 py-0.5 text-[11px] text-[#2D4C70]">
                              {user.fullName}
                              {user.id !== organizerUserId ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEventForm((prev) => ({
                                      ...prev,
                                      attendeeIds: prev.attendeeIds.filter((id) => id !== user.id),
                                    }))
                                  }}
                                  className="text-[#8AA0BF] hover:text-[#2F4C6D]"
                                  aria-label={`Убрать гостя ${user.fullName}`}
                                >
                                  ×
                                </button>
                              ) : null}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#8AA0BF]">Гости не добавлены</span>
                      )}
                    </div>
                  </div>
                </div>

                 <div className="flex gap-4 text-sm text-[#355473]">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={eventForm.isAllDay}
                      disabled={isEditingInviteEvent}
                      onChange={(event) => {
                        const checked = event.target.checked
                        setEventForm((prev) => (checked ? normalizeFormForAllDay(prev) : { ...prev, isAllDay: false }))
                      }}
                    />
                    Весь день
                  </label>
                 <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={eventForm.isOnline}
                      disabled={isEditingInviteEvent}
                      onChange={(event) => setEventForm((prev) => ({ ...prev, isOnline: event.target.checked }))}
                    />
                    Онлайн
                  </label>
                </div>

                <div className="rounded-xl border border-[#DDE7F5] bg-[#F8FBFF] px-3 py-2 text-sm text-[#355473]">
                  {eventForm.isOnline ? (
                    estimatedMeetingProvider === 'livekit'
                      ? 'Для этой встречи будет использован LiveKit: участников вместе с организатором не больше 5.'
                      : 'Для этой встречи будет использовано Cisco-совещание: участников вместе с организатором больше 5.'
                  ) : (
                    'Онлайн-совещание не требуется.'
                  )}
                </div>

                {availabilityResult && !availabilityResult.isAvailable ? (
                  <div className="rounded-xl border border-[#F2D5D5] bg-[#FFF7F7] p-3">
                    <p className="text-sm font-semibold text-[#9F2D2D]">Есть конфликты у участников</p>
                    <div className="mt-2 space-y-1">
                      {availabilityResult.conflicts.map((conflict) => (
                        <div key={`${conflict.userId}-${conflict.eventId}`} className="rounded-lg bg-white px-2 py-1.5 text-xs text-[#6B2C2C]">
                          <span className="font-semibold">{conflict.userName || `User ${conflict.userId}`}</span>
                          {' · '}
                          {conflict.eventTitle || 'Другое событие'}
                        </div>
                      ))}
                    </div>
                    {availabilityResult.suggestedSlots.length ? (
                      <div className="mt-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7A8EAE]">Предлагаемое время</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {availabilityResult.suggestedSlots.map((slot) => (
                            <button
                              key={`${slot.startTime}-${slot.endTime}`}
                              type="button"
                              onClick={() => applySuggestedSlot(slot)}
                              className="rounded-full border border-[#CFE0F7] bg-white px-3 py-1.5 text-xs font-medium text-[#23466C] hover:bg-[#F2F7FF]"
                            >
                              {new Date(slot.startTime).toLocaleString()} - {new Date(slot.endTime).toLocaleTimeString()}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                 <textarea
                  rows={12}
                  value={eventForm.description}
                  disabled={isEditingInviteEvent}
                  onChange={(event) => setEventForm((prev) => ({ ...prev, description: event.target.value }))}
                  placeholder="Добавьте описание"
                  className={`w-full rounded-2xl border-0 bg-[#F3F4F6] px-4 py-3 text-base text-[#263F60] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/25 ${isEditingInviteEvent ? 'opacity-70' : ''}`}
                />
              </div>

              <aside className="space-y-3 xl:sticky xl:top-0 xl:self-start">
                <div className="rounded-2xl bg-[#F6F7F9] p-4">
                  <p className="text-sm font-semibold text-[#2A4467] mb-1">Гости</p>
                  <p className="text-xs text-[#6D86A8]">
                    {selectedGuestUsers.length ? `Добавлено гостей: ${selectedGuestUsers.length}` : 'Добавьте гостей в поле слева.'}
                  </p>
                  {selectedGuestUsers.length > 0 && (
                    <div className="mt-3 space-y-2.5 border-t border-[#E5ECF6] pt-3 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
                      {selectedGuestUsers.map((user) => {
                        const initials = user.fullName ? user.fullName.substring(0, 1).toUpperCase() : '?';
                        const attendee = selectedEvent?.attendees.find((a) => Number(a.id) === Number(user.id));
                        const isOrganizer = selectedEvent
                          ? Number(user.id) === Number(selectedEvent.organizerUserId)
                          : (organizerUserId ? Number(user.id) === Number(organizerUserId) : false);
                        
                        let statusIcon = 'help';
                        let statusColor = '#64748B';
                        let statusBg = '#EFF2F6';
                        let statusText = 'Ожидание';

                        if (attendee) {
                          if (attendee.status === 'accepted') {
                            statusIcon = 'check_circle';
                            statusColor = '#10B981';
                            statusBg = '#E6F8F2';
                            statusText = 'Принял';
                          } else if (attendee.status === 'declined') {
                            statusIcon = 'close';
                            statusColor = '#EF4444';
                            statusBg = '#FEE2E2';
                            statusText = 'Отклонил';
                          }
                        }

                        return (
                          <div key={`edit-sidebar-att-${user.id}`} className="flex items-center justify-between gap-1.5 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EBF3FF] text-[10px] font-bold text-[#1E73E8]">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-[#2A4467] truncate leading-tight">
                                  {user.fullName}
                                  {isOrganizer && (
                                    <span className="ml-1 inline-flex items-center rounded bg-[#EEF2F6] px-1 py-0.2 text-[8px] font-bold text-[#64748B] uppercase">
                                      Орг.
                                    </span>
                                  )}
                                </p>
                                <p className="text-[10px] text-[#6D86A8] truncate leading-none mt-0.5">{user.email}</p>
                              </div>
                            </div>

                            {selectedEvent && (
                              <div
                                className="flex h-5 items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold shrink-0"
                                style={{ backgroundColor: statusBg, color: statusColor }}
                                title={statusText}
                              >
                                <MaterialSymbol name={statusIcon} size={10} color="currentColor" />
                                <span>{statusText}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                {isEditingOrganizerEvent ? (
                  <div className="rounded-2xl bg-[#F6F7F9] p-4">
                    <p className="text-sm font-semibold text-[#2A4467]">Управление событием</p>
                    <p className="mt-1 text-xs text-[#6D86A8]">Вы организатор. Здесь доступно удаление события.</p>
                    <div className="mt-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => { if (selectedEventId) void handleDeleteEvent() }}
                        className="h-9 w-full rounded-lg border border-[#F0CFCF] bg-[#FFF6F6] text-xs font-semibold text-[#C53030]"
                      >
                        Удалить событие
                      </button>
                    </div>
                  </div>
                ) : null}
                {isEditingInviteEvent && (
                  <div className="rounded-2xl bg-[#F6F7F9] p-4">
                    <p className="text-sm font-semibold text-[#2A4467]">Ответ на приглашение</p>
                    {selectedEvent?.myRsvpStatus === 'accepted' ? (
                      <p className="mt-1 text-xs text-[#1B7A43]">Вы приняли приглашение на эту встречу.</p>
                    ) : selectedEvent?.myRsvpStatus === 'declined' ? (
                      <p className="mt-1 text-xs text-[#B63B3B]">Вы отклонили это приглашение.</p>
                    ) : (
                      <>
                        <p className="mt-1 text-xs text-[#6D86A8]">Подтвердите участие или откажитесь от приглашения.</p>
                        <div className="mt-3 space-y-2">
                          <button
                            type="button"
                            onClick={() => { if (selectedEventId) void handleRsvp('accepted') }}
                            className="h-9 w-full rounded-lg border border-[#CFEBDD] bg-[#EAF9F1] text-xs font-semibold text-[#1B7A43] hover:bg-[#D4F2E2]"
                          >
                            Принять
                          </button>
                          <button
                            type="button"
                            onClick={() => { if (selectedEventId) void handleRsvp('declined') }}
                            className="h-9 w-full rounded-lg border border-[#F0CFCF] bg-[#FFF0F0] text-xs font-semibold text-[#B63B3B] hover:bg-[#FCE4E4]"
                          >
                            Отклонить
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
                {!isEditingEvent ? (
                  <div className="rounded-2xl bg-[#F6F7F9] p-4">
                    <p className="text-sm font-semibold text-[#2A4467]">Новое событие</p>
                    <p className="mt-1 text-xs text-[#6D86A8]">Заполните форму слева и сохраните событие, когда всё будет готово.</p>
                  </div>
                ) : null}
              </aside>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[#DDE7F5] bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
                <button
                  type="button"
                  onClick={handleCloseEventEditor}
                  className="h-11 rounded-2xl border border-[#DDE7F5] bg-white px-6 text-base font-semibold text-[#4A6282] transition-all hover:border-[#1A73E8] hover:bg-[#F0F7FF] hover:text-[#1A73E8] active:scale-95"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={actionLoading || isReadOnlyExternalCalendar || (eventEditorMode === 'edit' && !isEditingOrganizerEvent)}
                  onClick={() => {
                    if (eventEditorMode === 'create') {
                      void handleCreateEvent()
                    } else {
                      void handleUpdateEvent()
                    }
                  }}
                  className="h-11 min-w-[140px] rounded-2xl bg-[#1A73E8] px-8 text-base font-bold text-white shadow-[0_4px_14px_rgba(26,115,232,0.3)] transition-all hover:bg-[#1557B0] hover:shadow-[0_6px_20px_rgba(26,115,232,0.4)] active:scale-95 disabled:opacity-50"
                >
                  {actionLoading ? 'Сохранение...' : 'Сохранить'}
                </button>
                {eventEditorMode === 'create' && availabilityResult && !availabilityResult.isAvailable ? (
                  <button
                    type="button"
                    disabled={actionLoading || isReadOnlyExternalCalendar}
                    onClick={() => {
                      void handleCreateEvent(true)
                    }}
                    className="h-11 rounded-2xl border border-[#E8B27A] bg-[#FFF4E8] px-6 text-sm font-semibold text-[#9A5413] transition hover:bg-[#FDE8D2] disabled:opacity-50"
                  >
                    Создать принудительно
                  </button>
                ) : null}
              </div>
            </div>
            </div>
          </div>
        </div>
      ) : null}

      {toastQueue.length > 0 ? (
        <div className="fixed right-4 top-16 z-[9999] flex w-[min(460px,calc(100vw-2rem))] flex-col gap-2">
          {toastQueue.map((toast) => (
            <AppToast
              key={toast.id}
              floating={false}
              variant={toast.variant}
              message={toast.message}
              onClose={() => removeToast(toast.id)}
            />
          ))}
        </div>
      ) : null}
    </main>
  )
}
