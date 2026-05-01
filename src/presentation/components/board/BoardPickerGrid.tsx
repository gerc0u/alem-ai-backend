import { useMemo, useState } from 'react'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import type { BoardOptionViewModel } from '../../view-models/BoardViewModel'

interface BoardPickerGridProps {
  boards: BoardOptionViewModel[]
  highlightedBoardId?: string
  onSelectBoard: (boardId: string) => void
  onCreateBoard: () => void
}

type SortMode = 'name' | 'created_desc' | 'created_asc'

/** Должен совпадать с `BOARD_VISIT_IDS_KEY` в `BoardPage.tsx` */
const BOARD_VISIT_IDS_KEY = 'superapp.board_visit_ids'

const readBoardVisitIdsFromStorage = (): string[] => {
  try {
    const raw = window.localStorage.getItem(BOARD_VISIT_IDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((x): x is string => typeof x === 'string')
  } catch {
    return []
  }
}

const hashToSpark = (id: string): number[] => {
  let h = 0
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0
  }
  return Array.from({ length: 8 }, (_, i) => 18 + ((h >> (i * 3)) & 15) % 22)
}

const formatCreatedLabel = (iso?: string): string => {
  if (!iso) return 'Дата не указана'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Дата не указана'
  const now = Date.now()
  const diffMs = now - d.getTime()
  const days = Math.floor(diffMs / (86400 * 1000))
  if (days <= 0) return 'Сегодня'
  if (days === 1) return 'Вчера'
  if (days < 7) return `${days} дн. назад`
  if (days < 30) return `${Math.floor(days / 7)} нед. назад`
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
}

function MiniKanbanPreview({ seed }: { seed: string }) {
  const cols = 3
  const heights = hashToSpark(seed)
  return (
    <div className="flex h-[52px] gap-1 rounded-lg bg-[#EEF2F8] p-1.5">
      {Array.from({ length: cols }).map((_, ci) => (
        <div key={ci} className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-md bg-white/70 p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="h-1 rounded-sm bg-[#1E88E5]/25" />
          {Array.from({ length: 2 + (ci % 2) }).map((__, ti) => (
            <div
              key={ti}
              className="h-1.5 rounded-sm transition-all duration-500"
              style={{
                width: `${heights[(ci * 3 + ti) % heights.length]}%`,
                background: `linear-gradient(90deg, #E8EDF6 0%, #DDE5F2 100%)`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function Sparkline({ values }: { values: number[] }) {
  const w = 72
  const h = 22
  const max = Math.max(...values, 1)
  const min = Math.min(...values)
  const span = Math.max(max - min, 1)
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1 || 1)) * (w - 4) + 2
      const y = h - 2 - ((v - min) / span) * (h - 6)
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg width={w} height={h} className="shrink-0 text-[#1E88E5]" aria-hidden>
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
        opacity={0.85}
      />
    </svg>
  )
}

export default function BoardPickerGrid({
  boards,
  highlightedBoardId,
  onSelectBoard,
  onCreateBoard,
  onOpenGlobalStats,
}: BoardPickerGridProps & { onOpenGlobalStats?: () => void }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortMode>('name')

  const visitIds = readBoardVisitIdsFromStorage()

  const byId = useMemo(() => new Map(boards.map((b) => [b.id, b])), [boards])

  const recentBoards = useMemo(() => {
    const ordered = visitIds.map((id) => byId.get(id)).filter(Boolean) as BoardOptionViewModel[]
    return ordered.slice(0, 4)
  }, [byId, visitIds])

  const filteredSorted = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = q ? boards.filter((b) => b.name.toLowerCase().includes(q)) : boards.slice()
    const list = [...filtered]

    const createdMs = (b: BoardOptionViewModel) => {
      if (!b.createdAt) return 0
      const t = new Date(b.createdAt).getTime()
      return Number.isNaN(t) ? 0 : t
    }

    if (sort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'ru', { sensitivity: 'base' }))
    } else if (sort === 'created_desc') {
      list.sort((a, b) => createdMs(b) - createdMs(a))
    } else {
      list.sort((a, b) => createdMs(a) - createdMs(b))
    }
    return list
  }, [boards, search, sort])

  return (
    <div className="flex w-full flex-col">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-[#0A1628] sm:text-[32px]">AlemBoard</h1>
          <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-[#5A6F8E]">
            Канбан-пространства для задач команды. Ниже — недавние доски и полный список: откройте доску или создайте
            новую.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          {onOpenGlobalStats && (
            <button
              type="button"
              onClick={onOpenGlobalStats}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white border border-[#DDE5F0] px-5 text-[14px] font-bold text-[#374C6B] shadow-[0_2px_8px_rgba(10,22,40,0.05)] transition hover:border-[#1E88E5] hover:text-[#1E88E5]"
            >
              <MaterialSymbol name="monitoring" size={20} color="currentColor" />
              Общая статистика
            </button>
          )}
          <button
            type="button"
            onClick={onCreateBoard}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1E88E5] px-5 text-[14px] font-bold text-white shadow-[0_4px_14px_rgba(30,136,229,0.35)] transition hover:bg-[#1878CA]"
          >
            <MaterialSymbol name="add" size={20} color="#fff" />
            Новая доска
          </button>
        </div>
      </div>

      {recentBoards.length > 0 ? (
        <section className="mb-10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#12243D] sm:text-[17px]">Недавние доски</h2>
            <MaterialSymbol name="chevron_right" size={22} color="#B4C0D4" />
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:thin] sm:gap-4">
            {recentBoards.map((board) => {
              const isCurrent = highlightedBoardId === board.id
              return (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => onSelectBoard(board.id)}
                  className={[
                    'flex w-[min(100%,280px)] shrink-0 flex-col gap-2 rounded-2xl border bg-white p-3 text-left shadow-sm transition-all duration-300 hover:scale-[1.03] active:scale-[0.97] sm:w-[260px]',
                    isCurrent
                      ? 'border-[#1E88E5] ring-2 ring-[#1E88E5]/20'
                      : 'border-[#E4E9F2] hover:border-[#B8CCE8] hover:shadow-[0_12px_24px_rgba(10,22,40,0.08)]',
                  ].join(' ')}
                >
                  <MiniKanbanPreview seed={board.id} />
                  <div className="flex items-start justify-between gap-2">
                    <span className="line-clamp-2 text-[14px] font-bold leading-snug text-[#0F1F36]">{board.name}</span>
                    {isCurrent ? (
                      <span className="shrink-0 rounded-md bg-[#E3F2FD] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1565C0]">
                        Текущая
                      </span>
                    ) : null}
                  </div>
                  <span className="text-[11px] font-medium text-[#7B8FA8]">{formatCreatedLabel(board.createdAt)}</span>
                </button>
              )
            })}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#12243D] sm:text-[17px]">Все доски</h2>
            <span className="rounded-full bg-[#EEF2F8] px-2 py-0.5 text-[12px] font-semibold text-[#5A6F8E]">
              {filteredSorted.length}
            </span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <label className="relative block sm:max-w-xs sm:flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                <MaterialSymbol name="search" size={18} color="currentColor" />
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск досок..."
                className="h-10 w-full rounded-xl border border-[#DDE5F0] bg-white py-2 pl-10 pr-3 text-[14px] text-[#12243D] outline-none transition placeholder:text-[#9AA8BC] focus:border-[#90B8EA] focus:ring-2 focus:ring-[#BBD7F6]/60"
              />
            </label>
            <div className="flex items-center gap-2">
              <span className="hidden text-[12px] font-semibold text-[#6B7F9E] sm:inline">Сортировка</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                className="h-10 min-w-[200px] cursor-pointer rounded-xl border border-[#DDE5F0] bg-white px-3 text-[13px] font-semibold text-[#374C6B] outline-none transition focus:border-[#90B8EA] focus:ring-2 focus:ring-[#BBD7F6]/60"
                aria-label="Сортировка досок"
              >
                <option value="name">По названию (А–Я)</option>
                <option value="created_desc">По дате: новые сверху</option>
                <option value="created_asc">По дате: старые сверху</option>
              </select>
            </div>
          </div>
        </div>

        {filteredSorted.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D0DAE8] bg-white/80 py-14 text-center text-[14px] font-medium text-[#6B7F9E]">
            Ничего не найдено. Измените запрос или сбросьте поиск.
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredSorted.map((board) => {
              const isCurrent = highlightedBoardId === board.id
              const spark = hashToSpark(board.id + board.name)

              return (
                <li key={board.id}>
                  <button
                    type="button"
                    onClick={() => onSelectBoard(board.id)}
                    className={[
                      'flex h-full w-full flex-col rounded-2xl border bg-white p-3 text-left shadow-[0_2px_8px_rgba(10,22,40,0.05)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_15px_30px_rgba(10,22,40,0.08)] active:scale-[0.98]',
                      isCurrent
                        ? 'border-[#1E88E5] shadow-[0_10px_25px_rgba(30,136,229,0.12)]'
                        : 'border-[#E6EBF4] hover:border-[#1E88E5]/30',
                    ].join(' ')}
                  >
                    <MiniKanbanPreview seed={board.id} />
                    <div className="mt-3 flex items-start justify-between gap-2">
                      <span className="line-clamp-2 min-w-0 flex-1 text-[15px] font-bold leading-snug text-[#0F1F36]">
                        {board.name}
                      </span>
                      {isCurrent ? (
                        <span className="shrink-0 rounded-md bg-[#E3F2FD] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#1565C0]">
                          Текущая доска
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-2 border-t border-[#F0F3F9] pt-2.5">
                      <div className="min-w-0 space-y-0.5 text-[11px] text-[#6B7F9E]">
                        <p>
                          <span className="font-semibold text-[#4A5F7A]">Создано:</span> {formatCreatedLabel(board.createdAt)}
                        </p>
                        <p className="text-[10px] text-[#94A3B8]">Нажмите, чтобы открыть канбан</p>
                      </div>
                      <Sparkline values={spark} />
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className="mt-10 flex items-start gap-3 rounded-2xl border border-[#E4EBF6] bg-[#F8FAFF] px-4 py-3 text-[13px] leading-relaxed text-[#4A5F7A]">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E3F2FD] text-[#1565C0]">
          <MaterialSymbol name="auto_awesome" size={18} color="currentColor" />
        </span>
        <p>
          <span className="font-bold text-[#12243D]">Совет:</span> на канбане можно перетаскивать карточки между
          колонками — так удобнее вести задачи по стадиям.
        </p>
      </div>
    </div>
  )
}
