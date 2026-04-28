import type { CalendarEventViewModel } from '../../view-models/CalendarViewModel'

interface CalendarMonthGridProps {
  cells: Array<{
    dateKey: string
    dayNumber: number
    inCurrentMonth: boolean
    isToday: boolean
    isSelected: boolean
    events: CalendarEventViewModel[]
  }>
  onSelectDay: (dayKey: string) => void
  onSelectEvent: (event: CalendarEventViewModel, x: number, y: number) => void
}

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export default function CalendarMonthGrid({
  cells,
  onSelectDay,
  onSelectEvent,
}: CalendarMonthGridProps) {
  const weeksCount = Math.max(1, Math.ceil(cells.length / 7))
  const visibleEventsCount = weeksCount >= 6 ? 1 : 2

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <div className="grid shrink-0 grid-cols-7 border-b border-[#E5ECF7] bg-[#F8FAFF]">
        {weekDays.map((day) => (
          <div key={day} className="px-2 py-3 text-center text-[11px] font-semibold uppercase tracking-[0.06em] text-[#768AA8]">
            {day}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7" style={{ gridTemplateRows: `repeat(${weeksCount}, minmax(0, 1fr))` }}>
        {cells.map((cell) => (
          <button
            key={cell.dateKey}
            type="button"
            aria-label={`Выбрать дату ${cell.dateKey}`}
            onClick={() => onSelectDay(cell.dateKey)}
            className={[
              'group min-h-0 overflow-hidden border-r border-t border-[#E7EEF8] px-1.5 py-1.5 text-left transition focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9FC5F5] md:px-2 md:py-2',
              cell.isSelected
                ? 'bg-[#EEF5FF]'
                : 'bg-white hover:bg-[#F8FBFF]',
              cell.inCurrentMonth ? '' : 'bg-[#FBFCFF] text-[#A8B6CC]',
            ].join(' ')}
          >
            <div className="mb-1 flex items-center justify-between md:mb-2">
              <span
                className={[
                  'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                  cell.isToday ? 'bg-[#1A73E8] text-white' : 'text-[#1C2A3A]',
                ].join(' ')}
              >
                {cell.dayNumber}
              </span>
            </div>

            <div className="space-y-1 overflow-hidden">
              {cell.events.slice(0, visibleEventsCount).map((event) => (
                <div
                  key={event.id}
                  onClick={(clickEvent) => {
                    clickEvent.stopPropagation()
                    onSelectEvent(event, clickEvent.clientX, clickEvent.clientY)
                  }}
                  className="truncate rounded-md border border-[#D8E8FF] bg-[#EAF3FF] px-1.5 py-1 text-[10px] font-medium text-[#1F4F8A] transition hover:bg-[#D4E6FF] md:px-2 md:text-[11px]"
                  title={`${event.title} · ${event.timeLabel}`}
                >
                  <span
                    className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle"
                    style={{ backgroundColor: event.color || '#1E88E5' }}
                  />
                  {event.title}
                </div>
              ))}
              {cell.events.length > visibleEventsCount ? (
                <div className="px-1 text-[10px] font-semibold text-[#6E82A0] md:text-[11px]">
                  +{cell.events.length - visibleEventsCount} еще
                </div>
              ) : null}
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}
